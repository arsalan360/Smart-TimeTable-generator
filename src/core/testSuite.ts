import { createInitialDataset } from '../data/sampleData';
import { ConflictType, TestCaseResult, TimetableEntry } from '../types/timetable';
import { generateTimetable } from './scheduler';
import { validateProposedEntry, validateTimetable } from './validator';

function runTest(
  id: string,
  name: string,
  category: string,
  fn: () => string
): TestCaseResult {
  const start = performance.now();
  try {
    const details = fn();
    return {
      id,
      name,
      category,
      passed: true,
      durationMs: Number((performance.now() - start).toFixed(2)),
      details,
    };
  } catch (err) {
    return {
      id,
      name,
      category,
      passed: false,
      durationMs: Number((performance.now() - start).toFixed(2)),
      details: err instanceof Error ? err.message : String(err),
    };
  }
}

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(message);
  }
}

/**
 * Automated unit test suite covering all 6 required cases from Lab #12 Section 10
 * plus instructor availability, partial interval overlap, and official timetable integrity.
 */
export function runUnitTestSuite(): TestCaseResult[] {
  return [
    runTest(
      'T-01',
      'Official Fall 2026 Semester VI BS SE-A timetable is conflict-free',
      'Schedule Integrity',
      () => {
        const ds = createInitialDataset();
        const res = validateTimetable(ds.entries, ds);
        const expected = ds.courses.reduce((sum, c) => sum + c.weeklySessions, 0);
        assert(res.valid, `Expected 0 conflicts, got ${res.conflicts.length}.`);
        assert(ds.entries.length === expected, `Expected ${expected} sessions, got ${ds.entries.length}.`);
        return `Verified all ${ds.entries.length}/${expected} sessions across ${ds.courses.length} courses and ${ds.instructors.length} faculty members with 0 conflicts.`;
      }
    ),
    runTest(
      'T-02',
      'Generates a valid conflict-free timetable from suitable input',
      'Generation',
      () => {
        const ds = createInitialDataset();
        const result = generateTimetable(ds);
        const expectedCount = ds.courses.reduce((sum, c) => sum + c.weeklySessions, 0);
        assert(result.validation.valid, `Expected valid schedule, got ${result.validation.conflicts.length} conflict(s).`);
        assert(result.unscheduled.length === 0, `Expected 0 unscheduled sessions, got ${result.unscheduled.length}.`);
        assert(result.entries.length === expectedCount, `Expected ${expectedCount} scheduled sessions, got ${result.entries.length}.`);
        return `Scheduled all ${result.entries.length}/${expectedCount} sessions with 0 conflicts in ${result.iterations} solver step(s).`;
      }
    ),
    runTest(
      'T-03',
      'Rejects same instructor assigned to overlapping classes',
      'Instructor Constraint',
      () => {
        const ds = createInitialDataset();
        const overlapping: TimetableEntry[] = [
          { id: 'a', courseId: 'crs-cse-301', sessionNumber: 1, instructorId: 'ins-uw', classroomId: 'lab-cl-lib', sectionId: 'sec-bsse-a', day: 'Monday', slotId: 'slot-0830' },
          { id: 'b', courseId: 'crs-cse-301p', sessionNumber: 1, instructorId: 'ins-uw', classroomId: 'lab-cs', sectionId: 'sec-bsse-a', day: 'Monday', slotId: 'slot-0830' },
        ];
        const res = validateTimetable(overlapping, ds);
        const found = res.conflicts.find((c) => c.type === ConflictType.INSTRUCTOR_OVERLAP);
        assert(!res.valid && Boolean(found), 'Expected INSTRUCTOR_OVERLAP conflict to be reported.');
        return `Detected: "${found!.message}"`;
      }
    ),
    runTest(
      'T-04',
      'Rejects same classroom assigned to overlapping classes',
      'Room Constraint',
      () => {
        const ds = createInitialDataset();
        const overlapping: TimetableEntry[] = [
          { id: 'a', courseId: 'crs-cns-302', sessionNumber: 1, instructorId: 'ins-fs', classroomId: 'room-302', sectionId: 'sec-bsse-a', day: 'Thursday', slotId: 'slot-0830' },
          { id: 'b', courseId: 'crs-msc-203', sessionNumber: 1, instructorId: 'ins-shr', classroomId: 'room-302', sectionId: 'sec-bsse-a', day: 'Thursday', slotId: 'slot-0830' },
        ];
        const res = validateTimetable(overlapping, ds);
        const found = res.conflicts.find((c) => c.type === ConflictType.ROOM_OVERLAP);
        assert(!res.valid && Boolean(found), 'Expected ROOM_OVERLAP conflict to be reported.');
        return `Detected: "${found!.message}"`;
      }
    ),
    runTest(
      'T-05',
      'Rejects same student section attending overlapping classes',
      'Section Constraint',
      () => {
        const ds = createInitialDataset();
        const overlapping: TimetableEntry[] = [
          { id: 'a', courseId: 'crs-cns-302', sessionNumber: 1, instructorId: 'ins-fs', classroomId: 'room-302', sectionId: 'sec-bsse-a', day: 'Tuesday', slotId: 'slot-0930' },
          { id: 'b', courseId: 'crs-cse-304', sessionNumber: 1, instructorId: 'ins-mur', classroomId: 'room-303', sectionId: 'sec-bsse-a', day: 'Tuesday', slotId: 'slot-0930' },
        ];
        const res = validateTimetable(overlapping, ds);
        const found = res.conflicts.find((c) => c.type === ConflictType.SECTION_OVERLAP);
        assert(!res.valid && Boolean(found), 'Expected SECTION_OVERLAP conflict to be reported.');
        return `Detected: "${found!.message}"`;
      }
    ),
    runTest(
      'T-06',
      'Rejects an invalid manual edit with an explanatory message',
      'Manual Editing',
      () => {
        const ds = createInitialDataset();
        const target = ds.entries[0]; // CSE-304 on Monday 08:30
        const invalidEdit: TimetableEntry = {
          ...target,
          day: 'Thursday',
          slotId: 'slot-0830', // Occupied by CNS-302 in R-302
          classroomId: 'room-302',
        };
        const check = validateProposedEntry(invalidEdit, ds.entries, ds);
        assert(!check.valid && check.conflicts.length >= 2, 'Expected invalid edit to be rejected with multiple conflict messages.');
        return `Rejected edit with ${check.conflicts.length} reason(s): ${check.conflicts.map((c) => c.label).join(', ')}.`;
      }
    ),
    runTest(
      'T-07',
      'Rejects insufficient room capacity and unsuitable room type',
      'Capacity & Room Type',
      () => {
        const ds = createInitialDataset();
        ds.classrooms.push({ id: 'room-tiny', roomNumber: 'R-Tiny', capacity: 25, type: 'lecture', building: 'Test' });
        const badEntries: TimetableEntry[] = [
          { id: 'cap', courseId: 'crs-cns-302', sessionNumber: 1, instructorId: 'ins-fs', classroomId: 'room-tiny', sectionId: 'sec-bsse-a', day: 'Wednesday', slotId: 'slot-0830' },
          { id: 'lab', courseId: 'crs-cse-301p', sessionNumber: 1, instructorId: 'ins-tah', classroomId: 'room-301', sectionId: 'sec-bsse-a', day: 'Friday', slotId: 'slot-0930' },
        ];
        const res = validateTimetable(badEntries, ds);
        const capErr = res.conflicts.find((c) => c.type === ConflictType.ROOM_CAPACITY);
        const typeErr = res.conflicts.find((c) => c.type === ConflictType.ROOM_TYPE_MISMATCH);
        assert(Boolean(capErr) && Boolean(typeErr), 'Expected both ROOM_CAPACITY and ROOM_TYPE_MISMATCH conflicts.');
        return `Detected both violations: "${capErr!.label}" and "${typeErr!.label}".`;
      }
    ),
    runTest(
      'T-08',
      'Rejects scheduling during an instructor unavailable time slot',
      'Availability',
      () => {
        const ds = createInitialDataset();
        // ins-mur is unavailable Friday slot-1630
        const entries: TimetableEntry[] = [
          { id: 'avail', courseId: 'crs-cse-304', sessionNumber: 1, instructorId: 'ins-mur', classroomId: 'room-303', sectionId: 'sec-bsse-a', day: 'Friday', slotId: 'slot-1630' },
        ];
        const res = validateTimetable(entries, ds);
        const found = res.conflicts.find((c) => c.type === ConflictType.INSTRUCTOR_UNAVAILABLE);
        assert(!res.valid && Boolean(found), 'Expected INSTRUCTOR_UNAVAILABLE conflict.');
        return `Detected: "${found!.message}"`;
      }
    ),
    runTest(
      'T-09',
      'Detects partial interval overlap between longer custom time slots',
      'Partial Overlap',
      () => {
        const ds = createInitialDataset();
        ds.timeSlots.push({ id: 'slot-long', label: '09:00–10:30', startTime: '09:00', endTime: '10:30' });
        const entries: TimetableEntry[] = [
          { id: 'p1', courseId: 'crs-cns-302', sessionNumber: 1, instructorId: 'ins-fs', classroomId: 'room-302', sectionId: 'sec-bsse-a', day: 'Wednesday', slotId: 'slot-0830' },
          { id: 'p2', courseId: 'crs-msc-203', sessionNumber: 1, instructorId: 'ins-shr', classroomId: 'room-302', sectionId: 'sec-bsse-a', day: 'Wednesday', slotId: 'slot-long' },
        ];
        const res = validateTimetable(entries, ds);
        const found = res.conflicts.find((c) => c.type === ConflictType.ROOM_OVERLAP);
        assert(!res.valid && Boolean(found), 'Expected partial interval overlap (08:30–09:25 vs 09:00–10:30) to be caught.');
        return `Detected partial overlap: "${found!.message}"`;
      }
    ),
  ];
}
