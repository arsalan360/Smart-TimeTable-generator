import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Building2,
  CalendarDays,
  ChevronDown,
  Clock,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  Menu,
  RefreshCw,
  Sparkles,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  Classroom,
  Course,
  Instructor,
  ScheduleSnapshot,
  StudentSection,
  TimeSlot,
  TimetableDataset,
  TimetableEntry,
} from './types/timetable';
import {
  buildAllAvailability,
  createConflictDemoEntries,
  createInitialDataset,
} from './data/sampleData';
import { validateProposedEntry, validateTimetable } from './core/validator';
import { computeScheduleMetrics, generateTimetable } from './core/scheduler';
import {
  exportDatasetJSON,
  exportTimetableCSV,
  exportTimetablePDF,
} from './core/exporter';
import { TimetableGridView } from './components/TimetableGridView';
import { EntryEditorDrawer } from './components/EntryEditorDrawer';
import { CoursesView } from './components/CoursesView';
import { InstructorsView } from './components/InstructorsView';
import { ClassroomsAndSectionsView } from './components/ClassroomsAndSectionsView';
import { TimeSlotsView } from './components/TimeSlotsView';
import { AIAssistantView } from './components/AIAssistantView';
import { TestsAndDocsView } from './components/TestsAndDocsView';

type NavTab =
  | 'timetable'
  | 'courses'
  | 'instructors'
  | 'rooms'
  | 'slots'
  | 'ai'
  | 'tests';

const STORAGE_KEY_DATASET = 'uit_timetable_dataset_v4';
const STORAGE_KEY_SNAPSHOTS = 'uit_timetable_snapshots_v4';

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'timetable', label: 'Timetable', icon: CalendarDays },
  { id: 'courses', label: 'Courses', icon: BookOpen },
  { id: 'instructors', label: 'Instructors', icon: Users },
  { id: 'rooms', label: 'Rooms & Sections', icon: Building2 },
  { id: 'slots', label: 'Time Slots', icon: Clock },
  { id: 'ai', label: 'AI Assistant', icon: Sparkles },
  { id: 'tests', label: 'Tests & Docs', icon: FlaskConical },
];

const WEEK_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function loadSavedDataset(): TimetableDataset {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DATASET);
    if (!raw) return createInitialDataset();
    const parsed = JSON.parse(raw) as TimetableDataset;
    if (
      Array.isArray(parsed.days) &&
      Array.isArray(parsed.timeSlots) &&
      Array.isArray(parsed.courses) &&
      Array.isArray(parsed.instructors) &&
      Array.isArray(parsed.classrooms) &&
      Array.isArray(parsed.sections) &&
      Array.isArray(parsed.entries)
    ) {
      return parsed;
    }
    return createInitialDataset();
  } catch {
    return createInitialDataset();
  }
}

function loadSavedSnapshots(): ScheduleSnapshot[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SNAPSHOTS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [dataset, setDataset] = useState<TimetableDataset>(loadSavedDataset);
  const [snapshots, setSnapshots] = useState<ScheduleSnapshot[]>(loadSavedSnapshots);
  const [activeTab, setActiveTab] = useState<NavTab>('timetable');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);

  const [filterMode, setFilterMode] = useState<'all' | 'section' | 'instructor' | 'room'>('all');
  const [filterEntityId, setFilterEntityId] = useState<string>('');

  const [editorState, setEditorState] = useState<{
    mode: 'add' | 'edit';
    entry: TimetableEntry;
  } | null>(null);

  const [noticeBanner, setNoticeBanner] = useState<{
    type: 'success' | 'error' | 'warning';
    text: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  // Persist changes locally
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_DATASET, JSON.stringify(dataset));
    } catch {
      // Ignore quota errors
    }
  }, [dataset]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SNAPSHOTS, JSON.stringify(snapshots));
    } catch {
      // Ignore quota errors
    }
  }, [snapshots]);

  // Close export dropdown on outside click
  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    if (exportMenuOpen) {
      document.addEventListener('mousedown', onClickOutside);
    }
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [exportMenuOpen]);

  const validation = useMemo(() => validateTimetable(dataset.entries, dataset), [dataset]);
  const metrics = useMemo(() => computeScheduleMetrics(dataset), [dataset]);

  // Keep filterEntityId synced when switching filter modes
  const handleFilterModeChange = (mode: 'all' | 'section' | 'instructor' | 'room') => {
    setFilterMode(mode);
    if (mode === 'all') {
      setFilterEntityId('');
    } else if (mode === 'section') {
      setFilterEntityId(dataset.sections[0]?.id ?? '');
    } else if (mode === 'instructor') {
      setFilterEntityId(dataset.instructors[0]?.id ?? '');
    } else if (mode === 'room') {
      setFilterEntityId(dataset.classrooms[0]?.id ?? '');
    }
  };

  const getActiveExportContext = () => {
    if (filterMode === 'section' && filterEntityId) {
      const sec = dataset.sections.find((s) => s.id === filterEntityId);
      return {
        label: sec ? `Section ${sec.name}` : 'Filtered Section',
        entries: dataset.entries.filter((e) => e.sectionId === filterEntityId),
      };
    }
    if (filterMode === 'instructor' && filterEntityId) {
      const inst = dataset.instructors.find((i) => i.id === filterEntityId);
      return {
        label: inst ? inst.name : 'Filtered Instructor',
        entries: dataset.entries.filter((e) => e.instructorId === filterEntityId),
      };
    }
    if (filterMode === 'room' && filterEntityId) {
      const room = dataset.classrooms.find((r) => r.id === filterEntityId);
      return {
        label: room ? `Room ${room.roomNumber}` : 'Filtered Room',
        entries: dataset.entries.filter((e) => e.classroomId === filterEntityId),
      };
    }
    return { label: 'All Sections', entries: dataset.entries };
  };

  // FR-05: Generate Timetable
  const handleGenerateTimetable = () => {
    const result = generateTimetable(dataset, { preferMornings: true, spreadDays: true });
    setDataset((prev) => ({
      ...prev,
      entries: result.entries,
      approvedAt: result.validation.valid ? new Date().toISOString() : null,
    }));
    setActiveTab('timetable');
    if (result.unscheduled.length === 0 && result.validation.valid) {
      setNoticeBanner({
        type: 'success',
        text: `Generated a valid timetable with all ${result.entries.length} weekly sessions and 0 conflicts.`,
      });
    } else {
      const summary = result.unscheduled
        .map((u) => `${u.courseCode} #${u.sessionNumber} (${u.reason})`)
        .join(' ');
      setNoticeBanner({
        type: 'warning',
        text: `Scheduled ${result.entries.length} session(s); ${result.unscheduled.length} could not be placed: ${summary}`,
      });
    }
  };

  // FR-07: Edit / Add Entry
  const handleAddAtCell = (day: string, slotId: string) => {
    const defaultCourse = dataset.courses[0];
    if (!defaultCourse) {
      setNoticeBanner({ type: 'warning', text: 'Add a course before scheduling classes.' });
      return;
    }
    const existingSessions = dataset.entries.filter((e) => e.courseId === defaultCourse.id).length;
    setEditorState({
      mode: 'add',
      entry: {
        id: `ent-${Date.now()}`,
        courseId: defaultCourse.id,
        sessionNumber: existingSessions + 1,
        instructorId: defaultCourse.instructorId,
        classroomId: dataset.classrooms[0]?.id ?? '',
        sectionId: defaultCourse.sectionId,
        day,
        slotId,
      },
    });
  };

  const handleSaveEntry = (entry: TimetableEntry) => {
    const check = validateProposedEntry(entry, dataset.entries, dataset);
    if (!check.valid) {
      setNoticeBanner({
        type: 'error',
        text: `Edit rejected: ${check.conflicts.map((c) => c.message).join(' ')}`,
      });
      return;
    }
    setDataset((prev) => ({
      ...prev,
      entries: check.allEntries,
      approvedAt: new Date().toISOString(),
    }));
    setEditorState(null);
    setNoticeBanner({
      type: 'success',
      text: editorState?.mode === 'add' ? 'Class added and validated with 0 conflicts.' : 'Timetable edit validated and applied.',
    });
  };

  const handleDeleteEntry = (entryId: string) => {
    setDataset((prev) => ({
      ...prev,
      entries: prev.entries.filter((e) => e.id !== entryId),
    }));
    setEditorState(null);
    setNoticeBanner({ type: 'success', text: 'Class removed from timetable.' });
  };

  const handleDropEntry = (entryId: string, targetDay: string, targetSlotId: string) => {
    const existing = dataset.entries.find((e) => e.id === entryId);
    if (!existing) return;
    if (existing.day === targetDay && existing.slotId === targetSlotId) return;

    const proposed: TimetableEntry = {
      ...existing,
      day: targetDay,
      slotId: targetSlotId,
    };
    const check = validateProposedEntry(proposed, dataset.entries, dataset);
    if (!check.valid) {
      const slot = dataset.timeSlots.find((s) => s.id === targetSlotId);
      setNoticeBanner({
        type: 'error',
        text: `Move to ${targetDay} ${slot?.label ?? ''} rejected — ${check.conflicts[0]?.label}: ${check.conflicts[0]?.message}`,
      });
      return;
    }
    setDataset((prev) => ({
      ...prev,
      entries: check.allEntries,
    }));
    setNoticeBanner({
      type: 'success',
      text: `Moved class to ${targetDay} (${dataset.timeSlots.find((s) => s.id === targetSlotId)?.label ?? targetSlotId}).`,
    });
  };

  // Snapshots (FR-09)
  const handleSaveSnapshot = () => {
    if (!validation.valid) return;
    const snap: ScheduleSnapshot = {
      id: `snap-${Date.now()}`,
      name: `Approved Schedule ${snapshots.length + 1}`,
      createdAt: new Date().toISOString(),
      entryCount: dataset.entries.length,
      valid: true,
      entries: dataset.entries.map((e) => ({ ...e })),
    };
    setSnapshots((prev) => [snap, ...prev]);
    setNoticeBanner({ type: 'success', text: `Saved "${snap.name}" locally.` });
  };

  const handleLoadSnapshot = (snap: ScheduleSnapshot) => {
    setDataset((prev) => ({
      ...prev,
      entries: snap.entries.map((e) => ({ ...e })),
      approvedAt: snap.createdAt,
    }));
    setNoticeBanner({ type: 'success', text: `Restored "${snap.name}".` });
  };

  const handleDeleteSnapshot = (snapId: string) => {
    setSnapshots((prev) => prev.filter((s) => s.id !== snapId));
  };

  const handleLoadConflictDemo = () => {
    const conflicted = createConflictDemoEntries(dataset);
    setDataset((prev) => ({ ...prev, entries: conflicted, approvedAt: null }));
    setNoticeBanner({
      type: 'warning',
      text: 'Loaded intentional conflict scenario to demonstrate validation: double-booking, capacity overflow, unavailable instructor, and lab room mismatch.',
    });
  };

  const handleClearSchedule = () => {
    setDataset((prev) => ({ ...prev, entries: [], approvedAt: null }));
    setNoticeBanner({ type: 'success', text: 'Timetable grid cleared. Click Generate Timetable to rebuild.' });
  };

  // JSON Import
  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as TimetableDataset;
        if (
          !Array.isArray(parsed.days) ||
          !Array.isArray(parsed.timeSlots) ||
          !Array.isArray(parsed.courses) ||
          !Array.isArray(parsed.instructors) ||
          !Array.isArray(parsed.classrooms) ||
          !Array.isArray(parsed.sections) ||
          !Array.isArray(parsed.entries)
        ) {
          throw new Error('Missing required dataset arrays.');
        }
        setDataset(parsed);
        setActiveTab('timetable');
        setNoticeBanner({ type: 'success', text: `Imported dataset from ${file.name}.` });
      } catch (err) {
        setNoticeBanner({
          type: 'error',
          text: `Failed to import JSON: ${err instanceof Error ? err.message : 'Invalid format.'}`,
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // FR-01: Courses CRUD
  const handleSaveCourse = (course: Course, isNew: boolean) => {
    setDataset((prev) => ({
      ...prev,
      courses: isNew
        ? [...prev.courses, course]
        : prev.courses.map((c) => (c.id === course.id ? course : c)),
      entries: isNew
        ? prev.entries
        : prev.entries.map((e) =>
            e.courseId === course.id
              ? { ...e, instructorId: course.instructorId, sectionId: course.sectionId }
              : e
          ),
    }));
  };

  const handleDeleteCourse = (courseId: string) => {
    setDataset((prev) => ({
      ...prev,
      courses: prev.courses.filter((c) => c.id !== courseId),
      entries: prev.entries.filter((e) => e.courseId !== courseId),
    }));
  };

  // FR-02: Instructors CRUD
  const handleSaveInstructor = (instructor: Instructor, isNew: boolean) => {
    setDataset((prev) => ({
      ...prev,
      instructors: isNew
        ? [...prev.instructors, instructor]
        : prev.instructors.map((i) => (i.id === instructor.id ? instructor : i)),
    }));
  };

  const handleDeleteInstructor = (instructorId: string) => {
    setDataset((prev) => ({
      ...prev,
      instructors: prev.instructors.filter((i) => i.id !== instructorId),
      entries: prev.entries.filter((e) => e.instructorId !== instructorId),
    }));
  };

  // FR-03: Classrooms & Sections CRUD
  const handleSaveClassroom = (room: Classroom, isNew: boolean) => {
    setDataset((prev) => ({
      ...prev,
      classrooms: isNew
        ? [...prev.classrooms, room]
        : prev.classrooms.map((r) => (r.id === room.id ? room : r)),
    }));
  };

  const handleDeleteClassroom = (roomId: string) => {
    setDataset((prev) => ({
      ...prev,
      classrooms: prev.classrooms.filter((r) => r.id !== roomId),
      entries: prev.entries.filter((e) => e.classroomId !== roomId),
    }));
  };

  const handleSaveSection = (section: StudentSection, isNew: boolean) => {
    setDataset((prev) => ({
      ...prev,
      sections: isNew
        ? [...prev.sections, section]
        : prev.sections.map((s) => (s.id === section.id ? section : s)),
    }));
  };

  const handleDeleteSection = (sectionId: string) => {
    setDataset((prev) => ({
      ...prev,
      sections: prev.sections.filter((s) => s.id !== sectionId),
      entries: prev.entries.filter((e) => e.sectionId !== sectionId),
    }));
  };

  // FR-04: Days & Time Slots
  const handleToggleDay = (day: string) => {
    setDataset((prev) => {
      const exists = prev.days.includes(day);
      if (exists && prev.days.length <= 1) return prev;
      const nextDays = exists
        ? prev.days.filter((d) => d !== day)
        : [...prev.days, day].sort((a, b) => WEEK_ORDER.indexOf(a) - WEEK_ORDER.indexOf(b));
      const newKeys = exists ? [] : prev.timeSlots.map((s) => `${day}::${s.id}`);
      return {
        ...prev,
        days: nextDays,
        instructors: exists
          ? prev.instructors
          : prev.instructors.map((inst) => ({
              ...inst,
              availability: Array.from(new Set([...inst.availability, ...newKeys])),
            })),
        entries: exists ? prev.entries.filter((e) => e.day !== day) : prev.entries,
      };
    });
  };

  const handleAddSlot = (slot: TimeSlot) => {
    setDataset((prev) => ({
      ...prev,
      timeSlots: [...prev.timeSlots, slot],
      instructors: prev.instructors.map((inst) => ({
        ...inst,
        availability: [
          ...inst.availability,
          ...buildAllAvailability(prev.days, [slot.id]),
        ],
      })),
    }));
  };

  const handleDeleteSlot = (slotId: string) => {
    setDataset((prev) => {
      if (prev.timeSlots.length <= 1) return prev;
      return {
        ...prev,
        timeSlots: prev.timeSlots.filter((s) => s.id !== slotId),
        entries: prev.entries.filter((e) => e.slotId !== slotId),
        instructors: prev.instructors.map((inst) => ({
          ...inst,
          availability: inst.availability.filter((k) => !k.endsWith(`::${slotId}`)),
        })),
      };
    });
  };

  const handleApplyAIEntries = (entries: TimetableEntry[], message: string) => {
    setDataset((prev) => ({
      ...prev,
      entries,
      approvedAt: new Date().toISOString(),
    }));
    setNoticeBanner({ type: 'success', text: message });
    setActiveTab('timetable');
  };

  const handleResetToOriginal = () => {
    const fresh = createInitialDataset();
    setDataset(fresh);
    setFilterMode('all');
    setFilterEntityId('');
    setActiveTab('timetable');
    setNoticeBanner({
      type: 'success',
      text: 'Restored your original Fall 2026 BS SE-A timetable (20 weekly hours, 0 conflicts).',
    });
  };

  const currentTabLabel = NAV_ITEMS.find((n) => n.id === activeTab)?.label ?? 'Timetable';

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#0B2239] text-slate-200 border-r border-[#163454]">
      <div className="h-[64px] px-5 flex items-center justify-between border-b border-white/10 shrink-0">
        <span className="text-[17px] font-bold tracking-tight text-white font-display whitespace-nowrap">
          Timetable Studio
        </span>
        <button
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1 text-slate-400 hover:text-white cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full px-3.5 py-2.5 rounded-lg text-[13px] font-medium flex items-center justify-between gap-2 transition-all duration-150 whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-white text-[#0B2239] shadow-sm'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </span>
              {item.id === 'timetable' && !validation.valid && (
                <span
                  className={`text-[11px] font-mono tabular-nums font-semibold ${
                    active ? 'text-[#B91C1C]' : 'text-amber-300'
                  }`}
                >
                  {validation.conflicts.length}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="px-5 py-4 border-t border-white/10 text-xs text-slate-300/80 space-y-1">
        <div className="font-semibold text-white">{dataset.university}</div>
        <div>{dataset.sections[0]?.name ?? 'BS SE-A'} · {dataset.term}</div>
        <div className="text-[11px] text-slate-400 tabular-nums pt-0.5">
          {dataset.courses.length} courses · {dataset.entries.length} hrs/week
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F5F7FA] text-[#0F172A]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[244px] shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[244px] h-full shadow-2xl">{SidebarContent}</div>
          <div className="flex-1 bg-slate-900/40 backdrop-blur-[2px]" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Context Breadcrumb on Left, Max 2 Actions on Right */}
        <header className="sticky top-0 z-30 h-[64px] bg-white/95 backdrop-blur-sm border-b border-slate-200/90 px-4 sm:px-7 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded-md cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 whitespace-nowrap">{dataset.term}</span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <h1 className="font-semibold text-[#0B2239] font-display text-[17px] truncate">
                {currentTabLabel}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Hidden JSON importer */}
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportJSON}
              className="hidden"
            />

            {/* Export / Import dropdown */}
            <div className="relative" ref={exportMenuRef}>
              <button
                onClick={() => setExportMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>
              {exportMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-56 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-40">
                  <button
                    onClick={() => {
                      const ctx = getActiveExportContext();
                      exportTimetableCSV(dataset, ctx.entries, ctx.label);
                      setExportMenuOpen(false);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-slate-500" />
                    Export CSV ({filterMode === 'all' ? 'All' : 'Filtered'})
                  </button>
                  <button
                    onClick={() => {
                      const ctx = getActiveExportContext();
                      exportTimetablePDF(dataset, ctx.entries, ctx.label);
                      setExportMenuOpen(false);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-slate-500" />
                    Export PDF ({filterMode === 'all' ? 'All' : 'Filtered'})
                  </button>
                  <button
                    onClick={() => {
                      exportDatasetJSON(dataset, 'sample_data.json');
                      setExportMenuOpen(false);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                  >
                    <FileJson className="w-3.5 h-3.5 text-slate-500" />
                    Save Dataset JSON
                  </button>
                  <div className="my-1 border-t border-slate-100" />
                  <button
                    onClick={() => {
                      setExportMenuOpen(false);
                      fileInputRef.current?.click();
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-slate-500" />
                    Import Dataset JSON
                  </button>
                  <button
                    onClick={() => {
                      setExportMenuOpen(false);
                      handleResetToOriginal();
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                    Reset to My Original Schedule
                  </button>
                </div>
              )}
            </div>

            {/* Primary CTA */}
            <button
              onClick={handleGenerateTimetable}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0B2239] rounded-lg hover:bg-[#133152] shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Generate Timetable
            </button>
          </div>
        </header>

        {/* Workspace Content */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {activeTab === 'timetable' && (
            <TimetableGridView
              dataset={dataset}
              validation={validation}
              metrics={metrics}
              snapshots={snapshots}
              filterMode={filterMode}
              filterEntityId={filterEntityId}
              onFilterModeChange={handleFilterModeChange}
              onFilterEntityChange={setFilterEntityId}
              onSelectEntry={(entry) => setEditorState({ mode: 'edit', entry })}
              onAddAtCell={handleAddAtCell}
              onDropEntry={handleDropEntry}
              onSaveSnapshot={handleSaveSnapshot}
              onLoadSnapshot={handleLoadSnapshot}
              onDeleteSnapshot={handleDeleteSnapshot}
              onLoadConflictDemo={handleLoadConflictDemo}
              onClearSchedule={handleClearSchedule}
              onResetOriginal={handleResetToOriginal}
              onOpenAI={() => setActiveTab('ai')}
              noticeBanner={noticeBanner}
              onDismissNotice={() => setNoticeBanner(null)}
            />
          )}

          {activeTab === 'courses' && (
            <CoursesView
              dataset={dataset}
              onSaveCourse={handleSaveCourse}
              onDeleteCourse={handleDeleteCourse}
            />
          )}

          {activeTab === 'instructors' && (
            <InstructorsView
              dataset={dataset}
              onSaveInstructor={handleSaveInstructor}
              onDeleteInstructor={handleDeleteInstructor}
            />
          )}

          {activeTab === 'rooms' && (
            <ClassroomsAndSectionsView
              dataset={dataset}
              onSaveClassroom={handleSaveClassroom}
              onDeleteClassroom={handleDeleteClassroom}
              onSaveSection={handleSaveSection}
              onDeleteSection={handleDeleteSection}
            />
          )}

          {activeTab === 'slots' && (
            <TimeSlotsView
              dataset={dataset}
              onToggleDay={handleToggleDay}
              onAddSlot={handleAddSlot}
              onDeleteSlot={handleDeleteSlot}
            />
          )}

          {activeTab === 'ai' && (
            <AIAssistantView
              dataset={dataset}
              onApplyEntries={handleApplyAIEntries}
            />
          )}

          {activeTab === 'tests' && <TestsAndDocsView dataset={dataset} />}
        </main>
      </div>

      {/* Edit / Add Class Drawer (FR-07) */}
      {editorState && (
        <EntryEditorDrawer
          mode={editorState.mode}
          initialEntry={editorState.entry}
          dataset={dataset}
          onSave={handleSaveEntry}
          onDelete={editorState.mode === 'edit' ? handleDeleteEntry : undefined}
          onClose={() => setEditorState(null)}
        />
      )}
    </div>
  );
}
