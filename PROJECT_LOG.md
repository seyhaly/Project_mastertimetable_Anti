# Master Timetable Dashboard — Project Log

> **Purpose:** This file is the single source of truth for all AI-assisted development on this project.
> When starting a new session (or on a new machine), the agent should **read this file first** before
> touching any code.

---

## Project Overview

| Item | Detail |
|---|---|
| **App Type** | Google Apps Script (GAS) Web App — served via `doGet()` as a single HTML page |
| **Spreadsheet Sheets** | `Timetable_V3`, `Data`, `Timeline`, `AcademicTimeline`, `Deadline_Tracker`, `Permissions` |
| **Entry Point (Frontend)** | `Index.html` (~4500 lines) — all CSS, HTML, and JS in one file |
| **Entry Point (Backend)** | `Code.gs` (~1100 lines) — all server-side GAS logic |
| **Roles** | `Admin`, `Lecturer`, `Viewer` — defined in the `Permissions` sheet (col A = email, B = role, C = name, D = abbr) |

---

## Architecture Summary

### Backend (`Code.gs`)
- **`doGet()`** — Serves `Index.html` with title, favicon, viewport meta
- **`getUserDetails()` / `getUserRole()`** — Reads `Permissions` sheet to return `{ role, name, abbr }`
- **`getTimetableData()`** — Reads `Timetable_V3`, caches for 30s, skips rows without Academic Year
- **`getDropdownOptions()`** — Reads `Data` sheet for all filter options; appends user role/name/abbr **after** caching (never caches role)
- **`getTimelineData()`** — Reads `Timeline` sheet (calendar events)
- **`getAcademicTimelineData()`** — Reads `AcademicTimeline` sheet (GANTT sequences)
- **`getDeadlineData(filters)`** — Reads `Deadline_Tracker`; strips Admin-only columns for Viewer/Lecturer
- **`updateDeadlineStatus(rowNumber, columnName, newStatus)`** — Write-back with RBAC; Viewer rejected, Lecturer limited to 2 columns
- **`onEdit(e)`** — Auto-calculates all deadline milestone dates when Exam Date is entered in `Deadline_Tracker`
- **CRUD:** `addTimetableEntry`, `updateTimetableEntry`, `copyTimetableEntry`, `deleteTimetableEntry`, `addDataEntry`, `addTimelineEvent`, `updateTimelineEvent`, `deleteTimelineEvent`

### Frontend (`Index.html`)
- **Views (nav tabs):** `timetable`, `lecturers`, `classes`, `subjects`, `levels`, `freeslots`, `substitution`, `timeline`
- **Timeline sub-features (buttons):** `calendar` (agenda + monthly grid), `academic` (GANTT), `deadline` (tracker table)
- **Color Engine:** Dynamic HSL color generation per session card based on a composite key; cached in `_cmap`
- **Print Engine:** `doPrint()` + `triggerPrint()` — builds a `#print-area` div then calls `window.print()`
- **Excel Export:** `doExcelExport()` — generates `.xls` HTML blob and triggers download
- **Drag & Drop:** Sessions in the timetable matrix are draggable in edit mode
- **Themes:** Light (default), Dark (`html.dark-mode`), Monochrome (`html.mono-mode`)
- **Role enforcement on load:** `body.role-non-admin` and `body.role-viewer` CSS classes hide/show edit controls

### Helper / Scratch Files (not deployed to GAS)
| File | Purpose |
|---|---|
| `academic.js` | Current deployed version of `renderAcademicTimeline()` (Gantt chart renderer) |
| `new_academic.js` | Candidate replacement version of the academic timeline renderer |
| `check.js` / `check2.js` | Iterative drafts of the academic timeline — table-based layout experiments |
| `gantt_code.js` / `test_gantt.js` | Earlier Gantt prototypes |
| `fix.py` | One-off Python patch script that replaced lines in `Index.html` |
| `fix_css.sh` / `fix_js.sh` / `patch_js.sh` | Shell scripts used for targeted search-and-replace on `Index.html` |
| `test.html` / `test.js` / `test_parse.js` / `test_gas.js` | Standalone test harnesses |
| `test_braces.py` | Checks brace balance in `Index.html` JS |
| `depth.txt` / `depth2.txt` / `dom_tree.txt` | DOM structure snapshots used for debugging |
| `Index.html.patch` | Unified diff patch file |
| `holidays.json` | Public holiday data used by the calendar view |

---

## Key Data Contracts

### `getDeadlineData()` Response Shape
```json
{
  "rows": [
    {
      "_rowNumber": 2,
      "academicYear": "2025-2026",
      "programme": "...",
      "semester": "...",
      "faculty": "...",
      "subject": "...",
      "assessmentMethod": "...",
      "examDate": "15 Jul 2026",
      // Admin also receives: cvrDate, cvrStat, upopDate, upopStat, grDate, grStat, guDate, guStat
      "csDate": "17 Jun 2026",   "csStat": "Pending",
      "gopDate": "25 Jul 2026",  "gopStat": ""
    }
  ],
  "role": "Admin | Lecturer | Viewer",
  "columns": [/* array of { dateKey, statKey, label, statCol } visible to this role */],
  "error": "optional error string"
}
```

### Deadline Tracker RBAC Rules
| Role | Columns Visible | Badges Clickable |
|---|---|---|
| `Admin` | All 6 milestone columns | All status badges |
| `Lecturer` | Exam Date + Content Submission + Content on UPOP + Grading on UPOP | Content Submission Status + Content on UPOP Status + Grading on UPOP Status |
| `Viewer` | Exam Date + Content Submission + Content on UPOP + Grading on UPOP | **None — read-only** |

### Deadline Auto-Dates (from Exam Date anchor via `onEdit`)
| Column | Formula |
|---|---|
| Content Submission Date | Exam − 28 days |
| Content Validation Report Date | Exam − 21 days |
| Content on UPOP Date | Exam − 14 days |
| Grading on UPOP Date | Exam + 10 days |
| Grading Report Date | Exam + 11 days |
| Grading on UPERP Date | Exam + 14 days |

---

## Change History

### Session: 2026-07-13 (Machine: ASUS Laptop)

#### ✅ [DONE] — Initial Project Review
- Full codebase audit conducted.
- Understood architecture: GAS Web App, single-page frontend in `Index.html`, backend in `Code.gs`.
- Confirmed all 6 sheets and their roles.
- Confirmed helper/scratch files are NOT deployed to GAS (only `Index.html` and `Code.gs` are).

#### ✅ [DONE] — Deadline Tracker RBAC Fix #1 — Badge Clickability (`Index.html`)
**File changed:** `Index.html`
**Location:** `getStatusBadge()` function inside `renderDeadlineTracker()` (~line 4108)

**Problem:** The old RBAC check used two separate role sources (`_opts.userRole` AND `_deadlineRole`) combined with `&&` operators, creating edge-case bugs where badge clickability could be wrong if the two sources briefly disagreed.

**Fix applied:** Replaced with a single canonical role variable that prioritizes the UI state (to support impersonation):
```js
var _role = _opts.userRole || _deadlineRole || 'Viewer';
if (_role === 'Admin') { isClickable = true; }
else if (_role === 'Lecturer') { isClickable = (allowed columns only); }
// Viewer → isClickable stays false
```

---

#### ✅ [DONE] — Deadline Tracker RBAC Fix #2 — Column Visibility (`Index.html`)
**File changed:** `Index.html`
**Location:** `renderDeadlineTracker()` function body (after the early-return block, ~line 4056)

**Root Cause:** The column strip is enforced server-side in `getDeadlineData()` (which is correct for real Lecturers/Viewers). BUT when an Admin uses the role switcher (`switchRole()` / `confirmImpersonate()`) to impersonate a Lecturer, the change is **frontend-only** — `_opts.userRole` becomes `'Lecturer'`, but `loadDeadlineTracker()` still calls `google.script.run.getDeadlineData()` which runs server-side as the real Admin. The server sees the Admin's email → returns all 6 columns → `_deadlineCols` has 6 entries → all 6 column headers are rendered.

**Fix applied:** Added a client-side column filter at the top of `renderDeadlineTracker()` that builds `_visibleCols` from `_deadlineCols` based on `_opts.userRole`. Both the column headers loop and the per-row cell loop now use `_visibleCols` instead of `_deadlineCols` directly:
```js
var _effectiveRole = _opts.userRole || _deadlineRole || 'Viewer';
var _visibleCols = _deadlineCols;
if (_effectiveRole !== 'Admin') {
  var _restrictedStatCols = ['Content Submission Status', 'Grading on UPOP Status'];
  _visibleCols = _deadlineCols.filter(function(col) {
    return _restrictedStatCols.indexOf(col.statCol) !== -1;
  });
}
// Table headers and cell loops both use _visibleCols
```

**Note:** Backend enforcement in `Code.gs` was NOT changed — it already correctly handles real Lecturers/Viewers by stripping at the source.

---

#### ✅ [DONE] — Deadline Tracker: Expose "Content on UPOP" to All Roles
**Files changed:** `Code.gs`, `Index.html`

**Problem:** The user requested that the "Content on UPOP" column be visible to all roles (Lecturers and Viewers). Previously, it was an Admin-only column.

**Fix applied:** 
- In `Code.gs`: Added `'Content on UPOP Status'` to `DEADLINE_ALLOWED_RESTRICTED`. Updated `restrictedCols` and the `isRestricted` data mapping in `getDeadlineData` to include `upopDate` and `upopStat`.
- In `Index.html`: Added `'Content on UPOP Status'` to `_restrictedStatCols` in `renderDeadlineTracker()` and to the `isClickable` check for the `'Lecturer'` role in `getStatusBadge()`.

---

#### ✅ [DONE] — Deadline Tracker: Add "Done" Status
**Files changed:** `Code.gs`, `Index.html`

**Problem:** The user requested to add "Done" as a valid selectable status in the dropdown.

**Fix applied:**
- In `Code.gs`: Added `'Done'` to the `DEADLINE_STATUSES` validation array (line 821).
- In `Index.html`: Added `'Done'` to the `options` array in `openDeadlineEdit()` (line 4180). Added an `else if (sUpper === 'DONE')` check in `getStatusBadge()` to render it with the green `'complete'` badge class.

**Important Note for User:** The Google Sheet `Deadline_Tracker` still has a Data Validation rule that restricts what can be saved to those cells. The user **must manually update the Data Validation rule in the Google Sheet** to include "Done", otherwise Google Sheets will reject the save operation with a validation error.

---

#### ✅ [DONE] — Deadline Tracker: Instant Loading (Performance Fix)
**Files changed:** `Index.html`

**Problem:** The Deadline Tracker took 1-2 seconds to load when clicked because it was making a server round-trip to `getDeadlineData()` on demand, unlike the Calendar and Academic Timeline which rendered instantly from memory.

**Fix applied:**
* **Calendar UI Overhaul (Google Calendar Style):**
  * Added a "Show External Events" toggle switch (defaulting to hidden) to instantly hide/show Google Calendar events from the UI.
  * Overhauled Month view rendering with a complex True Spanning Event Packing algorithm. Multi-day events now render as a single continuous horizontal bar across the CSS Grid rather than repeating as isolated chips, perfectly matching Google Calendar.
  * Removed the artificial 3-event limit in the Week View, allowing single-day cells to scroll/grow natively to display all events.
  * Added `+X more` interactive buttons for overflowing days, which launch a detailed daily agenda view.
  * Replaced the immediate "Edit Event" launch behavior with a sleek, read-only "Event Details" card popup for all events on click. Added an "Edit Event" button inside this popup for internal editable events.
  * Added a "Show Public Holidays" toggle switch next to the external events toggle.
  * Fixed an issue where Deadline Tracker events showed the wrong details in the popup due to missing dynamic row identifiers.
  * Fixed a bug where single-day events were visually spanning across two days in Month View due to an aggressive rounding calculation.
  * Fixed an issue where the `+X more` text was bleeding into the row below it by enabling vertical scrolling and enforcing a minimum safe height for each week row.
* **Timeline View Redesign:**
  * Fixed JavaScript crash (`Cannot read properties of undefined`) by removing legacy active-button logic in `switchTimelineFeature` and relying on the internal state `_tlFeature`.
- Updated the `DOMContentLoaded` event listener (around line 1693) to dispatch `getDeadlineData()` asynchronously during the initial dashboard boot-up sequence alongside the other data requests.
- Blocked `onReady()` until the deadline data is fully returned from the server.
- Updated `switchTimelineFeature()` to directly call `renderDeadlineTracker()` instead of `loadDeadlineTracker()`, skipping the loading spinner and rendering instantly from the pre-loaded `_deadlineData` variable.

---

#### ✅ [DONE] — Deadline Tracker: Pipeline UI Redesign
**Files changed:** `Index.html`

**Problem:** The user requested a highly professional, expert-level UX redesign of the Deadline Tracker, moving away from a "plain spreadsheet table" to something that reflects a chronological process.

**Fix applied:**
- **Pipeline Architecture:** Completely tore down the `<table>` structure in `renderDeadlineTracker` and replaced it with a custom CSS flexbox pipeline (`.dt-pipeline-list`, `.dt-card`, `.dt-card-col`).
- **Floating Cards:** Each assessment is now a floating card with subtle shadows and rounded corners (`border-radius: 12px`), completely removing rigid grid lines.
- **Workflow Connectors:** Added subtle `>` chevron SVGs between columns to visually reinforce the step-by-step nature of the workflow.
- **Progress Tracking:** Added a custom progress bar to the Assessment Title column that calculates `(Done + Submitted) / Total Columns` to visually track the completion percentage of each card.
- **Iconography:** Injected minimalist SVG icons into the pipeline headers (e.g. Exam Date, Content Submission).

---

#### ✅ [DONE] — Deadline Tracker & Calendar Cross-Integration
**Files changed:** `Index.html`

**Problem:** The user requested to view the upcoming assessment deadlines directly on the Calendar view.

**Fix applied:**
- Modified `filteredTimeline()` to dynamically inject records from `_deadlineData` alongside standard class sessions and `_holidays`.
- Parsed the `examDate` field to generate proper `dateFrom` and `dateTo` standard ISO strings so the Calendar engine can ingest them cleanly.
- Added a new `isDeadline: true` tag and custom `.evt-deadline` CSS to style these events with an amber/orange background.
- Prefixed the calendar event titles with a "🚨" icon to distinctly highlight them as critical deadlines among regular teaching sessions.

---

#### ✅ [DONE] — Navigation Bar UI Redesign (Grouping & Dropdowns)
**Files changed:** `Index.html`

**Problem:** The top navigation bar became too crowded with 8 distinct items, taking up too much horizontal space and making it hard to find tools quickly.

**Fix applied:**
- Redesigned the horizontal navigation bar by grouping related tabs into hovering dropdown menus.
- Created three new dropdown groups: **Directories** (Lecturers, Classes, Subjects, Levels), **Planning Tools** (Free Slots, Substitution), and **Timelines & Tracking** (Calendar, Academic Timeline, Deadline Tracker).
- Preserved single-click access for the **Master Schedule**.
- Implemented robust RBAC: if a user lacks permissions for any items inside a dropdown group, the entire dropdown is hidden cleanly.

---

#### ✅ [DONE] — Google Calendar Synchronization
**Files changed:** `Code.gs`, `Index.html`

**Problem:** The user requested the ability to natively view events from an external Google Calendar directly inside the webapp's timeline.

**Fix applied:**
- Configured a new `EXTERNAL_CALENDAR_IDS` array in `Code.gs` for robust expansion.
- Updated `getTimelineData()` to pull real-time events from Google Calendar APIs, fetching rolling 3-year data bounds.
- Re-formatted external events securely and tagged them `isGcal: true` before sending to the frontend.
- Updated `Index.html` to inject a `📅` icon and a distinct `.evt-gcal` Google Blue aesthetic for synced events so they clearly distinguish from internal scheduling items.

---

## Current Work In Progress

**Feature:** Deadline Tracker
**Status:** 🟡 In Progress
**Last action:** Fixed frontend RBAC enforcement for status badges (clickability by role).
**Next steps (pending user direction):** TBD — user to specify next Deadline Tracker task.

---

## Notes for Next Agent

1. **Always read this file first** before touching any code.
2. The **only files deployed to Google Apps Script** are `Index.html` and `Code.gs`. All other `.js`, `.py`, `.sh` files are local helpers.
3. `Index.html` is a **single monolithic file** — CSS, HTML layout, and all JavaScript live inside it. Be surgical with edits.
4. **Never cache user role data** in `getDropdownOptions()` — it's appended after the cache put (see the comment in `Code.gs` ~line 486).
5. The frontend uses `google.script.run` for all server calls (GAS client-side API). There is no REST API or fetch().
6. When making changes to `Index.html`, always verify with `test_braces.py` or `test_parse.js` if JS structure is at risk.
7. Update this file (`PROJECT_LOG.md`) at the end of every session with what was done and what's next.
