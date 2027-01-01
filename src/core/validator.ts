import {
  Conflict,
  ConflictType,
  TimetableDataset,
  TimetableEntry,
  TimeSlot,
  ValidationResult,
} from '../types/timetable';

/** Convert HH:MM time string to minutes since midnight. */
export function parseTimeToMinutes(time: string): number {
  const [h, m] = time.split(':').map((part) => Number(part));
  if (Number.isNaN(h) || Number.isNaN(m)) return -1;
  return h * 60 + m;
}

/** Format a 24h HH:MM string into zero-padded 12-hour university format (e.g. 13:30 -> 01:30, 17:25 -> 05:25). */
export function formatTime12(time: string): string {
  const parts = time.split(':');
  if (parts.length !== 2) return time;
  const h24 = Number(parts[0]);
  const m = parts[1];
  if (Number.isNaN(h24)) return time;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${m}`;
}

/** Format a start–end pair into exact timetable style (e.g. 02:30 – 05:25). */
export function formatRange12(startTime: string, endTime: string, separator = ' – '): string {
  return `${formatTime12(startTime)}${separator}${formatTime12(endTime)}`;
}

/**
 * Checks whether two time slots overlap (supports discrete AND partial overlaps).
 * Two half-open intervals [startA, endA) and [startB, endB) overlap iff startA < endB && startB < endA.
 */
export function slotsOverlap(a: TimeSlot, b: TimeSlot): boolean {
  if (a.id === b.id) return true;
  const startA = parseTimeToMinutes(a.startTime);
  const endA = parseTimeToMinutes(a.endTime);
  const startB = parseTimeToMinutes(b.startTime);
  const endB = parseTimeToMinutes(b.endTime);
  if (startA < 0 || endA < 0 || startB < 0 || endB < 0) return false;
  return startA < endB && startB < endA;
}

/** Sorts time slots chronologically by startTime, then endTime. */
export function sortTimeSlots(slots: TimeSlot[]): TimeSlot[] {
  return [...slots].sort((a, b) => {
    const diff = parseTimeToMinutes(a.startTime) - parseTimeToMinutes(b.startTime);
    if (diff !== 0) return diff;
    return parseTimeToMinutes(a.endTime) - parseTimeToMinutes(b.endTime);
  });
}

/**
 * Detects pairs of configured time slots that overlap each other.
 */
export function findOverlappingSlotPairs(slots: TimeSlot[]): Array<[TimeSlot, TimeSlot]> {
  const pairs: Array<[TimeSlot, TimeSlot]> = [];
  for (let i = 0; i < slots.length; i++) {
    for (let j = i + 1; j < slots.length; j++) {
      if (slotsOverlap(slots[i], slots[j])) {
        pairs.push([slots[i], slots[j]]);
      }
    }
  }
  return pairs;
}

/**
 * Validates the entire timetable against all 6 scheduling constraints plus partial interval overlaps.
 * Pure function with no UI dependencies — independently unit-testable.
 */
export function validateTimetable(
  entries: TimetableEntry[],
  dataset: Omit<TimetableDataset, 'entries'>
): ValidationResult {
  const conflicts: Conflict[] = [];
  const conflictEntryIdSet = new Set<string>();

  const courseMap = new Map(dataset.courses.map((c) => [c.id, c]));
  const instructorMap = new Map(dataset.instructors.map((i) => [i.id, i]));
  const roomMap = new Map(dataset.classrooms.map((r) => [r.id, r]));
  const sectionMap = new Map(dataset.sections.map((s) => [s.id, s]));
  const slotMap = new Map(dataset.timeSlots.map((s) => [s.id, s]));

  const pushConflict = (conflict: Omit<Conflict, 'id'>) => {
    conflict.entryIds.forEach((id) => conflictEntryIdSet.add(id));
    conflicts.push({
      id: `cnf-${conflicts.length + 1}-${conflict.type}`,
      ...conflict,
    });
  };

  // 1. Unary checks per entry (references, availability, capacity, room type)
  for (const entry of entries) {
    const course = courseMap.get(entry.courseId);
    const instructor = instructorMap.get(entry.instructorId);
    const room = roomMap.get(entry.classroomId);
    const section = sectionMap.get(entry.sectionId);
    const slot = slotMap.get(entry.slotId);

    if (!course || !instructor || !room || !section || !slot || !dataset.days.includes(entry.day)) {
      pushConflict({
        type: ConflictType.MISSING_REFERENCE,
        label: 'Invalid Reference',
        message: `Entry ${entry.id} references a deleted course, instructor, classroom, section, day, or slot.`,
        entryIds: [entry.id],
        day: entry.day,
        slotId: entry.slotId,
      });
      continue;
    }

    // Instructor availability check
    const availKey = `${entry.day}::${entry.slotId}`;
    if (!instructor.availability.includes(availKey)) {
      pushConflict({
        type: ConflictType.INSTRUCTOR_UNAVAILABLE,
        label: 'Instructor Unavailable',
        message: `${instructor.name} is unavailable on ${entry.day} (${slot.label}) for ${course.code}.`,
        entryIds: [entry.id],
        day: entry.day,
        slotId: entry.slotId,
      });
    }

    // Room capacity check
    if (room.capacity < section.size) {
      pushConflict({
        type: ConflictType.ROOM_CAPACITY,
        label: 'Capacity Exceeded',
        message: `${room.roomNumber} holds ${room.capacity} students, but ${section.name} requires ${section.size} for ${course.code}.`,
        entryIds: [entry.id],
        day: entry.day,
        slotId: entry.slotId,
      });
    }

    // Room type check (lab course must be in lab room)
    if (course.requiresLab && room.type !== 'lab') {
      pushConflict({
        type: ConflictType.ROOM_TYPE_MISMATCH,
        label: 'Lab Room Required',
        message: `${course.code} (${course.title}) requires a laboratory room, but is assigned to ${room.roomNumber} (${room.type}).`,
        entryIds: [entry.id],
        day: entry.day,
        slotId: entry.slotId,
      });
    }
  }

  // 2. Pairwise overlap checks on the same day
  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      const a = entries[i];
      const b = entries[j];
      if (a.day !== b.day) continue;

      const slotA = slotMap.get(a.slotId);
      const slotB = slotMap.get(b.slotId);
      if (!slotA || !slotB || !slotsOverlap(slotA, slotB)) continue;

      const courseA = courseMap.get(a.courseId);
      const courseB = courseMap.get(b.courseId);
      const timeLabel = slotA.id === slotB.id ? slotA.label : `${slotA.label} & ${slotB.label}`;
      const labelA = courseA ? `${courseA.code}` : a.courseId;
      const labelB = courseB ? `${courseB.code}` : b.courseId;

      if (a.instructorId === b.instructorId) {
        const inst = instructorMap.get(a.instructorId);
        pushConflict({
          type: ConflictType.INSTRUCTOR_OVERLAP,
          label: 'Instructor Double-Booked',
          message: `${inst?.name ?? a.instructorId} is assigned to both ${labelA} and ${labelB} on ${a.day} (${timeLabel}).`,
          entryIds: [a.id, b.id],
          day: a.day,
          slotId: a.slotId,
        });
      }

      if (a.classroomId === b.classroomId) {
        const room = roomMap.get(a.classroomId);
        pushConflict({
          type: ConflictType.ROOM_OVERLAP,
          label: 'Room Double-Booked',
          message: `${room?.roomNumber ?? a.classroomId} hosts both ${labelA} and ${labelB} on ${a.day} (${timeLabel}).`,
          entryIds: [a.id, b.id],
          day: a.day,
          slotId: a.slotId,
        });
      }

      if (a.sectionId === b.sectionId) {
        const section = sectionMap.get(a.sectionId);
        pushConflict({
          type: ConflictType.SECTION_OVERLAP,
          label: 'Section Overlap',
          message: `${section?.name ?? a.sectionId} has overlapping classes (${labelA} and ${labelB}) on ${a.day} (${timeLabel}).`,
          entryIds: [a.id, b.id],
          day: a.day,
          slotId: a.slotId,
        });
      }
    }
  }

  return {
    valid: conflicts.length === 0,
    conflicts,
    conflictEntryIds: Array.from(conflictEntryIdSet),
  };
}

/**
 * Validates a single proposed new or updated entry against the rest of the timetable.
 * Returns only conflicts involving the proposed entry (plus full validation status).
 */
export function validateProposedEntry(
  candidate: TimetableEntry,
  existingEntries: TimetableEntry[],
  dataset: Omit<TimetableDataset, 'entries'>
): { valid: boolean; conflicts: Conflict[]; allEntries: TimetableEntry[] } {
  const withoutSelf = existingEntries.filter((e) => e.id !== candidate.id);
  const allEntries = [...withoutSelf, candidate];
  const full = validateTimetable(allEntries, dataset);
  const entryConflicts = full.conflicts.filter((c) => c.entryIds.includes(candidate.id));
  return {
    valid: entryConflicts.length === 0,
    conflicts: entryConflicts,
    allEntries,
  };
}

/**
 * Finds valid (conflict-free) slot + room alternatives for a given entry.
 */
export function findValidAlternatives(
  candidate: TimetableEntry,
  existingEntries: TimetableEntry[],
  dataset: Omit<TimetableDataset, 'entries'>,
  limit = 6
): Array<{ day: string; slotId: string; classroomId: string }> {
  const alternatives: Array<{ day: string; slotId: string; classroomId: string }> = [];
  const sortedSlots = sortTimeSlots(dataset.timeSlots);

  for (const day of dataset.days) {
    for (const slot of sortedSlots) {
      for (const room of dataset.classrooms) {
        const testEntry: TimetableEntry = {
          ...candidate,
          day,
          slotId: slot.id,
          classroomId: room.id,
        };
        const check = validateProposedEntry(testEntry, existingEntries, dataset);
        if (check.valid) {
          alternatives.push({ day, slotId: slot.id, classroomId: room.id });
          if (alternatives.length >= limit) return alternatives;
        }
      }
    }
  }

  return alternatives;
}
