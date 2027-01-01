import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Send,
  ShieldCheck,
  Sparkles,
  Wand2,
} from 'lucide-react';
import {
  AIAssistantResponse,
  AIProposedChange,
  TimetableDataset,
  TimetableEntry,
} from '../types/timetable';
import { validateProposedEntry, validateTimetable } from '../core/validator';

type AIMode = 'assistant' | 'generate' | 'optimize';

interface AIAssistantViewProps {
  dataset: TimetableDataset;
  onApplyEntries: (entries: TimetableEntry[], message: string) => void;
}

const EXAMPLE_PROMPTS: Record<AIMode, string[]> = {
  assistant: [
    'Move Thursday CNS-302 to Tuesday morning in R-302',
    'Shift the Monday CSE-301 (P) lab to Wednesday afternoon in CS LAB',
    'Move Saturday MSC-203 in R-202 to R-301',
  ],
  generate: [
    'Keep all lectures in the morning (08:30–12:25) across Monday to Friday',
    'Keep Saturday completely free and spread courses evenly',
    'Minimize idle gaps between lectures for BS SE-A',
  ],
  optimize: [
    'Reduce idle gaps between classes on Monday and Thursday',
    'Move afternoon sessions earlier when morning slots are free',
    'Balance workload evenly across active days',
  ],
};

function applyChangeToEntry(
  change: AIProposedChange,
  existingEntries: TimetableEntry[],
  dataset: TimetableDataset
): TimetableEntry | null {
  const course = dataset.courses.find((c) => c.id === change.courseId);
  if (change.action === 'remove') return null;

  const base = change.entryId
    ? existingEntries.find((e) => e.id === change.entryId)
    : existingEntries.find(
        (e) => e.courseId === change.courseId && e.sessionNumber === change.sessionNumber
      );

  if (change.action === 'add' && !base) {
    if (!course) return null;
    return {
      id: `ent-ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      courseId: course.id,
      sessionNumber: change.sessionNumber || 1,
      instructorId: change.targetInstructorId || course.instructorId,
      classroomId: change.targetClassroomId || dataset.classrooms[0]?.id || '',
      sectionId: course.sectionId,
      day: change.targetDay || dataset.days[0] || 'Monday',
      slotId: change.targetSlotId || dataset.timeSlots[0]?.id || '',
    };
  }

  if (!base) return null;

  return {
    ...base,
    day: change.targetDay || base.day,
    slotId: change.targetSlotId || base.slotId,
    classroomId: change.targetClassroomId || base.classroomId,
    instructorId: change.targetInstructorId || base.instructorId,
  };
}

export const AIAssistantView: React.FC<AIAssistantViewProps> = ({
  dataset,
  onApplyEntries,
}) => {
  const [mode, setMode] = useState<AIMode>('assistant');
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [response, setResponse] = useState<AIAssistantResponse | null>(null);
  const [appliedChangeIds, setAppliedChangeIds] = useState<Set<string>>(new Set());

  const roomMap = useMemo(() => new Map(dataset.classrooms.map((r) => [r.id, r])), [dataset.classrooms]);
  const slotMap = useMemo(() => new Map(dataset.timeSlots.map((s) => [s.id, s])), [dataset.timeSlots]);
  const instMap = useMemo(() => new Map(dataset.instructors.map((i) => [i.id, i])), [dataset.instructors]);

  const handleSubmit = async (customPrompt?: string) => {
    const query = (customPrompt ?? prompt).trim();
    if (mode === 'assistant' && !query) {
      setError('Enter a scheduling instruction first.');
      return;
    }

    setLoading(true);
    setError(null);
    setResponse(null);
    setAppliedChangeIds(new Set());

    try {
      const endpoint =
        mode === 'assistant'
          ? '/api/ai/assistant'
          : mode === 'generate'
            ? '/api/ai/generate'
            : '/api/ai/optimize';

      const payload =
        mode === 'assistant'
          ? { prompt: query, dataset }
          : mode === 'generate'
            ? { preferences: query, dataset }
            : { goal: query, dataset };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Request failed with status ${res.status}`);
      }
      setResponse(data as AIAssistantResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach AI scheduling service.');
    } finally {
      setLoading(false);
    }
  };

  // Validate proposed changes independently using our deterministic constraint engine
  const validatedChanges = useMemo(() => {
    if (!response?.changes) return [];
    return response.changes.map((change) => {
      if (change.action === 'remove') {
        const exists = dataset.entries.some((e) => e.id === change.entryId);
        return {
          change,
          candidate: null as TimetableEntry | null,
          valid: exists,
          conflicts: exists
            ? []
            : [{ id: 'missing', label: 'Not Found', message: 'Target entry no longer exists.' }],
        };
      }

      const candidate = applyChangeToEntry(change, dataset.entries, dataset);
      if (!candidate) {
        return {
          change,
          candidate: null as TimetableEntry | null,
          valid: false,
          conflicts: [{ id: 'invalid-ref', label: 'Invalid Target', message: 'Referenced course or entry does not exist in dataset.' }],
        };
      }

      const check = validateProposedEntry(candidate, dataset.entries, dataset);
      return {
        change,
        candidate,
        valid: check.valid,
        conflicts: check.conflicts,
      };
    });
  }, [response, dataset]);

  // Validate full candidate schedule for AI-Assisted Generation
  const candidateValidation = useMemo(() => {
    if (!response?.candidateEntries) return null;
    const full = validateTimetable(response.candidateEntries, dataset);
    const required = dataset.courses.reduce((sum, c) => sum + c.weeklySessions, 0);
    return {
      ...full,
      scheduledCount: response.candidateEntries.length,
      requiredCount: required,
      complete: response.candidateEntries.length === required,
    };
  }, [response, dataset]);

  const handleApplySingleChange = (change: AIProposedChange, candidate: TimetableEntry | null) => {
    if (change.action === 'remove' && change.entryId) {
      const next = dataset.entries.filter((e) => e.id !== change.entryId);
      onApplyEntries(next, `Removed ${change.courseCode} per reviewed AI suggestion.`);
      setAppliedChangeIds((prev) => new Set(prev).add(change.id));
      return;
    }
    if (!candidate) return;
    const check = validateProposedEntry(candidate, dataset.entries, dataset);
    if (!check.valid) return;
    onApplyEntries(check.allEntries, `Applied validated AI edit for ${change.courseCode}.`);
    setAppliedChangeIds((prev) => new Set(prev).add(change.id));
  };

  const handleApplyAllValidChanges = () => {
    let working = [...dataset.entries];
    let applied = 0;
    const newAppliedIds = new Set(appliedChangeIds);

    for (const item of validatedChanges) {
      if (newAppliedIds.has(item.change.id) || !item.valid) continue;
      if (item.change.action === 'remove' && item.change.entryId) {
        working = working.filter((e) => e.id !== item.change.entryId);
        newAppliedIds.add(item.change.id);
        applied++;
      } else if (item.candidate) {
        const recheck = validateProposedEntry(item.candidate, working, dataset);
        if (recheck.valid) {
          working = recheck.allEntries;
          newAppliedIds.add(item.change.id);
          applied++;
        }
      }
    }

    if (applied > 0) {
      setAppliedChangeIds(newAppliedIds);
      onApplyEntries(working, `Applied ${applied} validated AI ${applied === 1 ? 'change' : 'changes'}.`);
    }
  };

  const handleApplyCandidateSchedule = () => {
    if (!response?.candidateEntries || !candidateValidation?.valid) return;
    onApplyEntries(
      response.candidateEntries,
      `Applied validated AI-generated timetable (${response.candidateEntries.length} sessions, 0 conflicts).`
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 font-display">AI Scheduling Assistant</h2>
          <p className="text-xs text-slate-500 mt-0.5 max-w-2xl">
            Powered by Gemini on the server. Every AI suggestion is independently checked against all 6 scheduling constraints by the application&apos;s own validator before you can apply it.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#15803D]">
          <ShieldCheck className="w-4 h-4" />
          Deterministic Validation Active
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="inline-flex flex-wrap items-center p-1 bg-slate-100 border border-slate-200 rounded-lg">
        {([
          { id: 'assistant', label: 'Natural-Language Edit' },
          { id: 'generate', label: 'AI-Assisted Generation' },
          { id: 'optimize', label: 'Optimize Schedule' },
        ] as const).map((tab) => (
          <button
            key={tab.id}
            onClick={() => {
              setMode(tab.id);
              setError(null);
              setResponse(null);
              setPrompt('');
            }}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              mode === tab.id
                ? 'bg-white text-[#0F2942] shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Input Card */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-2">
            {mode === 'assistant'
              ? 'Describe the schedule change you want'
              : mode === 'generate'
                ? 'Scheduling preferences (optional)'
                : 'Optimization goal (optional)'}
          </label>
          <textarea
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={
              mode === 'assistant'
                ? 'Example: Move the SCD lecture for BSCS-5A to Thursday morning.'
                : mode === 'generate'
                  ? 'Example: Keep mornings dense with fewer gaps and schedule labs mid-week.'
                  : 'Example: Reduce gaps between lectures for BSCS-5A and shift late slots earlier.'
            }
            className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium text-slate-400">Try:</span>
            {EXAMPLE_PROMPTS[mode].map((ex, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setPrompt(ex)}
                className="text-left px-2.5 py-1 text-[11px] text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors cursor-pointer"
              >
                {ex}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => handleSubmit()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0F2942] rounded-lg hover:bg-[#173A5C] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Analyzing...
              </>
            ) : mode === 'assistant' ? (
              <>
                <Send className="w-3.5 h-3.5" />
                Propose Change
              </>
            ) : mode === 'generate' ? (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                Suggest Timetable
              </>
            ) : (
              <>
                <Wand2 className="w-3.5 h-3.5" />
                Suggest Improvements
              </>
            )}
          </button>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="flex items-start gap-2.5 px-4 py-3 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] text-xs">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>{error}</div>
        </div>
      )}

      {/* AI Proposal Review Panel */}
      {response && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Review AI Proposal (Not Applied Yet)
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">{response.summary}</p>
            </div>
            {validatedChanges.length > 0 && validatedChanges.some((c) => c.valid && !appliedChangeIds.has(c.change.id)) && (
              <button
                onClick={handleApplyAllValidChanges}
                className="px-3.5 py-1.5 text-xs font-medium text-white bg-[#0F2942] rounded-lg hover:bg-[#173A5C] whitespace-nowrap cursor-pointer"
              >
                Apply All Valid Changes
              </button>
            )}
          </div>

          {/* Proposed Individual Changes (Assistant / Optimize) */}
          {response.changes && (
            <div className="divide-y divide-slate-100">
              {validatedChanges.length === 0 ? (
                <div className="px-5 py-6 text-xs text-slate-500">
                  No concrete schedule edits were proposed for this request.
                </div>
              ) : (
                validatedChanges.map(({ change, candidate, valid, conflicts }) => {
                  const applied = appliedChangeIds.has(change.id);
                  const room = candidate ? roomMap.get(candidate.classroomId) : null;
                  const slot = candidate ? slotMap.get(candidate.slotId) : null;
                  const inst = candidate ? instMap.get(candidate.instructorId) : null;
                  return (
                    <div key={change.id} className="px-5 py-4 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-semibold text-slate-900">{change.courseCode}</span>
                          <span className="text-slate-400">·</span>
                          <span className="text-slate-600 capitalize">{change.action} session #{change.sessionNumber}</span>
                          <span className="text-slate-400">·</span>
                          {applied ? (
                            <span className="inline-flex items-center gap-1 font-medium text-[#15803D]">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Applied
                            </span>
                          ) : valid ? (
                            <span className="inline-flex items-center gap-1 font-medium text-[#15803D]">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Passed Validator
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-medium text-[#B91C1C]">
                              <AlertTriangle className="w-3.5 h-3.5" /> Blocked by Validator
                            </span>
                          )}
                        </div>

                        {candidate && (
                          <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono text-slate-700">
                            <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                            <span>
                              {candidate.day} · {slot?.label ?? candidate.slotId} · {room?.roomNumber ?? candidate.classroomId} · {inst?.name ?? candidate.instructorId}
                            </span>
                          </div>
                        )}

                        <p className="text-xs text-slate-600">{change.reason}</p>

                        {!valid && conflicts.length > 0 && (
                          <ul className="mt-1.5 pl-4 list-disc text-xs text-[#B91C1C] space-y-0.5">
                            {conflicts.map((c) => (
                              <li key={c.id}>
                                <span className="font-semibold">{c.label}:</span> {c.message}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="shrink-0">
                        <button
                          disabled={!valid || applied}
                          onClick={() => handleApplySingleChange(change, candidate)}
                          className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
                        >
                          {applied ? 'Applied' : valid ? 'Apply Edit' : 'Rejected'}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Full Candidate Schedule (AI-Assisted Generation) */}
          {response.candidateEntries && candidateValidation && (
            <div className="p-5 space-y-4">
              <div
                className={`p-4 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  candidateValidation.valid
                    ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]'
                    : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {candidateValidation.valid ? (
                    <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                  )}
                  <div className="text-xs">
                    <div className="font-semibold">
                      Validator Result:{' '}
                      {candidateValidation.valid
                        ? 'Valid Candidate Schedule (0 Conflicts)'
                        : `Invalid Candidate (${candidateValidation.conflicts.length} Conflicts Detected)`}
                    </div>
                    <div className="mt-0.5 tabular-nums opacity-90">
                      Proposed {candidateValidation.scheduledCount} of {candidateValidation.requiredCount} required sessions.
                      {!candidateValidation.valid && ' Candidate cannot overwrite your schedule until conflicts are resolved.'}
                    </div>
                  </div>
                </div>
                <button
                  disabled={!candidateValidation.valid}
                  onClick={handleApplyCandidateSchedule}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#0F2942] rounded-lg hover:bg-[#173A5C] disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Apply Valid Timetable
                </button>
              </div>

              {!candidateValidation.valid && candidateValidation.conflicts.length > 0 && (
                <ul className="pl-5 list-disc text-xs text-[#B91C1C] space-y-1">
                  {candidateValidation.conflicts.slice(0, 8).map((c) => (
                    <li key={c.id}>
                      <span className="font-semibold">{c.label}:</span> {c.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {response.notes && response.notes.length > 0 && (
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 text-xs text-slate-600">
              <span className="font-semibold text-slate-700">Notes:</span> {response.notes.join(' · ')}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
