import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-helium';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured. Check your Settings > Secrets panel.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function summarizeDatasetForPrompt(dataset: Record<string, unknown>) {
  return JSON.stringify(
    {
      days: dataset.days,
      timeSlots: dataset.timeSlots,
      sections: dataset.sections,
      instructors: dataset.instructors,
      classrooms: dataset.classrooms,
      courses: dataset.courses,
      currentEntries: dataset.entries,
    },
    null,
    2
  );
}

function extractGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY is not configured')) {
    return { status: 500, message: raw };
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'API quota exceeded (429). Please try again shortly or check your API key in Settings > Secrets.',
    };
  }
  if (raw.includes('403') || raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message: 'API key rejected (403/400). Please check your GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  return { status: 502, message: `Gemini request failed: ${raw}` };
}

function isValidDatasetPayload(dataset: unknown): dataset is Record<string, unknown> {
  if (!dataset || typeof dataset !== 'object') return false;
  const d = dataset as Record<string, unknown>;
  return (
    Array.isArray(d.days) &&
    Array.isArray(d.timeSlots) &&
    Array.isArray(d.courses) &&
    Array.isArray(d.instructors) &&
    Array.isArray(d.classrooms) &&
    Array.isArray(d.sections) &&
    Array.isArray(d.entries)
  );
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', hasKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  /**
   * 1. AI Timetable Assistant: natural language request -> structured proposed edit(s)
   */
  app.post('/api/ai/assistant', async (req: Request, res: Response) => {
    try {
      const { prompt, dataset } = req.body ?? {};
      if (typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({ error: 'Please enter a scheduling request.' });
        return;
      }
      if (!isValidDatasetPayload(dataset)) {
        res.status(400).json({ error: 'Invalid timetable dataset payload.' });
        return;
      }

      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        store: false,
        system_instruction:
          'You are a university timetable scheduling assistant. Interpret the user natural-language edit request and return exact structured changes using ONLY the IDs present in the supplied dataset (courseId, entryId, targetDay, targetSlotId, targetClassroomId, targetInstructorId). Every change you propose will be independently verified by a deterministic constraint validator before being applied. Prefer conflict-free targets that respect instructor availability, room capacity, room type (labs must use lab rooms), and zero overlaps. Explain your reasoning concisely.',
        input: `Dataset:\n${summarizeDatasetForPrompt(dataset)}\n\nUser request:\n"${prompt.trim()}"`,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: { type: 'string' },
              notes: { type: 'array', items: { type: 'string' } },
              changes: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    action: { type: 'string', enum: ['move', 'update', 'add', 'remove'] },
                    entryId: { type: 'string' },
                    courseId: { type: 'string' },
                    courseCode: { type: 'string' },
                    sessionNumber: { type: 'integer' },
                    targetDay: { type: 'string' },
                    targetSlotId: { type: 'string' },
                    targetClassroomId: { type: 'string' },
                    targetInstructorId: { type: 'string' },
                    reason: { type: 'string' },
                  },
                  required: ['id', 'action', 'courseId', 'courseCode', 'sessionNumber', 'reason'],
                },
              },
            },
            required: ['summary', 'changes'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini returned an empty response.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({ mode: 'assistant', ...parsed });
    } catch (err) {
      const { status, message } = extractGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  /**
   * 2. AI-Assisted Timetable Generation: dataset + user preferences -> candidate schedule
   */
  app.post('/api/ai/generate', async (req: Request, res: Response) => {
    try {
      const { preferences, dataset } = req.body ?? {};
      if (!isValidDatasetPayload(dataset)) {
        res.status(400).json({ error: 'Invalid timetable dataset payload.' });
        return;
      }
      const prefText = typeof preferences === 'string' && preferences.trim()
        ? preferences.trim()
        : 'Prefer morning lectures, minimize idle gaps for student sections, spread multi-session courses across different days.';

      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        store: false,
        system_instruction:
          'You are an expert university timetable scheduler. Generate a complete weekly schedule with one entry for every required weekly session of every course (sessionNumber from 1 to course.weeklySessions). Use ONLY exact IDs from the dataset (courseId, instructorId, classroomId, sectionId, day, slotId). Enforce ALL constraints strictly: (1) No instructor overlap, (2) No classroom overlap, (3) No student section overlap, (4) Respect instructor availability list ("Day::slotId"), (5) Room capacity >= section size, (6) Lab courses (requiresLab=true) MUST use a classroom with type="lab". Honor the user preferences as closely as possible. Return valid JSON only.',
        input: `Dataset (ignore currentEntries when generating fresh):\n${summarizeDatasetForPrompt(dataset)}\n\nUser Preferences:\n${prefText}`,
        generation_config: { thinking_level: 'medium' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: { type: 'string' },
              notes: { type: 'array', items: { type: 'string' } },
              candidateEntries: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    courseId: { type: 'string' },
                    sessionNumber: { type: 'integer' },
                    instructorId: { type: 'string' },
                    classroomId: { type: 'string' },
                    sectionId: { type: 'string' },
                    day: { type: 'string' },
                    slotId: { type: 'string' },
                  },
                  required: [
                    'id',
                    'courseId',
                    'sessionNumber',
                    'instructorId',
                    'classroomId',
                    'sectionId',
                    'day',
                    'slotId',
                  ],
                },
              },
            },
            required: ['summary', 'candidateEntries'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini returned an empty schedule.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({ mode: 'generate', ...parsed });
    } catch (err) {
      const { status, message } = extractGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  /**
   * 3. AI Timetable Optimization: analyze current timetable & suggest concrete moves
   */
  app.post('/api/ai/optimize', async (req: Request, res: Response) => {
    try {
      const { goal, dataset } = req.body ?? {};
      if (!isValidDatasetPayload(dataset)) {
        res.status(400).json({ error: 'Invalid timetable dataset payload.' });
        return;
      }
      const goalText = typeof goal === 'string' && goal.trim()
        ? goal.trim()
        : 'Reduce idle gaps between classes for each student section, shift afternoon classes earlier when free morning slots exist, and balance daily workload.';

      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        store: false,
        system_instruction:
          'You are a university timetable optimization advisor. Inspect currentEntries and propose 1 to 5 concrete, high-value improvements (move/update actions) that satisfy the optimization goal without introducing any conflicts. Use ONLY exact IDs from the dataset. Every proposal will be checked by a deterministic validator before acceptance. Explain the expected benefit of each change clearly.',
        input: `Dataset:\n${summarizeDatasetForPrompt(dataset)}\n\nOptimization Goal:\n${goalText}`,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: { type: 'string' },
              notes: { type: 'array', items: { type: 'string' } },
              changes: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    action: { type: 'string', enum: ['move', 'update'] },
                    entryId: { type: 'string' },
                    courseId: { type: 'string' },
                    courseCode: { type: 'string' },
                    sessionNumber: { type: 'integer' },
                    targetDay: { type: 'string' },
                    targetSlotId: { type: 'string' },
                    targetClassroomId: { type: 'string' },
                    targetInstructorId: { type: 'string' },
                    reason: { type: 'string' },
                  },
                  required: ['id', 'action', 'entryId', 'courseId', 'courseCode', 'sessionNumber', 'reason'],
                },
              },
            },
            required: ['summary', 'changes'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini returned an empty optimization report.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.json({ mode: 'optimize', ...parsed });
    } catch (err) {
      const { status, message } = extractGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Mount Vite middleware in development, static dist/ in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Smart University Timetable Generator server running on http://localhost:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
