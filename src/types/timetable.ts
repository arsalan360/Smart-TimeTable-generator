/**
 * Domain models for the Smart University Timetable Generator (CSE-301 Lab #12)
 */

export type RoomType = 'lecture' | 'lab';

export interface TimeSlot {
  id: string;
  label: string;
  startTime: string; // HH:MM (24h)
  endTime: string;   // HH:MM (24h)
}

export interface StudentSection {
  id: string;
  name: string;
  size: number;
  department: string;
}

export interface Instructor {
  id: string;
  name: string;
  email: string;
  /** Keys are `${day}::${slotId}` for available intervals */
  availability: string[];
}

export interface Classroom {
  id: string;
  roomNumber: string;
  capacity: number;
  type: RoomType;
  building: string;
}

export interface Course {
  id: string;
  code: string;
  title: string;
  creditHours: number;
  weeklySessions: number;
  instructorId: string;
  sectionId: string;
  requiresLab: boolean;
  /** Official registration section code from university portal (e.g. Fall 2026-24SP-BS SE-CNS-302-A-8755) */
  sectionCode?: string;
  /** Visual accent token for color-coded timetable cards */
  colorKey?: string;
}

export interface TimetableEntry {
  id: string;
  courseId: string;
  sessionNumber: number; // 1..weeklySessions
  instructorId: string;
  classroomId: string;
  sectionId: string;
  day: string;
  slotId: string;
}

export enum ConflictType {
  INSTRUCTOR_OVERLAP = 'INSTRUCTOR_OVERLAP',
  ROOM_OVERLAP = 'ROOM_OVERLAP',
  SECTION_OVERLAP = 'SECTION_OVERLAP',
  INSTRUCTOR_UNAVAILABLE = 'INSTRUCTOR_UNAVAILABLE',
  ROOM_CAPACITY = 'ROOM_CAPACITY',
  ROOM_TYPE_MISMATCH = 'ROOM_TYPE_MISMATCH',
  MISSING_REFERENCE = 'MISSING_REFERENCE',
}

export interface Conflict {
  id: string;
  type: ConflictType;
  label: string;
  message: string;
  entryIds: string[];
  day?: string;
  slotId?: string;
}

export interface ValidationResult {
  valid: boolean;
  conflicts: Conflict[];
  conflictEntryIds: string[];
}

export interface TimetableDataset {
  university: string;
  term: string;
  days: string[];
  timeSlots: TimeSlot[];
  sections: StudentSection[];
  instructors: Instructor[];
  classrooms: Classroom[];
  courses: Course[];
  entries: TimetableEntry[];
  approvedAt?: string | null;
}

export interface ScheduleSnapshot {
  id: string;
  name: string;
  createdAt: string;
  entryCount: number;
  valid: boolean;
  entries: TimetableEntry[];
}

export interface UnscheduledItem {
  courseId: string;
  courseCode: string;
  sessionNumber: number;
  reason: string;
}

export interface GenerationResult {
  entries: TimetableEntry[];
  validation: ValidationResult;
  unscheduled: UnscheduledItem[];
  iterations: number;
}

export interface ScheduleMetrics {
  totalSessions: number;
  requiredSessions: number;
  totalGaps: number;
  activeDays: number;
  roomUtilizationPct: number;
  morningRatioPct: number;
  conflictCount: number;
}

export interface AIProposedChange {
  id: string;
  action: 'move' | 'update' | 'add' | 'remove';
  entryId?: string;
  courseId: string;
  courseCode: string;
  sessionNumber: number;
  targetDay?: string;
  targetSlotId?: string;
  targetClassroomId?: string;
  targetInstructorId?: string;
  reason: string;
}

export interface AIAssistantResponse {
  mode: 'assistant' | 'generate' | 'optimize';
  summary: string;
  changes?: AIProposedChange[];
  candidateEntries?: TimetableEntry[];
  notes?: string[];
}

export interface TestCaseResult {
  id: string;
  name: string;
  category: string;
  passed: boolean;
  durationMs: number;
  details: string;
}
