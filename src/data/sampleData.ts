import type { TimetableDataset, TimetableEntry } from '../types/timetable';

export const DEFAULT_DAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

/** Exact 55-minute university periods from the official Fall 2026 Semester VI BS SE-A timetable */
export const DEFAULT_TIME_SLOTS = [
  { id: 'slot-0830', label: '08:30 – 09:25', startTime: '08:30', endTime: '09:25' },
  { id: 'slot-0930', label: '09:30 – 10:25', startTime: '09:30', endTime: '10:25' },
  { id: 'slot-1030', label: '10:30 – 11:25', startTime: '10:30', endTime: '11:25' },
  { id: 'slot-1130', label: '11:30 – 12:25', startTime: '11:30', endTime: '12:25' },
  { id: 'slot-1230', label: '12:30 – 01:25', startTime: '12:30', endTime: '13:25' },
  { id: 'slot-1330', label: '01:30 – 02:25', startTime: '13:30', endTime: '14:25' },
  { id: 'slot-1430', label: '02:30 – 03:25', startTime: '14:30', endTime: '15:25' },
  { id: 'slot-1530', label: '03:30 – 04:25', startTime: '15:30', endTime: '16:25' },
  { id: 'slot-1630', label: '04:30 – 05:25', startTime: '16:30', endTime: '17:25' },
];

export function buildAllAvailability(days: string[], slotIds: string[]): string[] {
  const keys: string[] = [];
  for (const day of days) {
    for (const slotId of slotIds) {
      keys.push(`${day}::${slotId}`);
    }
  }
  return keys;
}

function buildFilteredAvailability(
  days: string[],
  slotIds: string[],
  exclude: string[]
): string[] {
  const excludedSet = new Set(exclude);
  return buildAllAvailability(days, slotIds).filter((k) => !excludedSet.has(k));
}

export function createInitialDataset(): TimetableDataset {
  const days = [...DEFAULT_DAYS];
  const timeSlots = DEFAULT_TIME_SLOTS.map((s) => ({ ...s }));
  const slotIds = timeSlots.map((s) => s.id);

  const sections = [
    {
      id: 'sec-bsse-a',
      name: 'BS SE-A (Sem VI)',
      size: 40,
      department: 'Software Engineering',
    },
  ];

  // Exact faculty names & codes from the official Fall 2026 Semester VI timetable
  const instructors = [
    {
      id: 'ins-fs',
      name: 'Fauzan Saeed (FS.)',
      email: 'f.saeed@uit.edu',
      availability: buildAllAvailability(days, slotIds),
    },
    {
      id: 'ins-sw',
      name: 'Shaukat Wasi (817)',
      email: 's.wasi@uit.edu',
      availability: buildAllAvailability(days, slotIds),
    },
    {
      id: 'ins-ij',
      name: 'Imran Jami (818)',
      email: 'i.jami@uit.edu',
      availability: buildAllAvailability(days, slotIds),
    },
    {
      id: 'ins-uw',
      name: 'Usman Waheed (UW.)',
      email: 'u.waheed@uit.edu',
      availability: buildAllAvailability(days, slotIds),
    },
    {
      id: 'ins-tah',
      name: 'Talha Ahmed (TAH)',
      email: 't.ahmed@uit.edu',
      availability: buildAllAvailability(days, slotIds),
    },
    {
      id: 'ins-mur',
      name: 'Mujeeb Ur Rehman (MUR)',
      email: 'm.rehman@uit.edu',
      availability: buildFilteredAvailability(days, slotIds, ['Friday::slot-1630']),
    },
    {
      id: 'ins-shr',
      name: 'Syed Hafeez-Ur-Rahman (SHR)',
      email: 's.hafeez@uit.edu',
      availability: buildAllAvailability(days, slotIds),
    },
  ];

  // Exact rooms & labs from the official Fall 2026 timetable
  const classrooms = [
    { id: 'room-301', roomNumber: 'R-301', capacity: 50, type: 'lecture' as const, building: 'Main Block' },
    { id: 'room-302', roomNumber: 'R-302', capacity: 50, type: 'lecture' as const, building: 'Main Block' },
    { id: 'room-303', roomNumber: 'R-303', capacity: 45, type: 'lecture' as const, building: 'Main Block' },
    { id: 'room-401', roomNumber: 'R-401', capacity: 45, type: 'lecture' as const, building: 'Block B' },
    { id: 'room-202', roomNumber: 'R-202', capacity: 42, type: 'lecture' as const, building: 'Main Block' },
    { id: 'lab-cl-2', roomNumber: 'CL-II', capacity: 45, type: 'lab' as const, building: 'CS Wing' },
    { id: 'lab-cl-lib', roomNumber: 'CL-LIB', capacity: 45, type: 'lab' as const, building: 'Library Wing' },
    { id: 'lab-cs', roomNumber: 'CS LAB', capacity: 45, type: 'lab' as const, building: 'CS Wing' },
  ];

  // Exact Theory + Practical courses matching the official Course Table
  const courses = [
    {
      id: 'crs-cns-302',
      code: 'CNS-302',
      title: 'Information Security',
      creditHours: 3,
      weeklySessions: 3,
      instructorId: 'ins-fs',
      sectionId: 'sec-bsse-a',
      requiresLab: false,
      sectionCode: 'Fall 2026-24SP-BS SE-CNS-302-A-8755',
      colorKey: 'indigo',
    },
    {
      id: 'crs-csc-302',
      code: 'CSC-302',
      title: 'Parallel And Distributed Computing',
      creditHours: 3,
      weeklySessions: 3,
      instructorId: 'ins-sw',
      sectionId: 'sec-bsse-a',
      requiresLab: false, // Official table lists 3+0 Lecture (held in CL-II)
      sectionCode: 'Fall 2026-24SP-BS SE-CSC-302-A-8760',
      colorKey: 'sky',
    },
    {
      id: 'crs-csc-315',
      code: 'CSC-315',
      title: 'Data Warehousing And Data Mining',
      creditHours: 3,
      weeklySessions: 3,
      instructorId: 'ins-ij',
      sectionId: 'sec-bsse-a',
      requiresLab: false, // Official table lists 3+0 Lecture (R-303, R-401)
      sectionCode: 'Fall 2026-24SP-BS SE-CSC-315-A-8750',
      colorKey: 'teal',
    },
    {
      id: 'crs-cse-301',
      code: 'CSE-301',
      title: 'Software Construction And Development',
      creditHours: 2,
      weeklySessions: 2,
      instructorId: 'ins-uw',
      sectionId: 'sec-bsse-a',
      requiresLab: false, // Official table lists 2+0 Lecture (held in CL-LIB)
      sectionCode: 'Fall 2026-24SP-BS SE-CSE-301-A-8759',
      colorKey: 'blue',
    },
    {
      id: 'crs-cse-301p',
      code: 'CSE-301 (P)',
      title: 'Software Construction And Development (Lab)',
      creditHours: 1,
      weeklySessions: 3,
      instructorId: 'ins-tah',
      sectionId: 'sec-bsse-a',
      requiresLab: true, // Official table lists 0+1 Practical (CS LAB)
      sectionCode: 'Fall 2026-24SP-BS SE-CSE-301 (P)-A-8752',
      colorKey: 'violet',
    },
    {
      id: 'crs-cse-304',
      code: 'CSE-304',
      title: 'Software Project Management',
      creditHours: 3,
      weeklySessions: 3,
      instructorId: 'ins-mur',
      sectionId: 'sec-bsse-a',
      requiresLab: false,
      sectionCode: 'Fall 2026-24SP-BS SE-CSE-304-A-8747',
      colorKey: 'amber',
    },
    {
      id: 'crs-msc-203',
      code: 'MSC-203',
      title: 'Principles Of Management',
      creditHours: 3,
      weeklySessions: 3,
      instructorId: 'ins-shr',
      sectionId: 'sec-bsse-a',
      requiresLab: false,
      sectionCode: 'Fall 2026-24SP-BS SE-MSC-203-A-8763',
      colorKey: 'rose',
    },
  ];

  // Exact schedule transcribed from IMG-20260923-WA0013_65482c6a.jpg (20 weekly hours, 0 conflicts)
  const entries: TimetableEntry[] = [
    // MONDAY (7 hours)
    { id: 'ent-mon-1', courseId: 'crs-cse-304', sessionNumber: 1, instructorId: 'ins-mur', classroomId: 'room-303', sectionId: 'sec-bsse-a', day: 'Monday', slotId: 'slot-0830' },
    { id: 'ent-mon-2', courseId: 'crs-cse-304', sessionNumber: 2, instructorId: 'ins-mur', classroomId: 'room-303', sectionId: 'sec-bsse-a', day: 'Monday', slotId: 'slot-0930' },
    { id: 'ent-mon-3', courseId: 'crs-cse-304', sessionNumber: 3, instructorId: 'ins-mur', classroomId: 'room-303', sectionId: 'sec-bsse-a', day: 'Monday', slotId: 'slot-1030' },
    { id: 'ent-mon-4', courseId: 'crs-csc-315', sessionNumber: 1, instructorId: 'ins-ij', classroomId: 'room-303', sectionId: 'sec-bsse-a', day: 'Monday', slotId: 'slot-1130' },
    { id: 'ent-mon-5', courseId: 'crs-cse-301p', sessionNumber: 1, instructorId: 'ins-tah', classroomId: 'lab-cs', sectionId: 'sec-bsse-a', day: 'Monday', slotId: 'slot-1430' },
    { id: 'ent-mon-6', courseId: 'crs-cse-301p', sessionNumber: 2, instructorId: 'ins-tah', classroomId: 'lab-cs', sectionId: 'sec-bsse-a', day: 'Monday', slotId: 'slot-1530' },
    { id: 'ent-mon-7', courseId: 'crs-cse-301p', sessionNumber: 3, instructorId: 'ins-tah', classroomId: 'lab-cs', sectionId: 'sec-bsse-a', day: 'Monday', slotId: 'slot-1630' },

    // THURSDAY (7 hours)
    { id: 'ent-thu-1', courseId: 'crs-cns-302', sessionNumber: 1, instructorId: 'ins-fs', classroomId: 'room-302', sectionId: 'sec-bsse-a', day: 'Thursday', slotId: 'slot-0830' },
    { id: 'ent-thu-2', courseId: 'crs-cns-302', sessionNumber: 2, instructorId: 'ins-fs', classroomId: 'room-302', sectionId: 'sec-bsse-a', day: 'Thursday', slotId: 'slot-0930' },
    { id: 'ent-thu-3', courseId: 'crs-cns-302', sessionNumber: 3, instructorId: 'ins-fs', classroomId: 'room-302', sectionId: 'sec-bsse-a', day: 'Thursday', slotId: 'slot-1030' },
    { id: 'ent-thu-4', courseId: 'crs-csc-315', sessionNumber: 2, instructorId: 'ins-ij', classroomId: 'room-401', sectionId: 'sec-bsse-a', day: 'Thursday', slotId: 'slot-1330' },
    { id: 'ent-thu-5', courseId: 'crs-csc-315', sessionNumber: 3, instructorId: 'ins-ij', classroomId: 'room-401', sectionId: 'sec-bsse-a', day: 'Thursday', slotId: 'slot-1430' },
    { id: 'ent-thu-6', courseId: 'crs-cse-301', sessionNumber: 1, instructorId: 'ins-uw', classroomId: 'lab-cl-lib', sectionId: 'sec-bsse-a', day: 'Thursday', slotId: 'slot-1530' },
    { id: 'ent-thu-7', courseId: 'crs-cse-301', sessionNumber: 2, instructorId: 'ins-uw', classroomId: 'lab-cl-lib', sectionId: 'sec-bsse-a', day: 'Thursday', slotId: 'slot-1630' },

    // SATURDAY (6 hours)
    { id: 'ent-sat-1', courseId: 'crs-csc-302', sessionNumber: 1, instructorId: 'ins-sw', classroomId: 'lab-cl-2', sectionId: 'sec-bsse-a', day: 'Saturday', slotId: 'slot-0830' },
    { id: 'ent-sat-2', courseId: 'crs-csc-302', sessionNumber: 2, instructorId: 'ins-sw', classroomId: 'lab-cl-2', sectionId: 'sec-bsse-a', day: 'Saturday', slotId: 'slot-0930' },
    { id: 'ent-sat-3', courseId: 'crs-csc-302', sessionNumber: 3, instructorId: 'ins-sw', classroomId: 'lab-cl-2', sectionId: 'sec-bsse-a', day: 'Saturday', slotId: 'slot-1030' },
    { id: 'ent-sat-4', courseId: 'crs-msc-203', sessionNumber: 1, instructorId: 'ins-shr', classroomId: 'room-301', sectionId: 'sec-bsse-a', day: 'Saturday', slotId: 'slot-1230' },
    { id: 'ent-sat-5', courseId: 'crs-msc-203', sessionNumber: 2, instructorId: 'ins-shr', classroomId: 'room-301', sectionId: 'sec-bsse-a', day: 'Saturday', slotId: 'slot-1330' },
    { id: 'ent-sat-6', courseId: 'crs-msc-203', sessionNumber: 3, instructorId: 'ins-shr', classroomId: 'room-202', sectionId: 'sec-bsse-a', day: 'Saturday', slotId: 'slot-1430' },
  ];

  return {
    university: 'UIT University',
    term: 'Fall 2026',
    days,
    timeSlots,
    sections,
    instructors,
    classrooms,
    courses,
    entries,
    approvedAt: new Date().toISOString(),
  };
}

/**
 * Generates an intentionally conflicted schedule to demonstrate FR-08 conflict detection:
 * - Room + Section double-booking (CNS-302 placed on Monday 08:30–09:25 in R-303 with CSE-304)
 * - Lab room type mismatch (CSE-301 (P) placed in lecture room R-301)
 * - Instructor double-booking (Talha Ahmed assigned to CSE-304 on Monday 08:30 alongside CNS-302)
 */
export function createConflictDemoEntries(dataset: TimetableDataset): TimetableEntry[] {
  const base = createInitialDataset().entries;
  const modified = base.map((entry) => {
    if (entry.id === 'ent-thu-1') {
      return { ...entry, day: 'Monday', slotId: 'slot-0830', classroomId: 'room-303' };
    }
    if (entry.id === 'ent-mon-5') {
      return { ...entry, classroomId: 'room-301' };
    }
    if (entry.id === 'ent-mon-1') {
      return { ...entry, instructorId: 'ins-tah' };
    }
    return entry;
  });

  return modified.filter(
    (e) =>
      dataset.courses.some((c) => c.id === e.courseId) &&
      dataset.instructors.some((i) => i.id === e.instructorId) &&
      dataset.classrooms.some((r) => r.id === e.classroomId) &&
      dataset.sections.some((s) => s.id === e.sectionId) &&
      dataset.days.includes(e.day) &&
      dataset.timeSlots.some((t) => t.id === e.slotId)
  );
}
