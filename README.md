# Smart University Timetable Generator

**Course:** CSE-301 — Software Construction and Development (Fall 2026, Lab #12)  
**Institution:** UIT University, Department of Computer Science  
**Schedule Dataset:** Semester VI — Bachelor of Science Software Engineering (4YR) — Section A (`BS SE-A`)

An editable weekly university timetable application built with React, TypeScript, Tailwind CSS, and Express. It comes preloaded with the official Fall 2026 Semester VI BS SE-A schedule, enforces all six scheduling constraints (plus partial time-interval overlap detection), supports interactive editing and drag-and-drop rescheduling, exports schedules to CSV/PDF/JSON, includes an in-browser automated unit test suite, and integrates a server-side Gemini AI scheduling assistant whose suggestions are strictly validated before being applied.

---

## Features

- **FR-01 — Manage Courses:** Add, view, edit, search, and remove courses with course code, title, credit hours, required weekly sessions, registration section code, assigned instructor, student section, and lab requirement.
- **FR-02 — Manage Instructors & Availability:** Register instructors with ID, name, and email, and toggle per-day/per-period availability through an interactive matrix. Changes immediately re-validate the timetable.
- **FR-03 — Manage Classrooms & Sections:** Manage lecture rooms and laboratories (room number, building, capacity, type) and student sections (expected class size and department).
- **FR-04 — Configurable Scheduling Slots:** Toggle working days (Monday–Sunday) and add/remove custom time intervals. Overlapping custom intervals are flagged automatically.
- **FR-05 — Automatic Timetable Generation:** Deterministic backtracking constraint-satisfaction solver (`src/core/scheduler.ts`) that places constrained courses first (labs, least-flexible instructors, largest sections) and reports any unscheduled sessions with reasons.
- **FR-06 — Multiple Timetable Views:**
  - **Official Sheet** — Days as rows and 12-hour periods (`08:30 – 09:25` through `04:30 – 05:25`) as columns, automatically merging consecutive classes into continuous blocks (`08:30 – 11:25`, `02:30 – 05:25`, etc.).
  - **Weekly Grid** — Periods as rows and days as columns with merged `rowSpan` blocks and Active Days / Full Week toggles.
  - **Course Summary Matrix** — Grouped by course and room showing faculty name, registration section code, and merged 12-hour day ranges.
  - Filter by **All**, **Section**, **Instructor**, or **Room**, or click any course in the color legend to highlight it.
- **FR-07 — Editable Timetable:** Click any class to change its course, day, time slot, room, or instructor inside a drawer with live validation and suggested conflict-free alternatives. Drag and drop blocks across days/periods with instant rejection of conflicting moves.
- **FR-08 — Conflict Detection & Validation:** Pure, UI-independent validator (`src/core/validator.ts`) checking all 6 rules plus partial interval overlaps (`startA < endB && startB < endA`). Invalid timetables cannot be saved as approved snapshots. Includes a **Conflict Demo** button to demonstrate detection live.
- **FR-09 — Save & Export:** Automatic local persistence (`localStorage`), **Save Approved** snapshots, **Reset Official Timing**, **JSON dataset export/import** (`sample_data.json`), **CSV export**, and formatted landscape **PDF export** (`jspdf` + `jspdf-autotable`).

---

## Preloaded Timetable (Fall 2026 — Semester VI, BS SE-A)

| Course Code | Course Title | Faculty | Room / Lab | Day & Time |
| :--- | :--- | :--- | :--- | :--- |
| `CSE-304` | Software Project Management | Mujeeb Ur Rehman (MUR) | `R-303` | Mon `08:30 – 11:25` (3 hrs) |
| `CSC-315` | Data Warehousing And Data Mining | Imran Jami (818) | `R-303` / `R-401` | Mon `11:30 – 12:25` · Thu `01:30 – 03:25` (3 hrs) |
| `CSE-301 (P)` | Software Construction And Development (Lab) | Talha Ahmed (TAH) | `CS LAB` | Mon `02:30 – 05:25` (3 hrs) |
| `CNS-302` | Information Security | Fauzan Saeed (FS.) | `R-302` | Thu `08:30 – 11:25` (3 hrs) |
| `CSE-301` | Software Construction And Development | Usman Waheed (UW.) | `CL-LIB` | Thu `03:30 – 05:25` (2 hrs) |
| `CSC-302` | Parallel And Distributed Computing | Shaukat Wasi (817) | `CL-II` | Sat `08:30 – 11:25` (3 hrs) |
| `MSC-203` | Principles Of Management | Syed Hafeez-Ur-Rahman (SHR) | `R-301` / `R-202` | Sat `12:30 – 02:25` (`R-301`) · `02:30 – 03:25` (`R-202`) (3 hrs) |

**Total:** 20 weekly hours · 7 courses · 7 faculty members · 3 active days (Mon, Thu, Sat) · **0 conflicts**

---

## Scheduling Constraints Enforced

1. **Instructor Constraint:** An instructor cannot teach two overlapping classes on the same day.
2. **Room Constraint:** A classroom cannot host two overlapping classes at the same time.
3. **Section Constraint:** A student section cannot attend two overlapping lectures or labs.
4. **Instructor Availability:** Every scheduled class must fall inside the instructor's declared available day/time slots.
5. **Room Capacity:** Assigned classroom capacity must be greater than or equal to the student section size.
6. **Room Type:** Practical/laboratory courses (`requiresLab: true`) must be assigned to a room typed as `lab`.
7. **Partial Interval Overlap:** Overlap checks evaluate exact start/end minutes so custom longer periods (e.g. `08:30 – 09:25` vs `09:00 – 10:30`) are caught accurately.

---

## AI-Based Enhancement & Validation Protocol

The **AI Assistant** tab integrates **Google Gemini** (`gemini-helium`) via the official `@google/genai` **Interactions API** (`server.ts` server-side endpoints — the API key is never exposed to the browser).

### Supported AI Workflows
- **Natural-Language Edit (`/api/ai/assistant`):** e.g. *"Move Thursday CNS-302 to Tuesday morning in R-302"* or *"Shift the Monday CSE-301 (P) lab to Wednesday afternoon in CS LAB"*.
- **AI-Assisted Generation (`/api/ai/generate`):** e.g. *"Keep all lectures in the morning (08:30–12:25) across Monday to Friday"*.
- **Timetable Optimization (`/api/ai/optimize`):** e.g. *"Reduce idle gaps between classes on Monday and Thursday"*.

### AI Correctness Rule (Mandatory Validation Boundary)
AI output is **never** trusted blindly and **never** silently overwrites the timetable:
1. Gemini returns structured JSON proposals constrained to existing dataset IDs.
2. Every proposed move or full candidate schedule is immediately verified by the app's own deterministic validator (`validateProposedEntry()` / `validateTimetable()`).
3. Valid suggestions show **Passed Validator** and enable review/apply buttons. Conflicting suggestions show **Blocked by Validator** with exact conflict reasons and keep apply buttons disabled.

---

## Setup Instructions

### Prerequisites
- **Node.js** 18 or higher (with `npm`)
- A **Gemini API key** (optional — required only for the **AI Assistant** endpoints; all core timetable, solver, export, and unit test features work without it)

### Installation
```bash
git clone https://github.com/<your-username>/Smart-Timetable-Generator.git
cd Smart-Timetable-Generator
npm install
```

### Environment Configuration
Create a `.env` file in the project root (do **not** commit `.env`):
```env
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
```

---

## Execution Instructions

### Run Development Server (Express + Vite on Port 3000)
```bash
npm run dev
```
Open `http://localhost:3000` in your browser.

### Type-Check & Build for Production
```bash
npm run lint
npm run build
```

### Run Automated Unit Tests
- **In the app:** Open the **Tests & Docs** tab and click **Run All Tests** (also displays the application flowchart, constraint documentation, and `sample_data.json` export).
- **From the terminal:**
  ```bash
  npx tsx -e "import { runUnitTestSuite } from './src/core/testSuite'; const res = runUnitTestSuite(); for (const t of res) console.log(t.passed ? 'PASS' : 'FAIL', t.id, t.name, '—', t.details); if (res.some(r => !r.passed)) process.exit(1);"
  ```

#### Included Test Cases (9/9 Passing)
- `T-01`: Official Fall 2026 Semester VI BS SE-A timetable is complete and conflict-free (20/20 sessions)
- `T-02`: Generates a valid conflict-free timetable from suitable input
- `T-03`: Rejects same instructor assigned to overlapping classes
- `T-04`: Rejects same classroom assigned to overlapping classes
- `T-05`: Rejects same student section attending overlapping classes
- `T-06`: Rejects an invalid manual edit with explanatory conflict messages
- `T-07`: Rejects insufficient room capacity and unsuitable room type
- `T-08`: Rejects scheduling during an instructor unavailable time slot
- `T-09`: Detects partial interval overlap between longer custom time slots

---

## Project Structure

```text
Smart-Timetable-Generator/
├── README.md                              # Project overview, setup, and usage guide
├── .env.example                           # Environment variable template (no secrets)
├── package.json                           # Scripts and dependencies
├── server.ts                              # Express server + Gemini Interactions API routes
└── src/
    ├── App.tsx                            # App shell, navigation, state persistence, CRUD handlers
    ├── index.css                          # Tailwind CSS v4 theme tokens and print/scroll polish
    ├── types/
    │   └── timetable.ts                   # Core TypeScript domain models & enums
    ├── data/
    │   └── sampleData.ts                  # Fall 2026 Semester VI BS SE-A dataset & conflict demo
    ├── core/
    │   ├── validator.ts                   # Pure constraint validator, 12h time formatter, overlap checks
    │   ├── scheduler.ts                   # Backtracking CSP solver & gap/utilization metrics
    │   ├── exporter.ts                    # CSV, PDF (jsPDF), and JSON exporters
    │   ├── courseColors.ts                # Per-course accessible color palette
    │   └── testSuite.ts                   # Automated unit tests (T-01 through T-09)
    └── components/
        ├── TimetableGridView.tsx          # Official Sheet, Weekly Grid, Course Summary, conflict panel
        ├── EntryEditorDrawer.tsx          # Add/Edit drawer with live validation & alternatives
        ├── CoursesView.tsx                # Course CRUD manager
        ├── InstructorsView.tsx            # Instructor CRUD & availability matrix
        ├── ClassroomsAndSectionsView.tsx  # Room/lab & student section CRUD manager
        ├── TimeSlotsView.tsx              # Working days & time interval configurator
        ├── AIAssistantView.tsx            # Validated Gemini assistant (edit, generate, optimize)
        └── TestsAndDocsView.tsx           # Live test runner, flowchart SVG & JSON export
```
