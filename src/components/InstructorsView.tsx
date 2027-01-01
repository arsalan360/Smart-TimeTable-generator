import React, { useMemo, useState } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { Instructor, TimetableDataset } from '../types/timetable';
import { buildAllAvailability } from '../data/sampleData';
import { sortTimeSlots } from '../core/validator';

interface InstructorsViewProps {
  dataset: TimetableDataset;
  onSaveInstructor: (instructor: Instructor, isNew: boolean) => void;
  onDeleteInstructor: (instructorId: string) => void;
}

export const InstructorsView: React.FC<InstructorsViewProps> = ({
  dataset,
  onSaveInstructor,
  onDeleteInstructor,
}) => {
  const [selectedId, setSelectedId] = useState<string>(dataset.instructors[0]?.id ?? '');
  const [editing, setEditing] = useState<{ instructor: Instructor; isNew: boolean } | null>(null);

  const sortedSlots = useMemo(() => sortTimeSlots(dataset.timeSlots), [dataset.timeSlots]);
  const activeInstructor =
    dataset.instructors.find((i) => i.id === selectedId) ?? dataset.instructors[0] ?? null;

  const assignedCourses = useMemo(() => {
    if (!activeInstructor) return [];
    return dataset.courses.filter((c) => c.instructorId === activeInstructor.id);
  }, [dataset.courses, activeInstructor]);

  const toggleSlotAvailability = (instructor: Instructor, day: string, slotId: string) => {
    const key = `${day}::${slotId}`;
    const has = instructor.availability.includes(key);
    const next = has
      ? instructor.availability.filter((k) => k !== key)
      : [...instructor.availability, key];
    onSaveInstructor({ ...instructor, availability: next }, false);
  };

  const setAllAvailability = (instructor: Instructor, enableAll: boolean) => {
    const next = enableAll
      ? buildAllAvailability(
          dataset.days,
          dataset.timeSlots.map((s) => s.id)
        )
      : [];
    onSaveInstructor({ ...instructor, availability: next }, false);
  };

  const openNew = () => {
    setEditing({
      isNew: true,
      instructor: {
        id: `ins-${Math.floor(100 + Math.random() * 900)}`,
        name: '',
        email: '',
        availability: buildAllAvailability(
          dataset.days,
          dataset.timeSlots.map((s) => s.id)
        ),
      },
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.instructor.name.trim() || !editing.instructor.id.trim()) return;
    const saved = {
      ...editing.instructor,
      id: editing.instructor.id.trim(),
      name: editing.instructor.name.trim(),
      email: editing.instructor.email.trim(),
    };
    onSaveInstructor(saved, editing.isNew);
    setSelectedId(saved.id);
    setEditing(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 font-display">Instructors & Availability</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Select an instructor to toggle available days and time slots. Updates re-validate the timetable immediately.
          </p>
        </div>
        <button
          onClick={openNew}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0F2942] rounded-lg hover:bg-[#173A5C] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Instructor
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Instructor List */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-lg overflow-hidden divide-y divide-slate-100">
          {dataset.instructors.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-slate-500">
              No instructors registered yet.
            </div>
          ) : (
            dataset.instructors.map((inst) => {
              const isSelected = activeInstructor?.id === inst.id;
              const courseCount = dataset.courses.filter((c) => c.instructorId === inst.id).length;
              const totalSlots = dataset.days.length * dataset.timeSlots.length;
              return (
                <div
                  key={inst.id}
                  onClick={() => setSelectedId(inst.id)}
                  className={`px-4 py-3.5 flex items-start justify-between gap-3 transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#F0F7FF]' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">{inst.name}</div>
                    <div className="text-xs text-slate-500 font-mono truncate">{inst.id}</div>
                    <div className="mt-1 text-xs text-slate-500 tabular-nums">
                      {courseCount} {courseCount === 1 ? 'course' : 'courses'} · {inst.availability.length}/{totalSlots} slots free
                    </div>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => setEditing({ instructor: { ...inst }, isNew: false })}
                      aria-label={`Edit ${inst.name}`}
                      className="p-1.5 text-slate-400 hover:text-[#0F2942] rounded cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onDeleteInstructor(inst.id)}
                      aria-label={`Delete ${inst.name}`}
                      className="p-1.5 text-slate-400 hover:text-[#B91C1C] rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Availability Matrix */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg overflow-hidden">
          {!activeInstructor ? (
            <div className="px-6 py-12 text-center text-sm text-slate-500">
              Select or add an instructor to configure availability.
            </div>
          ) : (
            <>
              <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{activeInstructor.name}</h3>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {activeInstructor.email || activeInstructor.id}
                    {assignedCourses.length > 0 && (
                      <span>
                        {' '}
                        · Assigned: {assignedCourses.map((c) => c.code).join(', ')}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setAllAvailability(activeInstructor, true)}
                    className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Mark All Available
                  </button>
                  <button
                    onClick={() => setAllAvailability(activeInstructor, false)}
                    className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Clear All
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse min-w-[540px]">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="px-4 py-2.5 text-left border-r border-slate-200 w-[124px]">Time Slot</th>
                      {dataset.days.map((day) => (
                        <th key={day} className="px-3 py-2.5 text-center border-r border-slate-200 last:border-r-0">
                          {day.slice(0, 3)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {sortedSlots.map((slot) => (
                      <tr key={slot.id}>
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-700 bg-slate-50/50 border-r border-slate-200 whitespace-nowrap tabular-nums">
                          {slot.label}
                        </td>
                        {dataset.days.map((day) => {
                          const isAvailable = activeInstructor.availability.includes(`${day}::${slot.id}`);
                          return (
                            <td
                              key={`${day}-${slot.id}`}
                              className="p-1.5 border-r border-slate-200 last:border-r-0 text-center"
                            >
                              <button
                                type="button"
                                onClick={() => toggleSlotAvailability(activeInstructor, day, slot.id)}
                                className={`w-full py-2 px-2 rounded-md text-xs font-medium transition-colors flex items-center justify-center gap-1 cursor-pointer ${
                                  isAvailable
                                    ? 'bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0] hover:bg-[#DCFCE7]'
                                    : 'bg-slate-50 text-slate-400 border border-slate-200 hover:bg-slate-100'
                                }`}
                              >
                                {isAvailable ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" /> Free
                                  </>
                                ) : (
                                  'Blocked'
                                )}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/35">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 font-display">
                {editing.isNew ? 'Register Instructor' : 'Update Instructor'}
              </h3>
              <button
                onClick={() => setEditing(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Instructor ID</label>
                <input
                  required
                  disabled={!editing.isNew}
                  value={editing.instructor.id}
                  onChange={(e) =>
                    setEditing({ ...editing, instructor: { ...editing.instructor, id: e.target.value } })
                  }
                  placeholder="ins-105"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono disabled:bg-slate-50 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  required
                  value={editing.instructor.name}
                  onChange={(e) =>
                    setEditing({ ...editing, instructor: { ...editing.instructor, name: e.target.value } })
                  }
                  placeholder="Dr. Bilal Ahmed"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  value={editing.instructor.email}
                  onChange={(e) =>
                    setEditing({ ...editing, instructor: { ...editing.instructor, email: e.target.value } })
                  }
                  placeholder="b.ahmed@uit.edu"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-[#0F2942] rounded-lg hover:bg-[#173A5C] cursor-pointer"
                >
                  {editing.isNew ? 'Register' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
