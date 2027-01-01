import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { TimetableDataset, TimetableEntry } from '../types/timetable';
import { sortTimeSlots, validateTimetable } from './validator';

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportDatasetJSON(dataset: TimetableDataset, filename = 'sample_data.json'): void {
  const json = JSON.stringify(dataset, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  triggerDownload(blob, filename);
}

function escapeCSV(val: string | number): string {
  const str = String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportTimetableCSV(
  dataset: TimetableDataset,
  entries: TimetableEntry[] = dataset.entries,
  filterLabel = 'All Sections'
): void {
  const courseMap = new Map(dataset.courses.map((c) => [c.id, c]));
  const instructorMap = new Map(dataset.instructors.map((i) => [i.id, i]));
  const roomMap = new Map(dataset.classrooms.map((r) => [r.id, r]));
  const sectionMap = new Map(dataset.sections.map((s) => [s.id, s]));
  const slotMap = new Map(dataset.timeSlots.map((s) => [s.id, s]));
  const dayRank = new Map(dataset.days.map((d, i) => [d, i]));
  const sortedSlots = sortTimeSlots(dataset.timeSlots);
  const slotRank = new Map(sortedSlots.map((s, i) => [s.id, i]));

  const sorted = [...entries].sort((a, b) => {
    const dDiff = (dayRank.get(a.day) ?? 99) - (dayRank.get(b.day) ?? 99);
    if (dDiff !== 0) return dDiff;
    return (slotRank.get(a.slotId) ?? 99) - (slotRank.get(b.slotId) ?? 99);
  });

  const header = ['Day', 'Time', 'Course Code', 'Course Title', 'Type', 'Instructor', 'Classroom', 'Section', 'Session'];
  const rows = sorted.map((e) => {
    const c = courseMap.get(e.courseId);
    const i = instructorMap.get(e.instructorId);
    const r = roomMap.get(e.classroomId);
    const s = sectionMap.get(e.sectionId);
    const t = slotMap.get(e.slotId);
    return [
      e.day,
      t?.label ?? e.slotId,
      c?.code ?? e.courseId,
      c?.title ?? '',
      c?.requiresLab ? 'Lab' : 'Lecture',
      i?.name ?? e.instructorId,
      r?.roomNumber ?? e.classroomId,
      s?.name ?? e.sectionId,
      e.sessionNumber,
    ].map(escapeCSV).join(',');
  });

  const csv = [header.join(','), ...rows].join('\n');
  const safeName = filterLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `timetable-${safeName}.csv`);
}

export function exportTimetablePDF(
  dataset: TimetableDataset,
  entries: TimetableEntry[] = dataset.entries,
  filterLabel = 'All Sections'
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const courseMap = new Map(dataset.courses.map((c) => [c.id, c]));
  const instructorMap = new Map(dataset.instructors.map((i) => [i.id, i]));
  const roomMap = new Map(dataset.classrooms.map((r) => [r.id, r]));
  const sectionMap = new Map(dataset.sections.map((s) => [s.id, s]));
  const sortedSlots = sortTimeSlots(dataset.timeSlots);
  const validation = validateTimetable(entries, dataset);

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 41, 66);
  doc.text(`${dataset.university} — Weekly Timetable`, 40, 42);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  const statusText = validation.valid
    ? 'Status: Valid (0 Conflicts)'
    : `Status: Invalid (${validation.conflicts.length} Conflict${validation.conflicts.length === 1 ? '' : 's'})`;
  doc.text(`${dataset.term}  ·  View: ${filterLabel}  ·  ${statusText}  ·  Exported: ${new Date().toLocaleDateString()}`, 40, 60);

  // Matrix rows
  const head = [['Time', ...dataset.days]];
  const body = sortedSlots.map((slot) => {
    const row: string[] = [slot.label];
    for (const day of dataset.days) {
      const cellEntries = entries.filter((e) => e.day === day && e.slotId === slot.id);
      if (cellEntries.length === 0) {
        row.push('Free');
      } else {
        const text = cellEntries
          .map((e) => {
            const c = courseMap.get(e.courseId);
            const r = roomMap.get(e.classroomId);
            const s = sectionMap.get(e.sectionId);
            const i = instructorMap.get(e.instructorId);
            return `${c?.code ?? e.courseId} (${c?.title ?? ''})\n${r?.roomNumber ?? e.classroomId} · ${s?.name ?? e.sectionId}\n${i?.name ?? e.instructorId}`;
          })
          .join('\n—\n');
        row.push(text);
      }
    }
    return row;
  });

  autoTable(doc, {
    head,
    body,
    startY: 78,
    margin: { left: 40, right: 40 },
    styles: {
      fontSize: 8,
      cellPadding: 7,
      textColor: [15, 23, 42],
      lineColor: [203, 213, 225],
      lineWidth: 0.5,
      valign: 'top',
    },
    headStyles: {
      fillColor: [15, 41, 66],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9,
    },
    columnStyles: {
      0: { cellWidth: 82, fontStyle: 'bold', textColor: [30, 41, 59] },
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
  });

  // Conflict report page/footer if invalid
  if (!validation.valid) {
    const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 480;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(185, 28, 28);
    doc.text('Detected Scheduling Conflicts:', 40, Math.min(finalY + 26, 520));
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    validation.conflicts.slice(0, 6).forEach((c, idx) => {
      doc.text(`${idx + 1}. [${c.label}] ${c.message}`, 40, Math.min(finalY + 42 + idx * 14, 575));
    });
  }

  const safeName = filterLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`timetable-${safeName}.pdf`);
}
