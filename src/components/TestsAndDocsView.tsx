import React, { useState } from 'react';
import { CheckCircle2, Download, Play, XCircle } from 'lucide-react';
import { TestCaseResult, TimetableDataset } from '../types/timetable';
import { runUnitTestSuite } from '../core/testSuite';
import { exportDatasetJSON } from '../core/exporter';

interface TestsAndDocsViewProps {
  dataset: TimetableDataset;
}

export const TestsAndDocsView: React.FC<TestsAndDocsViewProps> = ({ dataset }) => {
  const [results, setResults] = useState<TestCaseResult[]>(() => runUnitTestSuite());

  const passedCount = results.filter((r) => r.passed).length;
  const allPassed = passedCount === results.length;

  const handleRunTests = () => {
    setResults(runUnitTestSuite());
  };

  return (
    <div className="space-y-8">
      {/* Live Unit Test Suite (Section 10) */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 font-display">Automated Unit Tests</h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {passedCount}/{results.length} passing · Tests run directly against the decoupled constraint validator and backtracking solver.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => exportDatasetJSON(dataset, 'sample_data.json')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export sample_data.json
            </button>
            <button
              onClick={handleRunTests}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0F2942] rounded-lg hover:bg-[#173A5C] whitespace-nowrap cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              Run All Tests
            </button>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div
            className={`px-5 py-3 border-b border-slate-200 flex items-center justify-between text-xs font-semibold ${
              allPassed ? 'bg-[#F0FDF4] text-[#15803D]' : 'bg-[#FEF2F2] text-[#B91C1C]'
            }`}
          >
            <span>
              {allPassed ? `All ${results.length} constraint & solver tests passed` : `${results.length - passedCount} test(s) failed`}
            </span>
            <span className="font-mono tabular-nums">
              Total time: {results.reduce((s, r) => s + r.durationMs, 0).toFixed(2)} ms
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {results.map((t) => (
              <div key={t.id} className="px-5 py-3.5 flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  {t.passed ? (
                    <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-slate-500">{t.id}</span>
                      <span className="font-semibold text-slate-900">{t.name}</span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-500">{t.category}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{t.details}</p>
                  </div>
                </div>
                <span className="text-[11px] font-mono text-slate-400 tabular-nums shrink-0">
                  {t.durationMs.toFixed(2)} ms
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Software Design Deliverables (Section 7) */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 font-display">Architecture & Design Artifacts</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            CSE-301 Lab #12 specifications: functional requirements, scheduling rules, application flowchart, and AI validation boundary.
          </p>
        </div>

        {/* Clean SVG Application Flowchart */}
        <div className="bg-white border border-slate-200 rounded-lg p-6">
          <h3 className="text-xs font-semibold text-slate-700 mb-4">Application Flowchart</h3>
          <div className="overflow-x-auto">
            <svg
              viewBox="0 0 880 140"
              className="w-full min-w-[680px] h-auto"
              role="img"
              aria-label="Timetable Generator Flowchart"
            >
              {[
                { x: 10, label: '1. Input Data', sub: 'Courses, Rooms,\nInstructors, Slots' },
                { x: 185, label: '2. Generator / Edit', sub: 'CSP Solver, Manual\nor AI Proposal' },
                { x: 360, label: '3. Constraint Check', sub: '6 Rules + Partial\nInterval Overlaps' },
                { x: 535, label: '4. Review / Gate', sub: 'Reject Conflicts or\nApprove Changes' },
                { x: 710, label: '5. Save & Export', sub: 'Snapshot, CSV,\nPDF, JSON' },
              ].map((step, idx) => (
                <g key={step.label}>
                  <rect
                    x={step.x}
                    y={24}
                    width={150}
                    height={84}
                    rx={8}
                    fill={idx === 2 ? '#F0F7FF' : '#F8FAFC'}
                    stroke={idx === 2 ? '#1D4ED8' : '#CBD5E1'}
                    strokeWidth={1.25}
                  />
                  <text
                    x={step.x + 75}
                    y={52}
                    textAnchor="middle"
                    fontSize={12}
                    fontWeight={600}
                    fill="#0F2942"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                  >
                    {step.label}
                  </text>
                  {step.sub.split('\n').map((line, lineIdx) => (
                    <text
                      key={lineIdx}
                      x={step.x + 75}
                      y={72 + lineIdx * 15}
                      textAnchor="middle"
                      fontSize={10.5}
                      fill="#475569"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {line}
                    </text>
                  ))}
                  {idx < 4 && (
                    <g stroke="#64748B" strokeWidth={1.5} fill="none">
                      <line x1={step.x + 150} y1={66} x2={step.x + 173} y2={66} />
                      <polyline points={`${step.x + 168},61 ${step.x + 174},66 ${step.x + 168},71`} />
                    </g>
                  )}
                </g>
              ))}
            </svg>
          </div>
        </div>

        {/* Summary table of Constraints & AI Boundary */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Enforced Scheduling Constraints</h3>
            <ul className="space-y-2 text-xs text-slate-600 list-disc pl-4">
              <li>
                <span className="font-semibold text-slate-800">Instructor Overlap:</span> No instructor may teach two overlapping classes on the same day.
              </li>
              <li>
                <span className="font-semibold text-slate-800">Room Overlap:</span> No classroom may host two overlapping sessions simultaneously.
              </li>
              <li>
                <span className="font-semibold text-slate-800">Section Overlap:</span> No student section may attend two overlapping lectures or labs.
              </li>
              <li>
                <span className="font-semibold text-slate-800">Instructor Availability:</span> Sessions must fall within declared available day/slot pairs.
              </li>
              <li>
                <span className="font-semibold text-slate-800">Room Capacity:</span> Classroom capacity must be greater than or equal to section size.
              </li>
              <li>
                <span className="font-semibold text-slate-800">Room Type:</span> Laboratory courses must be placed in rooms typed as <span className="font-mono">lab</span>.
              </li>
              <li>
                <span className="font-semibold text-slate-800">Partial Interval Overlap:</span> Checks continuous time bounds (<span className="font-mono">startA &lt; endB &amp;&amp; startB &lt; endA</span>).
              </li>
            </ul>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">AI Feature & Correctness Boundary</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              The server-side assistant uses Gemini (<span className="font-mono">gemini-helium</span> via the Interactions API) with structured JSON schemas to support natural-language edits, preference-guided generation, and gap optimization.
            </p>
            <div className="pt-2 space-y-2 text-xs text-slate-600">
              <div>
                <span className="font-semibold text-slate-800">Handled by AI:</span> Parsing natural-language instructions, weighing soft preferences (morning bias, mid-week labs), and proposing optimization moves with plain-English rationales.
              </div>
              <div>
                <span className="font-semibold text-slate-800">Enforced by Application:</span> Every AI response passes through <span className="font-mono">validateProposedEntry()</span> and <span className="font-mono">validateTimetable()</span> before any apply button is enabled. Invalid suggestions are blocked and never silently overwrite an approved timetable.
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
