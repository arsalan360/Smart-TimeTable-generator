import {
  GenerationResult,
  ScheduleMetrics,
  TimetableDataset,
  TimetableEntry,
  UnscheduledItem,
} from '../types/timetable';
import {
  parseTimeToMinutes,
  slotsOverlap,
  sortTimeSlots,
  validateTimetable,
} from './validator';

interface SessionTask {
  courseId: string;
  courseCode: string;
  sessionNumber: number;
  instructorId: string;
  sectionId: string;
  sectionSize: number;
  requiresLab: boolean;
}

export interface GenerateOptions {
  preferMornings?: boolean;
  spreadDays?: boolean;
  maxIterations?: number;
}

/**
 * Generates a weekly timetable using backtracking with constraint ordering (labs first,
 * largest sections first, least flexible instructors first) and spreading across days.
 * Pure function separated from UI for independent unit testing.
 */
export function generateTimetable(
  dataset: Omit<TimetableDataset, 'entries'>,
  options: GenerateOptions = {}
): GenerationResult {
  const { preferMornings = true, spreadDays = true, maxIterations = 8000 } = options;

  const sectionMap = new Map(dataset.sections.map((s) => [s.id, s]));
  const instructorMap = new Map(dataset.instructors.map((i) => [i.id, i]));
  const slotMap = new Map(dataset.timeSlots.map((s) => [s.id, s]));
  const sortedSlots = sortTimeSlots(dataset.timeSlots);

  // Build individual session tasks
  const tasks: SessionTask[] = [];
  for (const course of dataset.courses) {
    const section = sectionMap.get(course.sectionId);
    const count = Math.max(1, Math.min(10, Math.round(course.weeklySessions)));
    for (let s = 1; s <= count; s++) {
      tasks.push({
        courseId: course.id,
        courseCode: course.code,
        sessionNumber: s,
        instructorId: course.instructorId,
        sectionId: course.sectionId,
        sectionSize: section?.size ?? 0,
        requiresLab: course.requiresLab,
      });
    }
  }

  // Sort most-constrained tasks first (MRV heuristic)
  tasks.sort((a, b) => {
    if (a.requiresLab !== b.requiresLab) return a.requiresLab ? -1 : 1;
    const availA = instructorMap.get(a.instructorId)?.availability.length ?? 0;
    const availB = instructorMap.get(b.instructorId)?.availability.length ?? 0;
    if (availA !== availB) return availA - availB;
    if (a.sectionSize !== b.sectionSize) return b.sectionSize - a.sectionSize;
    return a.sessionNumber - b.sessionNumber;
  });

  const getEligibleRooms = (task: SessionTask) => {
    return dataset.classrooms
      .filter((room) => {
        if (room.capacity < task.sectionSize) return false;
        if (task.requiresLab && room.type !== 'lab') return false;
        if (!task.requiresLab && room.type === 'lab') return false;
        return true;
      })
      .sort((a, b) => a.capacity - b.capacity); // Best-fit room capacity first
  };

  // Fallback rooms if no lecture rooms exist (allows non-lab in lab only if strictly needed)
  const getCandidateRooms = (task: SessionTask) => {
    const strict = getEligibleRooms(task);
    if (strict.length > 0 || task.requiresLab) return strict;
    return dataset.classrooms
      .filter((room) => room.capacity >= task.sectionSize)
      .sort((a, b) => a.capacity - b.capacity);
  };

  const hasPlacementConflict = (
    task: SessionTask,
    day: string,
    slotId: string,
    roomId: string,
    placed: TimetableEntry[]
  ): boolean => {
    const instructor = instructorMap.get(task.instructorId);
    if (!instructor || !instructor.availability.includes(`${day}::${slotId}`)) {
      return true;
    }

    const candidateSlot = slotMap.get(slotId);
    if (!candidateSlot) return true;

    for (const existing of placed) {
      if (existing.day !== day) continue;
      const existingSlot = slotMap.get(existing.slotId);
      if (!existingSlot || !slotsOverlap(candidateSlot, existingSlot)) continue;

      if (existing.instructorId === task.instructorId) return true;
      if (existing.classroomId === roomId) return true;
      if (existing.sectionId === task.sectionId) return true;
    }
    return false;
  };

  const getOrderedCandidates = (task: SessionTask, placed: TimetableEntry[]) => {
    const rooms = getCandidateRooms(task);
    const sameCourseDays = new Set(
      placed.filter((p) => p.courseId === task.courseId).map((p) => p.day)
    );
    const dayLoad = new Map<string, number>();
    for (const d of dataset.days) {
      dayLoad.set(
        d,
        placed.filter((p) => p.day === d && p.sectionId === task.sectionId).length
      );
    }

    const optionsList: Array<{ day: string; slotId: string; classroomId: string; score: number }> = [];

    for (let dIdx = 0; dIdx < dataset.days.length; dIdx++) {
      const day = dataset.days[dIdx];
      const alreadyOnDay = sameCourseDays.has(day) ? 100 : 0;
      const loadPenalty = spreadDays ? (dayLoad.get(day) ?? 0) * 6 : 0;

      for (let sIdx = 0; sIdx < sortedSlots.length; sIdx++) {
        const slot = sortedSlots[sIdx];
        const timePenalty = preferMornings ? sIdx * 2 : 0;

        for (let rIdx = 0; rIdx < rooms.length; rIdx++) {
          const room = rooms[rIdx];
          if (hasPlacementConflict(task, day, slot.id, room.id, placed)) continue;
          const score = alreadyOnDay + loadPenalty + timePenalty + rIdx * 0.5 + dIdx * 0.25;
          optionsList.push({ day, slotId: slot.id, classroomId: room.id, score });
        }
      }
    }

    optionsList.sort((a, b) => a.score - b.score);
    return optionsList;
  };

  let iterations = 0;
  let bestPlaced: TimetableEntry[] = [];
  const placed: TimetableEntry[] = [];

  const backtrack = (index: number): boolean => {
    if (index === tasks.length) {
      bestPlaced = [...placed];
      return true;
    }

    if (placed.length > bestPlaced.length) {
      bestPlaced = [...placed];
    }

    iterations++;
    if (iterations > maxIterations) return false;

    const task = tasks[index];
    const candidates = getOrderedCandidates(task, placed);

    for (const cand of candidates) {
      placed.push({
        id: `ent-${task.courseId}-s${task.sessionNumber}`,
        courseId: task.courseId,
        sessionNumber: task.sessionNumber,
        instructorId: task.instructorId,
        classroomId: cand.classroomId,
        sectionId: task.sectionId,
        day: cand.day,
        slotId: cand.slotId,
      });

      if (backtrack(index + 1)) return true;
      placed.pop();

      if (iterations > maxIterations) return false;
    }

    return false;
  };

  const solved = backtrack(0);
  let finalEntries = solved ? bestPlaced : [...bestPlaced];

  // If backtracking stopped short, greedily try remaining tasks so user sees maximum feasible placement
  const unscheduled: UnscheduledItem[] = [];
  if (!solved) {
    const placedKeys = new Set(finalEntries.map((e) => `${e.courseId}::${e.sessionNumber}`));
    for (const task of tasks) {
      const key = `${task.courseId}::${task.sessionNumber}`;
      if (placedKeys.has(key)) continue;
      const greedy = getOrderedCandidates(task, finalEntries);
      if (greedy.length > 0) {
        const pick = greedy[0];
        finalEntries.push({
          id: `ent-${task.courseId}-s${task.sessionNumber}`,
          courseId: task.courseId,
          sessionNumber: task.sessionNumber,
          instructorId: task.instructorId,
          classroomId: pick.classroomId,
          sectionId: task.sectionId,
          day: pick.day,
          slotId: pick.slotId,
        });
        placedKeys.add(key);
      } else {
        const rooms = getCandidateRooms(task);
        let reason = 'No conflict-free day/time slot available for instructor and section.';
        if (rooms.length === 0) {
          reason = task.requiresLab
            ? `No laboratory room has capacity >= ${task.sectionSize}.`
            : `No classroom has capacity >= ${task.sectionSize}.`;
        }
        unscheduled.push({
          courseId: task.courseId,
          courseCode: task.courseCode,
          sessionNumber: task.sessionNumber,
          reason,
        });
      }
    }
  }

  // Sort final entries cleanly by day and slot order
  const dayRank = new Map(dataset.days.map((d, idx) => [d, idx]));
  const slotRank = new Map(sortedSlots.map((s, idx) => [s.id, idx]));
  finalEntries = finalEntries.sort((a, b) => {
    const dDiff = (dayRank.get(a.day) ?? 99) - (dayRank.get(b.day) ?? 99);
    if (dDiff !== 0) return dDiff;
    return (slotRank.get(a.slotId) ?? 99) - (slotRank.get(b.slotId) ?? 99);
  });

  const validation = validateTimetable(finalEntries, dataset);

  return {
    entries: finalEntries,
    validation,
    unscheduled,
    iterations,
  };
}

/**
 * Computes factual scheduling metrics (gaps between classes per section/day, room utilization, etc.).
 */
export function computeScheduleMetrics(dataset: TimetableDataset): ScheduleMetrics {
  const sortedSlots = sortTimeSlots(dataset.timeSlots);
  const slotIndexMap = new Map(sortedSlots.map((s, idx) => [s.id, idx]));
  const slotMap = new Map(sortedSlots.map((s) => [s.id, s]));

  const requiredSessions = dataset.courses.reduce((sum, c) => sum + Math.max(0, c.weeklySessions), 0);
  const totalSessions = dataset.entries.length;

  // Calculate idle gaps between first and last class of each day for every section
  let totalGaps = 0;
  const activeDaysSet = new Set<string>();

  for (const section of dataset.sections) {
    for (const day of dataset.days) {
      const indices = dataset.entries
        .filter((e) => e.sectionId === section.id && e.day === day)
        .map((e) => slotIndexMap.get(e.slotId))
        .filter((v): v is number => v !== undefined)
        .sort((a, b) => a - b);

      if (indices.length > 0) {
        activeDaysSet.add(day);
        for (let i = 1; i < indices.length; i++) {
          const gap = indices[i] - indices[i - 1] - 1;
          if (gap > 0) totalGaps += gap;
        }
      }
    }
  }

  const totalRoomSlots = dataset.days.length * dataset.timeSlots.length * dataset.classrooms.length;
  const roomUtilizationPct =
    totalRoomSlots > 0 ? Math.round((totalSessions / totalRoomSlots) * 100) : 0;

  const morningCount = dataset.entries.filter((e) => {
    const slot = slotMap.get(e.slotId);
    if (!slot) return false;
    return parseTimeToMinutes(slot.startTime) < 12 * 60;
  }).length;
  const morningRatioPct = totalSessions > 0 ? Math.round((morningCount / totalSessions) * 100) : 0;

  const validation = validateTimetable(dataset.entries, dataset);

  return {
    totalSessions,
    requiredSessions,
    totalGaps,
    activeDays: activeDaysSet.size,
    roomUtilizationPct,
    morningRatioPct,
    conflictCount: validation.conflicts.length,
  };
}
