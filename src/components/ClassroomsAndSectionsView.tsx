import React, { useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { Classroom, RoomType, StudentSection, TimetableDataset } from '../types/timetable';

interface ClassroomsAndSectionsViewProps {
  dataset: TimetableDataset;
  onSaveClassroom: (room: Classroom, isNew: boolean) => void;
  onDeleteClassroom: (roomId: string) => void;
  onSaveSection: (section: StudentSection, isNew: boolean) => void;
  onDeleteSection: (sectionId: string) => void;
}

export const ClassroomsAndSectionsView: React.FC<ClassroomsAndSectionsViewProps> = ({
  dataset,
  onSaveClassroom,
  onDeleteClassroom,
  onSaveSection,
  onDeleteSection,
}) => {
  const [editingRoom, setEditingRoom] = useState<{ room: Classroom; isNew: boolean } | null>(null);
  const [editingSection, setEditingSection] = useState<{ section: StudentSection; isNew: boolean } | null>(null);

  const handleRoomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRoom || !editingRoom.room.roomNumber.trim()) return;
    onSaveClassroom(
      { ...editingRoom.room, roomNumber: editingRoom.room.roomNumber.trim() },
      editingRoom.isNew
    );
    setEditingRoom(null);
  };

  const handleSectionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSection || !editingSection.section.name.trim()) return;
    onSaveSection(
      { ...editingSection.section, name: editingSection.section.name.trim() },
      editingSection.isNew
    );
    setEditingSection(null);
  };

  return (
    <div className="space-y-8">
      {/* Classrooms (FR-03) */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 font-display">Classrooms & Laboratories</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {dataset.classrooms.length} rooms ·{' '}
              {dataset.classrooms.filter((r) => r.type === 'lab').length} laboratories · Room capacity and type are enforced strictly.
            </p>
          </div>
          <button
            onClick={() =>
              setEditingRoom({
                isNew: true,
                room: {
                  id: `room-${Date.now()}`,
                  roomNumber: '',
                  capacity: 40,
                  type: 'lecture',
                  building: 'Block A',
                },
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0F2942] rounded-lg hover:bg-[#173A5C] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Room
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3">Room Number</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Building</th>
                  <th className="px-4 py-3 text-right">Capacity</th>
                  <th className="px-4 py-3 text-right">Scheduled Uses</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {dataset.classrooms.map((room) => {
                  const uses = dataset.entries.filter((e) => e.classroomId === room.id).length;
                  return (
                    <tr key={room.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                        {room.roomNumber}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        {room.type === 'lab' ? (
                          <span className="font-medium text-[#1D4ED8]">Laboratory</span>
                        ) : (
                          'Lecture Room'
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{room.building}</td>
                      <td className="px-4 py-3 text-xs font-mono text-slate-900 text-right tabular-nums">
                        {room.capacity} seats
                      </td>
                      <td className="px-4 py-3 text-xs font-mono text-slate-500 text-right tabular-nums">
                        {uses}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => setEditingRoom({ room: { ...room }, isNew: false })}
                            aria-label={`Edit ${room.roomNumber}`}
                            className="p-1.5 text-slate-400 hover:text-[#0F2942] rounded cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onDeleteClassroom(room.id)}
                            aria-label={`Delete ${room.roomNumber}`}
                            className="p-1.5 text-slate-400 hover:text-[#B91C1C] rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Student Sections */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 font-display">Student Sections</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Expected section sizes are validated against classroom capacities.
            </p>
          </div>
          <button
            onClick={() =>
              setEditingSection({
                isNew: true,
                section: {
                  id: `sec-${Date.now()}`,
                  name: '',
                  size: 35,
                  department: 'Computer Science',
                },
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Section
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3">Section Name</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3 text-right">Expected Size</th>
                  <th className="px-4 py-3 text-right">Courses</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {dataset.sections.map((section) => {
                  const courseCount = dataset.courses.filter((c) => c.sectionId === section.id).length;
                  return (
                    <tr key={section.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-xs font-semibold text-slate-900 font-mono">
                        {section.name}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{section.department}</td>
                      <td className="px-4 py-3 text-xs font-mono text-slate-900 text-right tabular-nums">
                        {section.size} students
                      </td>
                      <td className="px-4 py-3 text-xs font-mono text-slate-500 text-right tabular-nums">
                        {courseCount}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => setEditingSection({ section: { ...section }, isNew: false })}
                            aria-label={`Edit ${section.name}`}
                            className="p-1.5 text-slate-400 hover:text-[#0F2942] rounded cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onDeleteSection(section.id)}
                            aria-label={`Delete ${section.name}`}
                            className="p-1.5 text-slate-400 hover:text-[#B91C1C] rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Room Modal */}
      {editingRoom && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/35">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 font-display">
                {editingRoom.isNew ? 'Add Classroom' : 'Update Classroom'}
              </h3>
              <button onClick={() => setEditingRoom(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleRoomSubmit} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Room Number</label>
                  <input
                    required
                    value={editingRoom.room.roomNumber}
                    onChange={(e) =>
                      setEditingRoom({ ...editingRoom, room: { ...editingRoom.room, roomNumber: e.target.value } })
                    }
                    placeholder="R-104"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Capacity</label>
                  <input
                    type="number"
                    min={5}
                    max={500}
                    required
                    value={editingRoom.room.capacity}
                    onChange={(e) =>
                      setEditingRoom({
                        ...editingRoom,
                        room: { ...editingRoom.room, capacity: Number(e.target.value) || 20 },
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Room Type</label>
                  <select
                    value={editingRoom.room.type}
                    onChange={(e) =>
                      setEditingRoom({
                        ...editingRoom,
                        room: { ...editingRoom.room, type: e.target.value as RoomType },
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20"
                  >
                    <option value="lecture">Lecture Room</option>
                    <option value="lab">Laboratory</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Building</label>
                  <input
                    value={editingRoom.room.building}
                    onChange={(e) =>
                      setEditingRoom({ ...editingRoom, room: { ...editingRoom.room, building: e.target.value } })
                    }
                    placeholder="Block A"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingRoom(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-[#0F2942] rounded-lg hover:bg-[#173A5C] cursor-pointer"
                >
                  {editingRoom.isNew ? 'Add Room' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Section Modal */}
      {editingSection && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/35">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 font-display">
                {editingSection.isNew ? 'Add Student Section' : 'Update Student Section'}
              </h3>
              <button onClick={() => setEditingSection(null)} className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSectionSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Section Name</label>
                <input
                  required
                  value={editingSection.section.name}
                  onChange={(e) =>
                    setEditingSection({
                      ...editingSection,
                      section: { ...editingSection.section, name: e.target.value },
                    })
                  }
                  placeholder="BSCS-6A"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Expected Size</label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    required
                    value={editingSection.section.size}
                    onChange={(e) =>
                      setEditingSection({
                        ...editingSection,
                        section: { ...editingSection.section, size: Number(e.target.value) || 20 },
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Department</label>
                  <input
                    value={editingSection.section.department}
                    onChange={(e) =>
                      setEditingSection({
                        ...editingSection,
                        section: { ...editingSection.section, department: e.target.value },
                      })
                    }
                    placeholder="Computer Science"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingSection(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-[#0F2942] rounded-lg hover:bg-[#173A5C] cursor-pointer"
                >
                  {editingSection.isNew ? 'Add Section' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
