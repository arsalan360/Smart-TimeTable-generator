import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookmarkCheck,
  CalendarRange,
  CheckCircle2,
  FlaskConical,
  LayoutGrid,
  MapPin,
  Plus,
  RotateCcw,
  Sheet,
  Table2,
  Trash2,
} from 'lucide-react';
import {
  ScheduleMetrics,
  ScheduleSnapshot,
  TimetableDataset,
  TimetableEntry,
  TimeSlot,
  ValidationResult,
} from '../types/timetable';
import {
  formatRange12,
  formatTime12,
  parseTimeToMinutes,
  sortTimeSlots,
  validateProposedEntry,
} from '../core/validator';
import { getCourseColorTheme } from '../core/courseColors';

type FilterMode = 'all' | 'section' | 'instructor' | 'room';
type ViewLayout = 'grid' | 'official' | 'matrix';

interface TimetableGridViewProps {
  dataset: TimetableDataset;
  validation: ValidationResult;
  metrics: ScheduleMetrics;
  snapshots: ScheduleSnapshot[];
  filterMode: FilterMode;
  filterEntityId: string;
  onFilterModeChange: (mode: FilterMode) => void;
  onFilterEntityChange: (id: string) => void;
  onSelectEntry: (entry: TimetableEntry) => void;
  onAddAtCell: (day: string, slotId: string) => void;
  onDropEntry: (entryId: string, targetDay: string, targetSlotId: string) => void;
  onSaveSnapshot: () => void;
  onLoadSnapshot: (snap: ScheduleSnapshot) => void;
  onDeleteSnapshot: (snapId: string) => void;
  onLoadConflictDemo: () => void;
  onClearSchedule: () => void;
  onResetOriginal: () => void;
  onOpenAI: () => void;
  noticeBanner: { type: 'success' | 'error' | 'warning'; text: string } | null;
  onDismissNotice: () => void;
}

/** Merges consecutive time intervals on the same day into clean 12-hour readable ranges (e.g., 02:30 – 05:25). */
function formatMergedRanges(
  entries: TimetableEntry[],
  slotMap: Map<string, TimeSlot>
): Array<{ range: string; hours: number }> {
  const sorted = [...entries]
    .map((e) => slotMap.get(e.slotId))
    .filter((s): s is TimeSlot => Boolean(s))
    .sort((a, b) => parseTimeToMinutes(a.startTime) - parseTimeToMinutes(b.startTime));

  if (sorted.length === 0) return [];

  const groups: Array<{ start: string; end: string; endMin: number; count: number }> = [];
  for (const s of sorted) {
    const startMin = parseTimeToMinutes(s.startTime);
    const endMin = parseTimeToMinutes(s.endTime);
    const prev = groups[groups.length - 1];
    // Treat 55-min periods separated by a 5-min passing break (<= 10 min gap) as one continuous block
    if (prev && startMin - prev.endMin <= 10) {
      prev.end = s.endTime;
      prev.endMin = Math.max(prev.endMin, endMin);
      prev.count += 1;
    } else {
      groups.push({ start: s.startTime, end: s.endTime, endMin, count: 1 });
    }
  }

  return groups.map((g) => ({
    range: formatRange12(g.start, g.end, ' – '),
    hours: g.count,
  }));
}

/** True when two adjacent slot entries belong to the exact same conflict-free class block. */
function canMergeEntries(
  a: TimetableEntry,
  b: TimetableEntry,
  slotA: TimeSlot | undefined,
  slotB: TimeSlot | undefined,
  conflictIdSet: Set<string>
): boolean {
  if (conflictIdSet.has(a.id) || conflictIdSet.has(b.id)) return false;
  if (
    a.courseId !== b.courseId ||
    a.classroomId !== b.classroomId ||
    a.instructorId !== b.instructorId ||
    a.sectionId !== b.sectionId
  ) {
    return false;
  }
  if (!slotA || !slotB) return false;
  const gap = parseTimeToMinutes(slotB.startTime) - parseTimeToMinutes(slotA.endTime);
  return gap >= 0 && gap <= 10;
}

export const TimetableGridView: React.FC<TimetableGridViewProps> = ({
  dataset,
  validation,
  metrics,
  snapshots,
  filterMode,
  filterEntityId,
  onFilterModeChange,
  onFilterEntityChange,
  onSelectEntry,
  onAddAtCell,
  onDropEntry,
  onSaveSnapshot,
  onLoadSnapshot,
  onDeleteSnapshot,
  onLoadConflictDemo,
  onClearSchedule,
  onResetOriginal,
  onOpenAI,
  noticeBanner,
  onDismissNotice,
}) => {
  const [viewLayout, setViewLayout] = useState<ViewLayout>('official');
  const [activeDaysOnly, setActiveDaysOnly] = useState<boolean>(true);
  const [highlightedCourseId, setHighlightedCourseId] = useState<string | null>(null);
  const [draggingEntryId, setDraggingEntryId] = useState<string | null>(null);
  const [hoverCell, setHoverCell] = useState<{ day: string; slotId: string } | null>(null);

  const courseMap = useMemo(() => new Map(dataset.courses.map((c) => [c.id, c])), [dataset.courses]);
  const instructorMap = useMemo(() => new Map(dataset.instructors.map((i) => [i.id, i])), [dataset.instructors]);
  const roomMap = useMemo(() => new Map(dataset.classrooms.map((r) => [r.id, r])), [dataset.classrooms]);
  const sectionMap = useMemo(() => new Map(dataset.sections.map((s) => [s.id, s])), [dataset.sections]);
  const slotMap = useMemo(() => new Map(dataset.timeSlots.map((s) => [s.id, s])), [dataset.timeSlots]);
  const sortedSlots = useMemo(() => sortTimeSlots(dataset.timeSlots), [dataset.timeSlots]);
  const conflictIdSet = useMemo(() => new Set(validation.conflictEntryIds), [validation.conflictEntryIds]);

  const filteredEntries = useMemo(() => {
    if (filterMode === 'all' || !filterEntityId) return dataset.entries;
    if (filterMode === 'section') return dataset.entries.filter((e) => e.sectionId === filterEntityId);
    if (filterMode === 'instructor') return dataset.entries.filter((e) => e.instructorId === filterEntityId);
    if (filterMode === 'room') return dataset.entries.filter((e) => e.classroomId === filterEntityId);
    return dataset.entries;
  }, [dataset.entries, filterMode, filterEntityId]);

  const activeDayNames = useMemo(() => {
    const used = new Set(filteredEntries.map((e) => e.day));
    const list = dataset.days.filter((d) => used.has(d));
    return list.length > 0 ? list : dataset.days;
  }, [dataset.days, filteredEntries]);

  const visibleDays = activeDaysOnly ? activeDayNames : dataset.days;

  const visibleSlots = useMemo(() => {
    if (!activeDaysOnly || filteredEntries.length === 0) return sortedSlots;
    const usedSlotIds = new Set(filteredEntries.map((e) => e.slotId));
    const firstIdx = sortedSlots.findIndex((s) => usedSlotIds.has(s.id));
    let lastIdx = -1;
    for (let i = sortedSlots.length - 1; i >= 0; i--) {
      if (usedSlotIds.has(sortedSlots[i].id)) {
        lastIdx = i;
        break;
      }
    }
    if (firstIdx < 0 || lastIdx < 0) return sortedSlots;
    return sortedSlots.slice(firstIdx, lastIdx + 1);
  }, [sortedSlots, activeDaysOnly, filteredEntries]);

  const dayTotals = useMemo(() => {
    const counts = new Map<string, number>();
    for (const d of dataset.days) counts.set(d, 0);
    for (const e of filteredEntries) {
      counts.set(e.day, (counts.get(e.day) ?? 0) + 1);
    }
    return counts;
  }, [dataset.days, filteredEntries]);

  const getCellEntries = (day: string, slotId: string) =>
    filteredEntries.filter((e) => e.day === day && e.slotId === slotId);

  /**
   * Precomputes merged span descriptors for consecutive single-entry identical classes along `visibleSlots`
   * so both Weekly Grid (rowSpan) and Official Sheet (colSpan) render clean continuous blocks like 02:30 – 05:25.
   */
  const daySpanMaps = useMemo(() => {
    const result = new Map<string, Map<number, { span: number; endSlot: TimeSlot; skip: boolean }>>();

    for (const day of visibleDays) {
      const map = new Map<number, { span: number; endSlot: TimeSlot; skip: boolean }>();
      let i = 0;
      while (i < visibleSlots.length) {
        const currentList = filteredEntries.filter((e) => e.day === day && e.slotId === visibleSlots[i].id);
        if (currentList.length === 1) {
          let span = 1;
          let lastIdx = i;
          while (i + span < visibleSlots.length) {
            const nextList = filteredEntries.filter(
              (e) => e.day === day && e.slotId === visibleSlots[i + span].id
            );
            if (
              nextList.length === 1 &&
              canMergeEntries(
                currentList[0],
                nextList[0],
                visibleSlots[lastIdx],
                visibleSlots[i + span],
                conflictIdSet
              )
            ) {
              map.set(i + span, { span: 0, endSlot: visibleSlots[i + span], skip: true });
              lastIdx = i + span;
              span += 1;
            } else {
              break;
            }
          }
          map.set(i, { span, endSlot: visibleSlots[lastIdx], skip: false });
          i += span;
        } else {
          map.set(i, { span: 1, endSlot: visibleSlots[i], skip: false });
          i += 1;
        }
      }
      result.set(day, map);
    }

    return result;
  }, [visibleDays, visibleSlots, filteredEntries, conflictIdSet]);

  const matrixRows = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        courseId: string;
        classroomId: string;
        entriesByDay: Map<string, TimetableEntry[]>;
      }
    >();

    for (const e of filteredEntries) {
      const key = `${e.courseId}::${e.classroomId}`;
      let row = map.get(key);
      if (!row) {
        row = { key, courseId: e.courseId, classroomId: e.classroomId, entriesByDay: new Map() };
        map.set(key, row);
      }
      const list = row.entriesByDay.get(e.day) ?? [];
      list.push(e);
      row.entriesByDay.set(e.day, list);
    }

    return Array.from(map.values()).sort((a, b) => {
      const ca = courseMap.get(a.courseId)?.code ?? a.courseId;
      const cb = courseMap.get(b.courseId)?.code ?? b.courseId;
      if (ca !== cb) return ca.localeCompare(cb);
      const ra = roomMap.get(a.classroomId)?.roomNumber ?? a.classroomId;
      const rb = roomMap.get(b.classroomId)?.roomNumber ?? b.classroomId;
      return ra.localeCompare(rb);
    });
  }, [filteredEntries, courseMap, roomMap]);

  const getDragPreviewStatus = (day: string, slotId: string): 'valid' | 'invalid' | null => {
    if (!draggingEntryId || !hoverCell || hoverCell.day !== day || hoverCell.slotId !== slotId) {
      return null;
    }
    const dragged = dataset.entries.find((e) => e.id === draggingEntryId);
    if (!dragged) return null;
    if (dragged.day === day && dragged.slotId === slotId) return null;
    const check = validateProposedEntry({ ...dragged, day, slotId }, dataset.entries, dataset);
    return check.valid ? 'valid' : 'invalid';
  };

  const filterOptions = useMemo(() => {
    if (filterMode === 'section') return dataset.sections.map((s) => ({ id: s.id, label: `${s.name} (${s.size})` }));
    if (filterMode === 'instructor') return dataset.instructors.map((i) => ({ id: i.id, label: i.name }));
    if (filterMode === 'room') return dataset.classrooms.map((r) => ({ id: r.id, label: `${r.roomNumber} (${r.type}, ${r.capacity})` }));
    return [];
  }, [filterMode, dataset]);

  return (
    <div className="space-y-6">
      {/* Feedback banner */}
      {noticeBanner && (
        <div
          role="status"
          className={`flex items-start justify-between gap-4 px-4 py-3 rounded-xl border text-sm shadow-xs ${
            noticeBanner.type === 'success'
              ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]'
              : noticeBanner.type === 'warning'
                ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]'
                : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {noticeBanner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            )}
            <span>{noticeBanner.text}</span>
          </div>
          <button
            onClick={onDismissNotice}
            className="text-xs font-medium underline underline-offset-2 shrink-0 hover:opacity-80 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Refined Collegiate Overview Banner */}
      <section className="rounded-2xl bg-gradient-to-br from-[#0B2239] via-[#102E4D] to-[#1A426A] text-white px-6 py-6 sm:px-8 sm:py-7 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2">
            <div className="text-xs font-medium text-sky-200/90 tracking-wide">
              {dataset.university} · {dataset.term} · Semester VI — BS SE (4YR) A
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-white text-balance">
              Time Table: {dataset.term}
            </h2>
            <p className="text-sm text-slate-200/85 max-w-2xl">
              Exact timings from your official schedule ({activeDayNames.join(', ')}) — periods run{' '}
              <span className="font-mono text-white">08:30 – 05:25</span> including the{' '}
              <span className="font-mono text-white">02:30 – 05:25</span> SCD practical lab in CS LAB.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-6 sm:gap-8 shrink-0 border-t border-white/15 pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
            <div>
              <div className="text-[11px] font-medium text-sky-200/80">Weekly Hours</div>
              <div className="mt-1 text-2xl font-bold font-display tabular-nums leading-none">
                {metrics.totalSessions}
                <span className="text-xs font-normal text-slate-300 ml-1">/ {metrics.requiredSessions}</span>
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-sky-200/80">Active Days</div>
              <div className="mt-1 text-2xl font-bold font-display tabular-nums leading-none">
                {metrics.activeDays}
                <span className="text-xs font-normal text-slate-300 ml-1">days</span>
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-sky-200/80">Status</div>
              <div className="mt-1 flex items-center gap-1.5">
                {validation.valid ? (
                  <>
                    <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
                    <span className="text-lg font-bold font-display text-emerald-200 leading-none">Valid</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0" />
                    <span className="text-lg font-bold font-display text-amber-200 tabular-nums leading-none">
                      {validation.conflicts.length}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Course Color Legend & Quick Highlighter */}
      {dataset.courses.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setHighlightedCourseId(null)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
              highlightedCourseId === null
                ? 'bg-[#0B2239] text-white border-[#0B2239] shadow-xs'
                : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
            }`}
          >
            All Courses ({dataset.courses.length})
          </button>
          {dataset.courses.map((course) => {
            const theme = getCourseColorTheme(course);
            const active = highlightedCourseId === course.id;
            return (
              <button
                key={course.id}
                type="button"
                onClick={() => setHighlightedCourseId(active ? null : course.id)}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                  active
                    ? `${theme.cardBg} ${theme.textStrong} ${theme.cardBorder} ring-2 ring-offset-1 ring-slate-300`
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span className={`w-2 h-2 rounded-full shrink-0 ${theme.dot}`} />
                <span className="font-mono font-semibold">{course.code}</span>
                <span className="hidden sm:inline text-slate-500 font-normal truncate max-w-[140px]">
                  {course.title}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Interactive Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Layout Switcher: Official Sheet | Weekly Grid | Course Matrix */}
          <div className="inline-flex items-center p-1 bg-white border border-slate-200 rounded-xl shadow-xs">
            <button
              onClick={() => setViewLayout('official')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewLayout === 'official'
                  ? 'bg-[#0B2239] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sheet className="w-3.5 h-3.5" />
              Official Sheet
            </button>
            <button
              onClick={() => setViewLayout('grid')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewLayout === 'grid'
                  ? 'bg-[#0B2239] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Weekly Grid
            </button>
            <button
              onClick={() => setViewLayout('matrix')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewLayout === 'matrix'
                  ? 'bg-[#0B2239] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              Course Summary
            </button>
          </div>

          {/* Active Days vs Full Week */}
          <div className="inline-flex items-center p-1 bg-white border border-slate-200 rounded-xl shadow-xs">
            <button
              onClick={() => setActiveDaysOnly(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeDaysOnly
                  ? 'bg-slate-100 text-[#0B2239] font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarRange className="w-3.5 h-3.5" />
              Active ({activeDayNames.length})
            </button>
            <button
              onClick={() => setActiveDaysOnly(false)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                !activeDaysOnly
                  ? 'bg-slate-100 text-[#0B2239] font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Full Week ({dataset.days.length})
            </button>
          </div>

          {/* Entity Filter */}
          <div className="flex items-center gap-2">
            <select
              aria-label="Filter scope"
              value={filterMode}
              onChange={(e) => onFilterModeChange(e.target.value as FilterMode)}
              className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0B2239]/20 shadow-xs"
            >
              <option value="all">All Entries</option>
              <option value="section">By Section</option>
              <option value="instructor">By Instructor</option>
              <option value="room">By Room</option>
            </select>
            {filterMode !== 'all' && filterOptions.length > 0 && (
              <select
                aria-label={`Filter by ${filterMode}`}
                value={filterEntityId}
                onChange={(e) => onFilterEntityChange(e.target.value)}
                className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0B2239]/20 shadow-xs"
              >
                {filterOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onResetOriginal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border border-sky-200 bg-sky-50 text-[#0B2239] hover:bg-sky-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Official Timing
          </button>
          <button
            onClick={onSaveSnapshot}
            disabled={!validation.valid || dataset.entries.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
          >
            <BookmarkCheck className="w-3.5 h-3.5" />
            Save Approved
          </button>
          <button
            onClick={onLoadConflictDemo}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            Conflict Demo
          </button>
          <button
            onClick={onClearSchedule}
            disabled={dataset.entries.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-red-700 hover:border-red-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
          >
            Clear
          </button>
        </div>
      </div>

      {/* VIEW 1: OFFICIAL SHEET LAYOUT (Days as Rows, Periods as Columns with colSpan merging) */}
      {viewLayout === 'official' && (
        <div className="surface-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto timetable-scroll">
            <table className="w-full border-collapse min-w-[1140px] table-fixed">
              <thead>
                <tr className="bg-[#0B2239] text-white">
                  <th className="w-[112px] px-3 py-3.5 text-center text-xs font-semibold border-r border-white/15">
                    <div>Period / Time</div>
                    <div className="text-[11px] font-normal text-sky-200 mt-0.5">Days</div>
                  </th>
                  {visibleSlots.map((slot) => (
                    <th
                      key={slot.id}
                      className="px-2 py-3.5 text-center text-[11px] font-mono font-semibold border-r border-white/15 last:border-r-0 tabular-nums leading-tight"
                    >
                      <div>{formatTime12(slot.startTime)} –</div>
                      <div>{formatTime12(slot.endTime)}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visibleDays.map((day) => {
                  const spanMap = daySpanMaps.get(day);
                  const hrs = dayTotals.get(day) ?? 0;

                  return (
                    <tr key={day} className="border-b border-slate-200 last:border-b-0">
                      <td className="px-3 py-4 text-center align-middle bg-slate-50 border-r border-slate-200">
                        <div className="text-sm font-bold text-[#0B2239] font-display">{day}</div>
                        <div className="text-[11px] font-mono text-slate-500 mt-0.5 tabular-nums">
                          {hrs > 0 ? `${hrs} hrs` : 'Free'}
                        </div>
                      </td>

                      {visibleSlots.map((slot, sIdx) => {
                        const info = spanMap?.get(sIdx);
                        if (info?.skip) return null;
                        const span = info?.span ?? 1;
                        const endSlot = info?.endSlot ?? slot;
                        const cellEntries = getCellEntries(day, slot.id);
                        const dragPreview = getDragPreviewStatus(day, slot.id);
                        const isDragOver = hoverCell?.day === day && hoverCell?.slotId === slot.id;

                        return (
                          <td
                            key={`${day}-${slot.id}`}
                            colSpan={span}
                            onDragOver={(e) => {
                              e.preventDefault();
                              if (!isDragOver) setHoverCell({ day, slotId: slot.id });
                            }}
                            onDragLeave={() => {
                              if (isDragOver) setHoverCell(null);
                            }}
                            onDrop={(e) => {
                              e.preventDefault();
                              const entryId = e.dataTransfer.getData('text/plain') || draggingEntryId;
                              setHoverCell(null);
                              setDraggingEntryId(null);
                              if (entryId) {
                                onDropEntry(entryId, day, slot.id);
                              }
                            }}
                            className={`p-2 align-top border-r border-slate-200 last:border-r-0 min-h-[160px] h-[176px] transition-colors ${
                              dragPreview === 'valid'
                                ? 'bg-[#F0FDF4]'
                                : dragPreview === 'invalid'
                                  ? 'bg-[#FEF2F2]'
                                  : 'bg-white'
                            }`}
                          >
                            <div className="flex flex-col gap-1.5 h-full">
                              {cellEntries.map((entry) => {
                                const course = courseMap.get(entry.courseId);
                                const room = roomMap.get(entry.classroomId);
                                const inst = instructorMap.get(entry.instructorId);
                                const hasConflict = conflictIdSet.has(entry.id);
                                const isLab = course?.requiresLab ?? false;
                                const theme = getCourseColorTheme(course);
                                const dimmed =
                                  highlightedCourseId !== null && highlightedCourseId !== entry.courseId;
                                const rangeLabel = formatRange12(slot.startTime, endSlot.endTime, ' – ');

                                return (
                                  <button
                                    key={entry.id}
                                    type="button"
                                    draggable
                                    onDragStart={(e) => {
                                      setDraggingEntryId(entry.id);
                                      e.dataTransfer.setData('text/plain', entry.id);
                                      e.dataTransfer.effectAllowed = 'move';
                                    }}
                                    onDragEnd={() => {
                                      setDraggingEntryId(null);
                                      setHoverCell(null);
                                    }}
                                    onClick={() => onSelectEntry(entry)}
                                    className={`text-left w-full flex-1 p-3 rounded-xl border flex flex-col justify-between transition-all duration-150 cursor-pointer hover:shadow-sm ${
                                      dimmed ? 'opacity-25 hover:opacity-80' : 'opacity-100'
                                    } ${
                                      hasConflict
                                        ? 'bg-[#FEF2F2] border-[#FCA5A5] hover:border-[#DC2626]'
                                        : `${theme.cardBg} ${theme.cardBorder} ${theme.cardHover}`
                                    }`}
                                  >
                                    <div>
                                      <div className="flex items-start justify-between gap-1.5">
                                        <span className={`text-[11px] font-mono font-semibold tabular-nums ${hasConflict ? 'text-[#B91C1C]' : theme.textMuted}`}>
                                          {rangeLabel}
                                          {span > 1 ? ` · ${span}h` : ''}
                                        </span>
                                        {hasConflict ? (
                                          <AlertTriangle className="w-3.5 h-3.5 text-[#B91C1C] shrink-0" />
                                        ) : isLab ? (
                                          <FlaskConical className={`w-3.5 h-3.5 shrink-0 ${theme.textMuted}`} />
                                        ) : null}
                                      </div>

                                      <div className={`mt-1 text-[13px] font-semibold leading-snug ${hasConflict ? 'text-[#7F1D1D]' : theme.textStrong}`}>
                                        {course?.title ?? entry.courseId}
                                      </div>
                                      <div className={`text-[11px] font-mono font-medium mt-0.5 ${hasConflict ? 'text-[#991B1B]' : theme.textMuted}`}>
                                        ({course?.code ?? entry.courseId})
                                      </div>
                                    </div>

                                    <div className="mt-3 pt-2 border-t border-black/5 space-y-0.5 text-[11px]">
                                      <div className="font-medium text-slate-700 leading-tight">
                                        {inst?.name ?? entry.instructorId}
                                      </div>
                                      <div className="flex items-center gap-1 font-mono font-semibold text-slate-800">
                                        <MapPin className="w-3 h-3 shrink-0 opacity-65" />
                                        <span>{room?.roomNumber ?? entry.classroomId}</span>
                                      </div>
                                      {course?.sectionCode && span >= 2 && (
                                        <div className="text-[10px] font-mono text-slate-500 truncate pt-0.5">
                                          {course.sectionCode}
                                        </div>
                                      )}
                                      {hasConflict && (
                                        <div className="text-[10px] font-semibold text-[#B91C1C] pt-0.5">
                                          Conflict — click to fix
                                        </div>
                                      )}
                                    </div>
                                  </button>
                                );
                              })}

                              {cellEntries.length === 0 && (
                                <button
                                  type="button"
                                  onClick={() => onAddAtCell(day, slot.id)}
                                  className="group flex-1 flex items-center justify-center rounded-xl text-slate-300 hover:text-[#0B2239] hover:bg-slate-50 border border-dashed border-transparent hover:border-slate-300 transition-colors cursor-pointer"
                                >
                                  <span className="hidden group-hover:inline-flex items-center gap-1 text-[11px] font-medium">
                                    <Plus className="w-3.5 h-3.5" /> Add
                                  </span>
                                </button>
                              )}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-5 py-3 bg-slate-50/70 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>Consecutive periods merge automatically into clean blocks (e.g. 08:30 – 11:25, 02:30 – 05:25). Click any class to edit or drag to move.</span>
            <button
              onClick={onOpenAI}
              className="font-semibold text-[#0B2239] hover:underline underline-offset-2 whitespace-nowrap cursor-pointer"
            >
              Ask AI Assistant to reschedule →
            </button>
          </div>
        </div>
      )}

      {/* VIEW 2: WEEKLY GRID (Periods as Rows, Days as Columns with rowSpan merging) */}
      {viewLayout === 'grid' && (
        <div className="surface-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto timetable-scroll">
            <table className={`w-full border-collapse table-fixed ${activeDaysOnly ? 'min-w-[680px]' : 'min-w-[1040px]'}`}>
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200">
                  <th className="w-[146px] px-4 py-3.5 text-left text-xs font-semibold text-slate-500 border-r border-slate-200">
                    Period / Time
                  </th>
                  {visibleDays.map((day) => {
                    const hrs = dayTotals.get(day) ?? 0;
                    return (
                      <th
                        key={day}
                        className="px-4 py-3.5 text-left border-r border-slate-200 last:border-r-0"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[#0B2239] font-display">
                            {day}
                          </span>
                          <span className="text-[11px] font-mono text-slate-500 tabular-nums font-normal">
                            {hrs > 0 ? `${hrs} hrs` : 'Free'}
                          </span>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {visibleSlots.map((slot, sIdx) => (
                  <tr key={slot.id} className="border-b border-slate-100 last:border-b-0">
                    <td className="px-4 py-3.5 align-middle bg-slate-50/40 border-r border-slate-200">
                      <div className="text-xs font-mono font-semibold text-slate-800 tabular-nums whitespace-nowrap">
                        {formatRange12(slot.startTime, slot.endTime, ' – ')}
                      </div>
                    </td>
                    {visibleDays.map((day) => {
                      const info = daySpanMaps.get(day)?.get(sIdx);
                      if (info?.skip) return null;
                      const span = info?.span ?? 1;
                      const endSlot = info?.endSlot ?? slot;
                      const cellEntries = getCellEntries(day, slot.id);
                      const dragPreview = getDragPreviewStatus(day, slot.id);
                      const isDragOver = hoverCell?.day === day && hoverCell?.slotId === slot.id;

                      return (
                        <td
                          key={`${day}-${slot.id}`}
                          rowSpan={span}
                          onDragOver={(e) => {
                            e.preventDefault();
                            if (!isDragOver) setHoverCell({ day, slotId: slot.id });
                          }}
                          onDragLeave={() => {
                            if (isDragOver) setHoverCell(null);
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            const entryId = e.dataTransfer.getData('text/plain') || draggingEntryId;
                            setHoverCell(null);
                            setDraggingEntryId(null);
                            if (entryId) {
                              onDropEntry(entryId, day, slot.id);
                            }
                          }}
                          className={`p-2 align-top border-r border-slate-100 last:border-r-0 h-[76px] transition-colors ${
                            dragPreview === 'valid'
                              ? 'bg-[#F0FDF4]'
                              : dragPreview === 'invalid'
                                ? 'bg-[#FEF2F2]'
                                : 'bg-white'
                          }`}
                        >
                          <div className="flex flex-col gap-1.5 h-full">
                            {cellEntries.map((entry) => {
                              const course = courseMap.get(entry.courseId);
                              const room = roomMap.get(entry.classroomId);
                              const inst = instructorMap.get(entry.instructorId);
                              const hasConflict = conflictIdSet.has(entry.id);
                              const isLab = course?.requiresLab ?? false;
                              const theme = getCourseColorTheme(course);
                              const dimmed =
                                highlightedCourseId !== null && highlightedCourseId !== entry.courseId;
                              const rangeLabel = formatRange12(slot.startTime, endSlot.endTime, ' – ');

                              return (
                                <button
                                  key={entry.id}
                                  type="button"
                                  draggable
                                  onDragStart={(e) => {
                                    setDraggingEntryId(entry.id);
                                    e.dataTransfer.setData('text/plain', entry.id);
                                    e.dataTransfer.effectAllowed = 'move';
                                  }}
                                  onDragEnd={() => {
                                    setDraggingEntryId(null);
                                    setHoverCell(null);
                                  }}
                                  onClick={() => onSelectEntry(entry)}
                                  className={`text-left w-full flex-1 p-3 rounded-xl border flex flex-col justify-between transition-all duration-150 cursor-pointer hover:shadow-sm ${
                                    dimmed ? 'opacity-25 hover:opacity-80' : 'opacity-100'
                                  } ${
                                    hasConflict
                                      ? 'bg-[#FEF2F2] border-[#FCA5A5] hover:border-[#DC2626]'
                                      : `${theme.cardBg} ${theme.cardBorder} ${theme.cardHover}`
                                  }`}
                                >
                                  <div>
                                    <div className="flex items-start justify-between gap-2">
                                      <span className={`text-[11px] font-mono font-semibold tabular-nums ${hasConflict ? 'text-[#B91C1C]' : theme.textMuted}`}>
                                        {course?.code ?? entry.courseId} · {rangeLabel}
                                        {span > 1 ? ` (${span}h)` : ''}
                                      </span>
                                      {hasConflict ? (
                                        <AlertTriangle className="w-4 h-4 text-[#B91C1C] shrink-0" />
                                      ) : isLab ? (
                                        <FlaskConical className={`w-3.5 h-3.5 shrink-0 ${theme.textMuted}`} />
                                      ) : null}
                                    </div>
                                    <div className={`text-[13px] font-semibold leading-snug mt-0.5 ${hasConflict ? 'text-[#7F1D1D]' : theme.textStrong}`}>
                                      {course?.title ?? entry.courseId}
                                    </div>
                                  </div>

                                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                    <span className="inline-flex items-center gap-1 font-mono font-semibold text-slate-700">
                                      <MapPin className="w-3 h-3 shrink-0 opacity-70" />
                                      {room?.roomNumber ?? entry.classroomId}
                                    </span>
                                    <span className="text-slate-600 truncate">
                                      {inst?.name ?? entry.instructorId}
                                    </span>
                                  </div>
                                  {hasConflict && (
                                    <div className="mt-1 text-[10px] font-semibold text-[#B91C1C]">
                                      Conflict — click to fix
                                    </div>
                                  )}
                                </button>
                              );
                            })}

                            {cellEntries.length === 0 && (
                              <button
                                type="button"
                                onClick={() => onAddAtCell(day, slot.id)}
                                className="group flex-1 flex items-center justify-center rounded-xl text-slate-300 hover:text-[#0B2239] hover:bg-slate-50 border border-dashed border-transparent hover:border-slate-300 transition-colors cursor-pointer"
                              >
                                <span className="group-hover:hidden text-[11px]">—</span>
                                <span className="hidden group-hover:inline-flex items-center gap-1 text-[11px] font-medium">
                                  <Plus className="w-3.5 h-3.5" /> Add class
                                </span>
                              </button>
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-5 py-3 bg-slate-50/70 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>All times shown in exact 12-hour university format (08:30 AM – 05:25 PM).</span>
            <button
              onClick={onOpenAI}
              className="font-semibold text-[#0B2239] hover:underline underline-offset-2 whitespace-nowrap cursor-pointer"
            >
              Ask AI Assistant to reschedule or optimize →
            </button>
          </div>
        </div>
      )}

      {/* VIEW 3: COURSE SUMMARY MATRIX */}
      {viewLayout === 'matrix' && (
        <div className="surface-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto timetable-scroll">
            <table className="w-full border-collapse min-w-[820px]">
              <thead>
                <tr className="bg-[#0B2239] text-white text-xs font-semibold">
                  <th className="px-5 py-3.5 text-left">Course Title & Faculty</th>
                  <th className="px-4 py-3.5 text-left whitespace-nowrap">Code</th>
                  <th className="px-4 py-3.5 text-left">Section Code</th>
                  <th className="px-4 py-3.5 text-left">Room / Lab</th>
                  {visibleDays.map((day) => (
                    <th key={day} className="px-4 py-3.5 text-left whitespace-nowrap">
                      {day}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {matrixRows.length === 0 ? (
                  <tr>
                    <td colSpan={4 + visibleDays.length} className="px-6 py-12 text-center text-slate-500">
                      No scheduled courses match the active filter.
                    </td>
                  </tr>
                ) : (
                  matrixRows.map((row) => {
                    const course = courseMap.get(row.courseId);
                    const room = roomMap.get(row.classroomId);
                    const theme = getCourseColorTheme(course);
                    const dimmed =
                      highlightedCourseId !== null && highlightedCourseId !== row.courseId;

                    return (
                      <tr
                        key={row.key}
                        className={`hover:bg-slate-50/90 transition-opacity ${dimmed ? 'opacity-25' : 'opacity-100'}`}
                      >
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2.5">
                            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${theme.dot}`} />
                            <div>
                              <div className="font-semibold text-slate-900 text-[13px]">
                                {course?.title ?? row.courseId}
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {instructorMap.get(course?.instructorId ?? '')?.name ?? '—'}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4 font-mono font-semibold text-slate-700 whitespace-nowrap">
                          {course?.code ?? row.courseId}
                        </td>
                        <td className="px-4 py-4 font-mono text-[11px] text-slate-500 max-w-[210px]">
                          {course?.sectionCode ?? sectionMap.get(course?.sectionId ?? '')?.name ?? '—'}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap">
                          <div className="font-medium text-slate-800">{room?.roomNumber ?? row.classroomId}</div>
                          <div className="text-[11px] text-slate-400">
                            {room?.type === 'lab' ? 'Laboratory' : 'Lecture Room'}
                          </div>
                        </td>
                        {visibleDays.map((day) => {
                          const dayEntries = row.entriesByDay.get(day) ?? [];
                          const merged = formatMergedRanges(dayEntries, slotMap);
                          return (
                            <td key={day} className="px-4 py-4 align-middle whitespace-nowrap">
                              {merged.length === 0 ? (
                                <span className="text-slate-300">—</span>
                              ) : (
                                <div className="flex flex-col gap-1.5">
                                  {merged.map((block, idx) => (
                                    <button
                                      key={idx}
                                      type="button"
                                      onClick={() => dayEntries[0] && onSelectEntry(dayEntries[0])}
                                      className={`text-left px-2.5 py-1.5 rounded-lg border font-mono text-[11px] font-medium tabular-nums transition-colors cursor-pointer ${theme.cardBg} ${theme.cardBorder} ${theme.textStrong} ${theme.cardHover}`}
                                    >
                                      {block.range}
                                      {block.hours > 1 && (
                                        <span className={`ml-1.5 font-sans font-semibold ${theme.textMuted}`}>
                                          ({block.hours}h)
                                        </span>
                                      )}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <div className="px-5 py-3 bg-slate-50/70 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>Consecutive class periods are merged into exact 12-hour time ranges. Click any range to edit.</span>
            <span className="font-mono tabular-nums text-slate-600">{matrixRows.length} room assignments · {metrics.totalSessions} total hours</span>
          </div>
        </div>
      )}

      {/* Conflict Report Panel (FR-08) */}
      {!validation.valid && (
        <section className="bg-white border border-[#FECACA] rounded-2xl overflow-hidden shadow-xs">
          <div className="px-5 py-3.5 bg-[#FEF2F2] border-b border-[#FECACA] flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-[#B91C1C]">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <h2 className="text-sm font-semibold">
                Scheduling Conflicts Detected ({validation.conflicts.length})
              </h2>
            </div>
            <span className="text-xs text-[#991B1B]">
              Invalid timetables cannot be saved as approved.
            </span>
          </div>
          <div className="divide-y divide-slate-100">
            {validation.conflicts.map((conflict) => {
              const firstEntry = dataset.entries.find((e) => e.id === conflict.entryIds[0]);
              return (
                <div
                  key={conflict.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#B91C1C]">{conflict.label}</span>
                      {conflict.day && (
                        <span className="text-xs text-slate-500 font-mono">· {conflict.day}</span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-700">{conflict.message}</p>
                  </div>
                  {firstEntry && (
                    <button
                      onClick={() => onSelectEntry(firstEntry)}
                      className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Resolve Entry
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Saved Approved Snapshots */}
      {snapshots.length > 0 && (
        <section className="surface-card rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-700">Saved Approved Snapshots</h3>
            <span className="text-xs text-slate-500 tabular-nums">{snapshots.length} saved</span>
          </div>
          <div className="divide-y divide-slate-100">
            {snapshots.map((snap) => (
              <div key={snap.id} className="px-5 py-3.5 flex items-center justify-between gap-4 text-sm">
                <div>
                  <div className="font-medium text-slate-800">{snap.name}</div>
                  <div className="text-xs text-slate-500 tabular-nums">
                    {snap.entryCount} sessions · Validated · Saved {new Date(snap.createdAt).toLocaleString()}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => onLoadSnapshot(snap)}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Restore
                  </button>
                  <button
                    onClick={() => onDeleteSnapshot(snap.id)}
                    aria-label={`Delete snapshot ${snap.name}`}
                    className="p-1.5 text-slate-400 hover:text-[#B91C1C] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
