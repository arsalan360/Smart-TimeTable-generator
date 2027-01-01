import React, { useMemo, useState } from 'react';
import { AlertTriangle, Plus, Trash2 } from 'lucide-react';
import { TimeSlot, TimetableDataset } from '../types/timetable';
import { findOverlappingSlotPairs, formatRange12, parseTimeToMinutes, sortTimeSlots } from '../core/validator';

const ALL_WEEK_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

interface TimeSlotsViewProps {
  dataset: TimetableDataset;
  onToggleDay: (day: string) => void;
  onAddSlot: (slot: TimeSlot) => void;
  onDeleteSlot: (slotId: string) => void;
}

export const TimeSlotsView: React.FC<TimeSlotsViewProps> = ({
  dataset,
  onToggleDay,
  onAddSlot,
  onDeleteSlot,
}) => {
  const [startTime, setStartTime] = useState('17:30');
  const [endTime, setEndTime] = useState('18:25');
  const [error, setError] = useState('');

  const sortedSlots = useMemo(() => sortTimeSlots(dataset.timeSlots), [dataset.timeSlots]);
  const overlappingPairs = useMemo(() => findOverlappingSlotPairs(sortedSlots), [sortedSlots]);

  const handleAddSlot = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const startMin = parseTimeToMinutes(startTime);
    const endMin = parseTimeToMinutes(endTime);
    if (startMin < 0 || endMin < 0 || endMin <= startMin) {
      setError('End time must be after start time.');
      return;
    }
    const label = formatRange12(startTime, endTime);
    if (dataset.timeSlots.some((s) => s.startTime === startTime && s.endTime === endTime)) {
      setError('That time interval already exists.');
      return;
    }
    onAddSlot({
      id: `slot-${Date.now()}`,
      label,
      startTime,
      endTime,
    });
  };

  return (
    <div className="space-y-8">
      {/* Working Days */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 font-display">Working Days</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Toggle active scheduling days. Adding a day automatically makes existing instructors available for its time slots.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-wrap gap-2.5">
          {ALL_WEEK_DAYS.map((day) => {
            const active = dataset.days.includes(day);
            return (
              <button
                key={day}
                type="button"
                onClick={() => onToggleDay(day)}
                className={`px-4 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0F2942] text-white border-[#0F2942]'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {day}
              </button>
            );
          })}
        </div>
      </section>

      {/* Time Slots */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 font-display">Daily Time Slots</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure discrete intervals or custom longer sessions. Partial overlaps between intervals are detected automatically by the validator.
          </p>
        </div>

        {overlappingPairs.length > 0 && (
          <div className="flex items-start gap-2.5 px-4 py-3 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] text-[#B45309] text-xs">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">Overlapping Intervals Configured:</span>{' '}
              {overlappingPairs.map(([a, b]) => `${a.label} overlaps ${b.label}`).join('; ')}. The conflict engine checks partial overlaps across same-day entries.
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3">Interval</th>
                  <th className="px-4 py-3 text-right">Duration</th>
                  <th className="px-4 py-3 text-right">Scheduled</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {sortedSlots.map((slot) => {
                  const duration = parseTimeToMinutes(slot.endTime) - parseTimeToMinutes(slot.startTime);
                  const count = dataset.entries.filter((e) => e.slotId === slot.id).length;
                  return (
                    <tr key={slot.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900 tabular-nums">
                        {slot.label}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-600 tabular-nums">
                        {duration} min
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-500 tabular-nums">
                        {count} {count === 1 ? 'class' : 'classes'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => onDeleteSlot(slot.id)}
                          aria-label={`Delete slot ${slot.label}`}
                          className="p-1.5 text-slate-400 hover:text-[#B91C1C] rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <form
            onSubmit={handleAddSlot}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4"
          >
            <h3 className="text-sm font-semibold text-slate-900">Add Custom Time Slot</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Start Time</label>
                <input
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">End Time</label>
                <input
                  type="time"
                  required
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-[#0F2942]/20"
                />
              </div>
            </div>
            {error && <p className="text-xs text-[#B91C1C]">{error}</p>}
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F2942] rounded-lg hover:bg-[#173A5C] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Time Slot
            </button>
          </form>
        </div>
      </section>
    </div>
  );
};
