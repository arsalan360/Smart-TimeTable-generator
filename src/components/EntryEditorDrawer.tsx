import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Sparkles, Trash2, X } from 'lucide-react';
import { TimetableDataset, TimetableEntry } from '../types/timetable';
import { findValidAlternatives, sortTimeSlots, validateProposedEntry } from '../core/validator';

interface EntryEditorDrawerProps {
  mode: 'add' | 'edit';
  initialEntry: TimetableEntry;
  dataset: TimetableDataset;
  onSave: (entry: TimetableEntry) => void;
  onDelete?: (entryId: string) => void;
  onClose: () => void;
}

export const EntryEditorDrawer: React.FC<EntryEditorDrawerProps> = ({
  mode,
  initialEntry,
  dataset,
  onSave,
  onDelete,
  onClose,
}) => {
  const [draft, setDraft] = useState<TimetableEntry>(initialEntry);
  const sortedSlots = useMemo(() => sortTimeSlots(dataset.timeSlots), [dataset.timeSlots]);

  const roomMap = useMemo(() => new Map(dataset.classrooms.map((r) => [r.id, r])), [dataset.classrooms]);
  const slotMap = useMemo(() => new Map(dataset.timeSlots.map((s) => [s.id, s])), [dataset.timeSlots]);
  const sectionMap = useMemo(() => new Map(dataset.sections.map((s) => [s.id, s])), [dataset.sections]);
  const courseMap = useMemo(() => new Map(dataset.courses.map((c) => [c.id, c])), [dataset.courses]);

  const liveValidation = useMemo(
    () => validateProposedEntry(draft, dataset.entries, dataset),
    [draft, dataset]
  );

  const alternatives = useMemo(() => {
    if (liveValidation.valid) return [];
    return findValidAlternatives(draft, dataset.entries, dataset, 5);
  }, [draft, dataset, liveValidation.valid]);

  const selectedCourse = courseMap.get(draft.courseId);
  const selectedSection = sectionMap.get(draft.sectionId);

  const handleCourseChange = (courseId: string) => {
    const course = courseMap.get(courseId);
    if (!course) return;
    setDraft((prev) => ({
      ...prev,
      courseId,
      instructorId: course.instructorId,
      sectionId: course.sectionId,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!liveValidation.valid) return;
    onSave(draft);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={mode === 'add' ? 'Schedule New Class' : 'Edit Scheduled Class'}
        className="w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col shadow-xl"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 font-display">
              {mode === 'add' ? 'Add Class to Timetable' : 'Edit Timetable Entry'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Changes are validated against all 6 scheduling constraints.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Course</label>
            <select
              value={draft.courseId}
              onChange={(e) => handleCourseChange(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20"
            >
              {dataset.courses.map((c) => {
                const sec = sectionMap.get(c.sectionId);
                return (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.title} ({sec?.name ?? c.sectionId})
                    {c.requiresLab ? ' [Lab]' : ''}
                  </option>
                );
              })}
            </select>
            {selectedCourse && (
              <div className="mt-1.5 text-xs text-slate-500">
                Section {selectedSection?.name ?? draft.sectionId} ({selectedSection?.size ?? 0} students) ·{' '}
                {selectedCourse.requiresLab ? 'Requires laboratory room' : 'Lecture room'} · Session #{draft.sessionNumber}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Day</label>
              <select
                value={draft.day}
                onChange={(e) => setDraft((prev) => ({ ...prev, day: e.target.value }))}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20"
              >
                {dataset.days.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Time Slot</label>
              <select
                value={draft.slotId}
                onChange={(e) => setDraft((prev) => ({ ...prev, slotId: e.target.value }))}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20"
              >
                {sortedSlots.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Classroom</label>
            <select
              value={draft.classroomId}
              onChange={(e) => setDraft((prev) => ({ ...prev, classroomId: e.target.value }))}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20"
            >
              {dataset.classrooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.roomNumber} · {r.type === 'lab' ? 'Laboratory' : 'Lecture'} · Capacity {r.capacity} ({r.building})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Instructor</label>
            <select
              value={draft.instructorId}
              onChange={(e) => setDraft((prev) => ({ ...prev, instructorId: e.target.value }))}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20"
            >
              {dataset.instructors.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} ({i.id})
                </option>
              ))}
            </select>
          </div>

          {/* Live Validation Box */}
          <div
            className={`p-4 rounded-lg border text-sm ${
              liveValidation.valid
                ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]'
                : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
            }`}
          >
            {liveValidation.valid ? (
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                <div>
                  <div className="font-semibold text-xs">No Conflicts Detected</div>
                  <p className="text-xs mt-0.5 opacity-90">
                    Room capacity, room type, instructor availability, and overlap checks all pass.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                  <div className="font-semibold text-xs">
                    Edit Blocked — {liveValidation.conflicts.length}{' '}
                    {liveValidation.conflicts.length === 1 ? 'Conflict' : 'Conflicts'} Found
                  </div>
                </div>
                <ul className="space-y-1.5 pl-6 list-disc text-xs text-[#991B1B]">
                  {liveValidation.conflicts.map((c) => (
                    <li key={c.id}>
                      <span className="font-semibold">{c.label}:</span> {c.message}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Valid Alternatives */}
          {!liveValidation.valid && alternatives.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Sparkles className="w-3.5 h-3.5 text-[#0F2942]" />
                Conflict-Free Alternatives
              </div>
              <div className="space-y-1.5">
                {alternatives.map((alt, idx) => {
                  const room = roomMap.get(alt.classroomId);
                  const slot = slotMap.get(alt.slotId);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          day: alt.day,
                          slotId: alt.slotId,
                          classroomId: alt.classroomId,
                        }))
                      }
                      className="w-full px-3 py-2 text-left text-xs bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg flex items-center justify-between transition-colors cursor-pointer"
                    >
                      <span className="font-medium text-slate-800">
                        {alt.day} · <span className="font-mono">{slot?.label}</span> · {room?.roomNumber}
                      </span>
                      <span className="text-[#0F2942] font-medium">Use slot</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {!liveValidation.valid && alternatives.length === 0 && (
            <p className="text-xs text-slate-500">
              No conflict-free alternative was found with the current instructor and room constraints. Try adjusting availability or room capacities.
            </p>
          )}
        </form>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          {mode === 'edit' && onDelete ? (
            <button
              type="button"
              onClick={() => onDelete(initialEntry.id)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#B91C1C] hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              Remove
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!liveValidation.valid}
              onClick={handleSubmit}
              className="px-4 py-2 text-xs font-medium text-white bg-[#0F2942] rounded-lg hover:bg-[#173A5C] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {mode === 'add' ? 'Schedule Class' : 'Apply Valid Edit'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
