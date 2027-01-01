import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { Course, TimetableDataset } from '../types/timetable';
import { getCourseColorTheme } from '../core/courseColors';

interface CoursesViewProps {
  dataset: TimetableDataset;
  onSaveCourse: (course: Course, isNew: boolean) => void;
  onDeleteCourse: (courseId: string) => void;
}

export const CoursesView: React.FC<CoursesViewProps> = ({
  dataset,
  onSaveCourse,
  onDeleteCourse,
}) => {
  const [editing, setEditing] = useState<{ course: Course; isNew: boolean } | null>(null);
  const [search, setSearch] = useState('');

  const instructorMap = useMemo(() => new Map(dataset.instructors.map((i) => [i.id, i])), [dataset.instructors]);
  const sectionMap = useMemo(() => new Map(dataset.sections.map((s) => [s.id, s])), [dataset.sections]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return dataset.courses;
    return dataset.courses.filter((c) => {
      const inst = instructorMap.get(c.instructorId)?.name ?? '';
      const sec = sectionMap.get(c.sectionId)?.name ?? '';
      return (
        c.code.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        (c.sectionCode ?? '').toLowerCase().includes(q) ||
        inst.toLowerCase().includes(q) ||
        sec.toLowerCase().includes(q)
      );
    });
  }, [dataset.courses, search, instructorMap, sectionMap]);

  const openNew = () => {
    setEditing({
      isNew: true,
      course: {
        id: `crs-${Date.now()}`,
        code: '',
        title: '',
        creditHours: 3,
        weeklySessions: 2,
        instructorId: dataset.instructors[0]?.id ?? '',
        sectionId: dataset.sections[0]?.id ?? '',
        requiresLab: false,
      },
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editing.course.code.trim() || !editing.course.title.trim()) return;
    onSaveCourse(
      {
        ...editing.course,
        code: editing.course.code.trim(),
        title: editing.course.title.trim(),
      },
      editing.isNew
    );
    setEditing(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 font-display">Courses</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {dataset.courses.length} course offerings ·{' '}
            {dataset.courses.reduce((sum, c) => sum + c.weeklySessions, 0)} required weekly sessions
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter courses..."
            className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B2239]/20 w-48"
          />
          <button
            onClick={openNew}
            disabled={dataset.instructors.length === 0 || dataset.sections.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0B2239] rounded-lg hover:bg-[#133152] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Course
          </button>
        </div>
      </div>

      <div className="surface-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3.5">Code</th>
                <th className="px-4 py-3.5">Course Title</th>
                <th className="px-4 py-3.5">Section</th>
                <th className="px-4 py-3.5">Instructor</th>
                <th className="px-4 py-3.5 text-right">Credits</th>
                <th className="px-4 py-3.5 text-right">Hours/wk</th>
                <th className="px-4 py-3.5">Room Requirement</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-xs text-slate-500">
                    No courses match your filter. Add a course to include it in timetable generation.
                  </td>
                </tr>
              ) : (
                filtered.map((course) => {
                  const inst = instructorMap.get(course.instructorId);
                  const sec = sectionMap.get(course.sectionId);
                  const theme = getCourseColorTheme(course);
                  return (
                    <tr key={course.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3.5 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                        <span className="inline-flex items-center gap-2">
                          <span className={`w-2 h-2 rounded-full ${theme.dot}`} />
                          {course.code}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="text-xs font-semibold text-slate-800">{course.title}</div>
                        {course.sectionCode && (
                          <div className="text-[11px] font-mono text-slate-400 mt-0.5">{course.sectionCode}</div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                        {sec ? `${sec.name} (${sec.size})` : course.sectionId}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                        {inst?.name ?? course.instructorId}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 text-right font-mono tabular-nums">
                        {course.creditHours}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-900 text-right font-mono tabular-nums">
                        {course.weeklySessions}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {course.requiresLab ? (
                          <span className="font-medium text-[#1D4ED8]">Laboratory</span>
                        ) : (
                          'Lecture Room'
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => setEditing({ course: { ...course }, isNew: false })}
                            aria-label={`Edit ${course.code}`}
                            className="p-1.5 text-slate-400 hover:text-[#0F2942] rounded cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onDeleteCourse(course.id)}
                            aria-label={`Delete ${course.code}`}
                            className="p-1.5 text-slate-400 hover:text-[#B91C1C] rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/35">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 font-display">
                {editing.isNew ? 'Add Course' : 'Update Course'}
              </h3>
              <button
                onClick={() => setEditing(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Course Code</label>
                  <input
                    required
                    value={editing.course.code}
                    onChange={(e) =>
                      setEditing({ ...editing, course: { ...editing.course, code: e.target.value } })
                    }
                    placeholder="CSE-301"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Course Title</label>
                  <input
                    required
                    value={editing.course.title}
                    onChange={(e) =>
                      setEditing({ ...editing, course: { ...editing.course, title: e.target.value } })
                    }
                    placeholder="Software Construction & Dev"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Assigned Instructor</label>
                  <select
                    value={editing.course.instructorId}
                    onChange={(e) =>
                      setEditing({ ...editing, course: { ...editing.course, instructorId: e.target.value } })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20"
                  >
                    {dataset.instructors.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Student Section</label>
                  <select
                    value={editing.course.sectionId}
                    onChange={(e) =>
                      setEditing({ ...editing, course: { ...editing.course, sectionId: e.target.value } })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20"
                  >
                    {dataset.sections.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.size} students)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Credit Hours</label>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={editing.course.creditHours}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        course: { ...editing.course, creditHours: Number(e.target.value) || 1 },
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Required Weekly Sessions</label>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={editing.course.weeklySessions}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        course: { ...editing.course, weeklySessions: Number(e.target.value) || 1 },
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={editing.course.requiresLab}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      course: { ...editing.course, requiresLab: e.target.checked },
                    })
                  }
                  className="w-4 h-4 rounded border-slate-300 text-[#0F2942]"
                />
                <span>Requires a laboratory room</span>
              </label>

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
                  {editing.isNew ? 'Add Course' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
