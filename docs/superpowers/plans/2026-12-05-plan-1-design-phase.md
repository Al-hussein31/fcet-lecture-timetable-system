# Plan 1: Design Phase (design system, screens, diagrams, Figma) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Produce the complete visual design of the Lecture Timetable Management System as real, reusable HTML/CSS/JS screens running on realistic sample data, plus every analysis and design diagram, ready to import into Figma.

**Architecture:** Multi-page static site in `public/`. Every page gets its data only through `api.get(path)` / `api.post(path, body)` in `public/js/api.js`. In this plan `api.js` answers from sample data in `public/js/mock/`; Plan 2 replaces only the inside of `api.js` with real `fetch` calls, so every page built here is kept. Pure logic (time maths, grid layout, room ranking, board) lives in `public/js/shared/` and is unit tested with `node --test`.

**Tech Stack:** HTML, CSS (custom properties), plain JavaScript ES modules, no build step, no runtime dependencies. Dev tools only: Node 26 (`node --test`), Python 3 (`python3 -m http.server` for local preview), `@mermaid-js/mermaid-cli@11.4.2` via `npx` for diagrams, `ego-browser` for screenshots.

**Spec:** `docs/superpowers/specs/2026-12-05-lecture-timetable-system-design.md`

**Later plans (not in this file):** Plan 2 Build (Worker, D1, auth, clash checker, workflow, email, cron, wiring `api.js` to the server). Plan 3 Documents (Planning rewrite, SRS, Design report, Test report, User guide, deck). Plan 4 Deploy (Cloudflare and GitHub, with Hussein's OK).

## Global Constraints

- Never use em dashes anywhere: copy, code, comments, file names, commit messages. Use commas, colons, periods or parentheses. Never use the word "lads".
- Plain HTML, CSS and JavaScript ES modules only. No frameworks, no CSS frameworks, no npm runtime packages, no build step.
- Every file starts with a header comment: what it does, which pages use it, `Implements:` requirement IDs (for example `Implements: FR-23, NFR-10`). Every JS function has a JSDoc comment. Inline comments explain why.
- Faculty name, exactly: "Faculty of Computing Engineering and Technology (FCET)". University: "Al-Hikmah University, Ilorin".
- Live-site footer text, exactly: "FCET Group 1 student project".
- Colours: brand green `#1F6B3A`, navy `#182847`, crest green `#21A466` and crest light blue `#C0E4F3` as accents, warm paper background, red only for clashes and errors, programme colours blue (CMP), violet (SEN), magenta (CYB), teal (INS), board near-black with amber type.
- Clash and error states always show an icon and text as well as red.
- Times are minutes from midnight (`600` = 10:00). Days are integers `1` (Monday) to `6` (Saturday). Time zone Africa/Lagos.
- Every page works at 390 px wide with no horizontal page scroll (wide grids scroll inside their own box only), and at 1440 px.
- All people in sample data are fictional. Emails use the `alhikmah.edu.ng` domain but are never sent anywhere.
- Fonts: Instrument Sans (UI, weights 400, 500, 600, 700) and JetBrains Mono (times, codes, board, weights 400, 600), self-hosted `woff2` in `public/fonts/`, latin subset.
- Commit at the end of every task. Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Implementers building screens load the `frontend-design:frontend-design` skill first. Browser work uses `ego-browser` (load the `ego-browser` skill first), never Playwright or the Chrome extension.

## Review Focus

1. Back-to-back sessions (10:00 to 12:00 then 12:00 to 14:00) must not count as overlapping, and sessions at the day edges (08:00 start, 18:00 end) must sit inside the grid. Pinned in Task 2 (`overlaps`) and Task 4 (`layoutDay`).
2. Two sessions that do overlap in one view (a clash) must both stay visible side by side, never one hidden under the other. Pinned in Task 4 (`layoutDay` lanes).
3. Empty results: a programme and level with no sessions, a lecturer with nothing today, the board outside teaching hours or on Sunday must show a clear empty message, not a blank area. Pinned in Task 5 (`boardRows`) and the QA checklist in Task 10.
4. Long text (course titles, "Data Science and Technology", long lecturer names) in narrow grid cells must truncate with an ellipsis and keep the full text in the cell's `title` and accessible name. Checked in Task 10.
5. Phone width: the public timetable must switch to a one-day view, and no page may scroll sideways. Checked in Task 10.

---

## Shared shapes (used by every task)

```js
/** A scheduled session, exactly as every page and the grid receive it. */
Session = {
  id: 'e101', versionId: 'v1', day: 1, start: 600, end: 720,
  kind: 'theory' | 'practical', isFixed: false,
  course:   { id: 'c12', code: 'CMP 301', title: 'Operating Systems', creditUnits: 3 },
  lecturer: { id: 'l07', name: 'Dr. Aminat Yusuf' },
  room:     { id: 'r02', name: 'Lecture Theatre 2', capacity: 150, type: 'hall' },
  groups:   [{ id: 'g11', label: 'CMP 300L', programme: 'CMP', population: 96 }],
  programme: 'CMP'   // primary programme, decides the colour
}

/** Result of checking a version (mocked here, computed by clash.js in Plan 2). */
CheckResult = {
  hard:     [{ type: 'room'|'lecturer'|'group'|'time', message: string, entryIds: string[] }],
  warnings: [{ type: 'capacity'|'roomType'|'blocked'|'allocation'|'duration', message: string, entryIds: string[] }],
  coverage: [{ course: { id, code, title }, requiredMinutes: number, scheduledMinutes: number }]
}
```

## API contract (mock now, real server in Plan 2)

> Superseded: the full, current contract is in `docs/api-contract.md` (written from the mock after the final review). Plan 2 builds against that file.

`api.get` / `api.post` / `api.put` / `api.del` return Promises of the JSON below. Pages call only these paths.

| Path | Returns |
|---|---|
| `GET /api/public/meta` | `{ term: {id,name}, version: {id,no,publishedAt}, programmes: [{id,code,name,department}], levels: [100,200,300,400], rooms: [{id,name}], lecturers: [{id,name}] }` |
| `GET /api/public/timetable?programme=SEN&level=300` (or `?room=r02`, `?lecturer=l07`) | `{ sessions: Session[] }` |
| `GET /api/public/board` | `{ rooms: Room[], sessions: Session[] }` (today's published sessions) |
| `POST /api/public/issues` | body `{ programmeId, level, name?, entryId?, message }`, returns `{ ok: true, id }` |
| `POST /api/auth/login` | body `{ username, password }`, returns `{ user: {id,name,role} }` |
| `POST /api/auth/register` | body `{ staffId, email, password }`, returns `{ ok: true }` |
| `GET /api/auth/me` | `{ user: {id,name,role,lecturerId?,departmentId?} }` or `{ user: null }` |
| `GET /api/auth/demo-accounts` | `[{ role, username, password, label }]` |
| `GET /api/me/timetable` | `{ lecturer: {staffId,name,email,department}, courses: [{code,title,creditUnits}], sessions: Session[] }` |
| `GET /api/me/notifications` | `Notification[]` (`{id,kind,subject,body,recipient,scheduledFor,sentAt,status}`) |
| `GET /api/me/issues`, `POST /api/me/issues` | `Issue[]` / `{ok,id}` |
| `GET /api/dashboard` | `{ term, current: Version, counts: {hard,warnings,unscheduled}, coveragePercent, roomUsage: [{room,percent}], recent: AuditRow[] }` |
| `GET /api/versions` | `Version[]` (`{id,no,status,createdBy,createdAt,submittedAt,publishedAt,note,decisions:[{by,decision,comments,at}]}`) |
| `GET /api/versions/:id` | `{ version: Version, sessions: Session[] }` |
| `GET /api/versions/:id/check` | `CheckResult` |
| `GET /api/versions/compare?a=v1&b=v3` | `{ added: Session[], removed: Session[], moved: [{from: Session, to: Session}] }` |
| `GET /api/{departments,programmes,courses,lecturers,groups,rooms,allocations}` | arrays of records |
| `GET /api/notifications`, `GET /api/issues`, `GET /api/settings`, `GET /api/users`, `GET /api/audit` | arrays / settings object |

Writes (`POST`, `PUT`, `DELETE`) in mock mode resolve `{ ok: true }` and change the in-memory sample data, so the screens feel real during the demo of the design.

---

### Task 1: Project skeleton, design tokens and fonts

**Files:**
- Create: `package.json` (scripts only, no dependencies), `README.md`, `public/css/tokens.css`, `public/css/base.css`, `public/fonts/*.woff2`, `tests/tokens.test.js`
- Already present: `public/img/crest.png` (624 by 560, transparent, cut from Hussein's official `logo.jpg`)

**Interfaces:**
- Produces: CSS custom properties used by all later CSS: `--c-brand`, `--c-brand-ink`, `--c-crest-green`, `--c-crest-blue`, `--c-navy`, `--c-paper`, `--c-surface`, `--c-line`, `--c-text`, `--c-text-muted`, `--c-danger`, `--c-danger-tint`, `--c-warn`, `--c-warn-tint`, `--c-ok`, `--c-prog-cmp`, `--c-prog-sen`, `--c-prog-cyb`, `--c-prog-ins` and each `-tint`, `--c-board-bg`, `--c-board-amber`, `--font-ui`, `--font-mono`, spacing `--s-1` to `--s-8` (4 px steps up to 64 px), radii `--r-1` `--r-2` `--r-3`, `--shadow-1` `--shadow-2`.
- Produces: `npm test` runs `node --test tests/`; `npm run dev` runs `python3 -m http.server 8080 -d public`.

- [ ] **Step 1: Write the failing test** `tests/tokens.test.js`: read `public/css/tokens.css`, parse every `--name: #hex;` into a map, and assert:
  - every variable named in Interfaces above exists;
  - `--c-brand` is `#1F6B3A` and `--c-navy` is `#182847` (case-insensitive);
  - WCAG contrast ratio of `--c-text` on `--c-paper`, `--c-text` on `--c-surface`, `#FFFFFF` on `--c-brand`, `--c-danger` on `--c-danger-tint`, and each `--c-prog-*` on its `--c-prog-*-tint` is at least 4.5;
  - `--c-board-amber` on `--c-board-bg` is at least 7;
  - `--c-crest-green` is `#21A466` and `--c-crest-blue` is `#C0E4F3`.
  Write `contrast(hexA, hexB): number` inside the test file (relative luminance formula from WCAG 2.2).
- [ ] **Step 2: Run** `npm test`. Expected: FAIL, tokens file missing.
- [ ] **Step 3: Create `tokens.css` and `base.css`.** Pick the remaining hex values so the contrast tests pass. `base.css` sets box-sizing, `@font-face` for both fonts, body on `--c-paper` with `--c-text`, type scale (12, 14, 16, 20, 24, 32, 44 px), focus ring in `--c-brand`, `prefers-reduced-motion` respected, `.visually-hidden` helper.
- [ ] **Step 4: Fonts and crest.** Download the `woff2` files from `cdn.jsdelivr.net/npm/@fontsource/instrument-sans@<pinned>/files/` and `@fontsource/jetbrains-mono@<pinned>/files/` (pin exact versions, latin subset). The crest is already in place; also export `public/img/crest-64.png` and `public/img/favicon.png` (32 px) from it with `sips -Z`.
- [ ] **Step 5: Run** `npm test`. Expected: PASS.
- [ ] **Step 6: Commit** `feat: add design tokens, base styles and fonts`.

### Task 2: Shared time helpers

**Files:**
- Create: `public/js/shared/time.js`, `tests/time.test.js`

**Interfaces:**
- Produces: `toMinutes(hhmm: string): number`, `toHHMM(min: number): string`, `formatRange(start: number, end: number): string` (returns `"10:00 to 12:00"`), `overlaps(a: {day,start,end}, b: {day,start,end}): boolean`, `DAY_NAMES: string[]` (index 1 = `"Monday"`), `DAY_SHORT: string[]` (`"Mon"`), `lagosNow(date?: Date): { day: number, minutes: number, isoDate: string }` (day 7 = Sunday).

- [ ] **Step 1: Write failing tests:**
  - `toMinutes('08:00') === 480`, `toMinutes('18:30') === 1110`, `toHHMM(630) === '10:30'`, `toHHMM(480) === '08:00'`.
  - `overlaps({day:1,start:600,end:720},{day:1,start:720,end:840}) === false` (back to back).
  - `overlaps({day:1,start:600,end:720},{day:1,start:660,end:780}) === true`.
  - `overlaps({day:1,start:600,end:720},{day:2,start:600,end:720}) === false`.
  - `overlaps` with one session inside the other is `true`.
  - `lagosNow(new Date('2026-12-07T09:15:00Z'))` returns `{ day: 1, minutes: 615, isoDate: '2026-12-07' }` (Monday, 10:15 Lagos).
  - `lagosNow(new Date('2026-12-06T23:30:00Z'))` returns day 1, minutes 30 (already Monday in Lagos).
- [ ] **Step 2: Run** `node --test tests/time.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** in `time.js`. `lagosNow` adds a fixed 60 minutes to UTC (Lagos has no daylight saving; say so in a comment).
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: add shared time helpers`.

### Task 3: Realistic sample data and the sample timetable generator

**Files:**
- Create: `public/js/mock/sample-data.js`, `scripts/make-sample-timetable.js`, `public/js/mock/sample-timetable.js` (generated, committed), `tests/sample-data.test.js`

**Interfaces:**
- Consumes: `overlaps` from Task 2.
- Produces (named exports of `sample-data.js`, also imported by Plan 2's seed generator): `departments`, `programmes`, `groups`, `rooms`, `lecturers`, `courses` (each with `programmeCodes: string[]`, `level`, `semester`, `sessionType`, `theoryHours`, `practicalHours`, `isGeneral`, `fixedSlots?: [{day,start,end}]` for general courses), `allocations` (`{courseId, lecturerId}`), `term`, `users` (one per role plus lecturers, with plain demo passwords), `settings`, `notifications`, `issues`, `audit`.
- Produces (`sample-timetable.js`): `versions` (`v1` published, `v2` rejected with committee comments, `v3` draft) and `entriesByVersion: { v1: Entry[], v2: Entry[], v3: Entry[] }` where `Entry = { id, day, start, end, kind, isFixed, courseId, lecturerId, roomId, groupIds }`.

Data rules (spec section 15): departments Computer Science and Data Science and Technology; programmes CMP, SEN, CYB (Computer Science) and INS (Data Science and Technology); levels 100 to 400 giving 16 groups, populations 25 to 180; about 70 first-semester courses with believable codes and titles, some shared across programmes; general courses GST, MTH, PHY, ENT marked `isGeneral` with `fixedSlots`; about 28 fictional lecturers with Nigerian names, staff IDs `AUI/FCET/0xxx`, emails `firstname.lastname@alhikmah.edu.ng`; 12 rooms: 9 halls (sample capacities 60 to 250, include one under 80 so capacity warnings are possible) plus Cybernetic Lab, Forensic Lab and iLab (type `lab`); term "2026/2027 First Semester", 7 Sep 2026 to 18 Dec 2026; settings exactly as spec section 10.

- [ ] **Step 1: Write failing tests** in `tests/sample-data.test.js`:
  - 2 departments, 4 programmes, 16 groups, 12 rooms (exactly 3 with type `lab`), between 24 and 32 lecturers, between 60 and 80 courses; every staff ID unique; every course code unique; every allocation points at existing records; every non-general course has at least one allocation; exactly one lecturer has no allocations (marked `onSabbatical: true`, used to demo empty states).
  - `v1`: no two entries overlap that share a room, a lecturer or any group; no entry overlaps the Friday block 12:30 to 14:00 (day 5, 750 to 840); every entry's practical sessions are in a lab; every room's capacity is at least the sum of its groups' populations; for every course, scheduled minutes equal `(theoryHours + practicalHours) * 60`; every general course entry matches its `fixedSlots`.
  - `v3`: exactly 1 room clash, 1 lecturer clash and 1 group clash; at least 1 capacity problem and 1 practical-in-hall problem; exactly 2 courses with zero scheduled minutes. Count these with a small independent checker written in the test file, not by importing generator code.
  - `v2` has status `rejected` and at least one decision with non-empty comments.
- [ ] **Step 2: Run** `node --test tests/sample-data.test.js`. Expected: FAIL.
- [ ] **Step 3: Write `sample-data.js`** following the data rules.
- [ ] **Step 4: Write `scripts/make-sample-timetable.js`.** Deterministic greedy placement for `v1`: place general courses at their `fixedSlots` first; then courses sorted by total group population, largest first; split each course into blocks (theory hours as one block, practical hours as one block in a lab); try days 1 to 5 and start times 08:00 to 18:00 in 30-minute steps; take the first slot where groups and lecturer are free, the block avoids the Friday block, and a free room fits (smallest room that fits, labs only for practicals). `v2` = `v1` with 4 sessions moved (the committee's comments refer to these). `v3` = `v1` plus a named list of deliberate edits that create exactly the problems the test expects, each edit with a comment saying which problem it demonstrates. Writes `public/js/mock/sample-timetable.js` with a "generated, do not edit" header. Add `"sample": "node scripts/make-sample-timetable.js"` to `package.json`.
- [ ] **Step 5: Run** `npm run sample && npm test`. Expected: PASS. If greedy placement cannot fit every course, adjust capacities or course hours in `sample-data.js` (not the test).
- [ ] **Step 6: Commit** `feat: add realistic sample data and generated sample timetable`.

### Task 4: Week grid layout and renderer

**Files:**
- Create: `public/js/shared/grid-layout.js`, `public/js/week-grid.js`, `public/css/grid.css`, `tests/grid-layout.test.js`

**Interfaces:**
- Consumes: `toHHMM`, `DAY_SHORT`, `formatRange` (Task 2); `Session` shape.
- Produces: `layoutDay(sessions: Session[]): Array<{ session: Session, lane: number, lanes: number }>`; `renderWeekGrid(el: HTMLElement, sessions: Session[], opts: { days: number[], dayStart: number, dayEnd: number, step: number, blocked?: {day,start,end,label}[], clashIds?: Set<string>, warnIds?: Set<string>, onSlotClick?: (day, minutes) => void, onSessionClick?: (session) => void, label?: (s: Session) => string }): void`; `renderDayList(el, sessions, opts)` for phones.

- [ ] **Step 1: Write failing tests** for `layoutDay`:
  - Three sessions with no overlap: all `lane 0`, `lanes 1`.
  - Two overlapping sessions: lanes 0 and 1, both `lanes 2`.
  - A at 600 to 720, B at 660 to 780, C at 720 to 840: A lane 0, B lane 1, C lane 0, and all three `lanes 2` (one connected cluster).
  - Back-to-back sessions (600 to 720, 720 to 840) both `lane 0`, `lanes 1`.
  - Output keeps every input session (length equal).
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement `layoutDay`**: sort by start then end; group into clusters of transitively overlapping sessions; within a cluster assign each session the lowest free lane; `lanes` = lanes used by its cluster.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Implement `renderWeekGrid` and `renderDayList`.** CSS grid: one column per day, one row per `step` minutes, sessions absolutely positioned by `start`, `end`, `lane`, `lanes`. Each session card: course code (mono), title (ellipsis), room, lecturer, coloured left bar and tint by `programme`, `title` attribute and `aria-label` with the full text. Clash cards get the red treatment plus a warning icon and the word "Clash"; warning cards get amber and "Check". Blocked ranges show a hatched band with its label (for example "Jumu'ah"). Empty grid shows "No lectures scheduled for this selection." The grid scrolls inside its own container when narrower than 720 px.
- [ ] **Step 6: Add `public/dev/grid.html`**, a test page rendering `v3` for CMP 300L, and check it in ego-browser at 1440 and 390 widths: overlapping cards side by side, Friday band visible, no page-level horizontal scroll.
- [ ] **Step 7: Commit** `feat: add week grid layout and renderer`.

### Task 5: Room ranking and board logic

**Files:**
- Create: `public/js/shared/rooms.js`, `public/js/shared/board.js`, `tests/rooms.test.js`, `tests/board.test.js`

**Interfaces:**
- Consumes: `overlaps` (Task 2).
- Produces: `rankRooms(rooms: Room[], need: { day, start, end, expected: number, kind: 'theory'|'practical', departmentId?: string, ignoreEntryId?: string }, sessions: Session[]): Array<{ room, free: boolean, fitsCapacity: boolean, fitsType: boolean, ownDepartment: boolean }>`; `boardRows(rooms: Room[], sessions: Session[], now: { day, minutes }): Array<{ room, current: Session|null, next: Session|null }>`.

- [ ] **Step 1: Write failing tests:**
  - `rankRooms` order: free, fitting capacity and type, own department first; then free and fitting; then free but too small or wrong type; busy rooms last. Within a tier, smaller sufficient capacity first. A room busy only with `ignoreEntryId` counts as free.
  - Practical need with a free hall and a free lab: lab ranks above hall and the hall has `fitsType: false`.
  - `boardRows` at Monday 10:15 with a session 10:00 to 12:00 in Room A and one 12:00 to 14:00 in Room A: `current` is the first, `next` the second.
  - At exactly 12:00, `current` is the 12:00 session (start inclusive, end exclusive).
  - On Sunday (`day: 7`) or after the last session, every row has `current: null` and `next: null`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement both.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: add room ranking and board logic`.

### Task 6: Mock API, layout shell and UI components

**Files:**
- Create: `public/js/api.js`, `public/js/mock/mock-server.js`, `public/js/layout.js`, `public/js/ui.js`, `public/js/table.js`, `public/css/components.css`, `public/css/print.css`, `public/styleguide.html`, `tests/mock-server.test.js`

**Interfaces:**
- Consumes: Tasks 2 to 5, sample data.
- Produces: `api.get(path)`, `api.post(path, body)`, `api.put(path, body)`, `api.del(path)` (all Promises; reject with `{ status, message }` on error); `mockHandle(method, path, body): Promise<any>` in `mock-server.js` implementing every row of the API contract; `renderLayout({ area: 'public'|'lecturer'|'staff', active: string, user?: User }): void` (injects header, role-filtered nav and footer "FCET Group 1 student project"); `ui.toast(message, kind)`, `ui.modal({ title, body: HTMLElement, actions })`, `ui.confirm(message): Promise<boolean>`, `ui.badge(status)`, `ui.emptyState(el, message)`; `createTable(el, { columns: [{key,label,render?}], rows, searchKeys, onAdd?, onEdit?, onDeactivate? })`.
- Mock session: the logged-in demo user is kept in `sessionStorage` (wrapped in try/catch); `?as=officer` (or any role) on any page switches user for design review.

- [ ] **Step 1: Write failing tests** for `mockHandle` (run in Node, no DOM):
  - `GET /api/public/timetable?programme=CMP&level=300` returns only `v1` sessions whose groups include CMP 300L, shaped as `Session`.
  - `GET /api/public/timetable?lecturer=<id of the lecturer on sabbatical>` returns `{ sessions: [] }`.
  - `GET /api/versions/v3/check` returns a `CheckResult` with 3 `hard` items and 2 `coverage` items with `scheduledMinutes: 0`.
  - `POST /api/public/issues` with an empty `message` rejects with `status: 400`.
  - `GET /api/versions/compare?a=v1&b=v2` returns 4 `moved`.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement `mock-server.js` and `api.js`.** The mock computes `check` with a simple local checker for now and says so in a comment ("Plan 2 replaces this with shared/clash.js"). `api.js` has one switch `const MODE = 'mock'` and a comment explaining Plan 2 changes it to `'server'`.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Build `layout.js`, `ui.js`, `table.js`, `components.css`, `print.css`.** Components: buttons (primary green, secondary, ghost, danger), inputs, selects, segmented control, status badges (draft, submitted, approved, rejected, published, superseded, pending, sent, failed, queued), cards, tabs, modal, toast, empty state, side panel, stat tile, timeline. Header shows the crest, "Lecture Timetable" and FCET; staff nav: Dashboard, Timetable, Versions, Records (menu: Structure, Courses, Lecturers, Groups, Rooms), Issues, Outbox, Settings (admin: Users, Audit); committee sees Review; hod sees Rooms. Mobile nav collapses into a menu button.
- [ ] **Step 6: Build `styleguide.html`** showing every token and component in every state. This page is the Figma component sheet.
- [ ] **Step 7: Check** `styleguide.html` in ego-browser at 1440 and 390. Expected: every component visible, no sideways scroll.
- [ ] **Step 8: Commit** `feat: add mock API, layout shell and UI components`.

### Task 7: Public screens (timetable, report a problem, board)

**Files:**
- Create: `public/index.html`, `public/js/pages/public-timetable.js`, `public/board.html`, `public/js/pages/board.js`, `public/css/board.css`

**Interfaces:**
- Consumes: `api`, `renderLayout`, `renderWeekGrid`, `renderDayList`, `boardRows`, `lagosNow`, `ui.modal`.

- [ ] **Step 1: `index.html`** (Implements FR-23, NFR-06, NFR-10): hero strip with term and "Published version 1, 14 Nov 2026"; view switch (Programme and level / Room / Lecturer); filters remembered in `localStorage` (try/catch); week grid on wide screens, day list with a day picker under 720 px; "Print or save as PDF" button using `print.css` (landscape, one week per page, no nav); "Report a problem" button and a "Report a problem with this lecture" link inside each session's detail modal, opening the form (programme, level, optional name, optional session prefilled, message, required) which posts to `/api/public/issues` and shows "Thanks. Your report was sent to the timetable officer."
- [ ] **Step 2: `board.html`**: full-screen, near-black, amber JetBrains Mono, split-flap styled rows per room (Room, Now, Course, Lecturer, Until, Next), live clock in Lagos time, refreshes every 60 s, `?at=2026-12-07T10:15` overrides the time for demos. Outside teaching hours: "No lectures right now. Next teaching day: Monday 08:00." Gentle flip animation on change, disabled under `prefers-reduced-motion`.
- [ ] **Step 3: Check both pages** in ego-browser at 1440 and 390 (board also at 1920 by 1080), including `?at=` on a Sunday and at Monday 10:15. Save screenshots to `docs/design/screens/`.
- [ ] **Step 4: Commit** `feat: add public timetable, problem report form and board screens`.

### Task 8: Auth and lecturer screens

**Files:**
- Create: `public/login.html`, `public/register.html`, `public/verify.html`, `public/lecturer/my-timetable.html`, `public/lecturer/profile.html`, `public/lecturer/issues.html`, `public/js/pages/{login,register,verify,my-timetable,profile,lecturer-issues}.js`

**Interfaces:**
- Consumes: `api`, `renderLayout`, `renderWeekGrid`, `formatRange`, `lagosNow`, `ui`.

- [ ] **Step 1: Login** (FR-24, FR-30): username or staff ID plus password, show/hide password, error message "Staff ID or password is not correct." (never says which one), "Demo accounts" panel listing one account per role with a "Use" button that fills the form; on success routes by role (lecturer to My timetable, committee to Review, others to Dashboard).
- [ ] **Step 2: Register** (FR-24, NFR-16): staff ID, official email, password and confirm; inline rules (email must end `@alhikmah.edu.ng`, password at least 8 characters); success screen "Check your university email for a link to activate your account." `verify.html` shows success or "This link has expired" states.
- [ ] **Step 3: My timetable** (FR-24, FR-25): greeting, "Next lecture in 25 min: CMP 301, Lecture Theatre 2" countdown card, today's agenda, week grid, my courses list. Empty today: "No lectures today."
- [ ] **Step 4: Profile** (FR-25): staff ID, name, email, department, allocated courses. **Issues** (FR-29): form tied optionally to one of my sessions, my past reports with status and the officer's reply, and "Emails sent to you" list from `/api/me/notifications`.
- [ ] **Step 5: Check all six pages** at 1440 and 390 in ego-browser, logged in via `?as=lecturer`. Save screenshots.
- [ ] **Step 6: Commit** `feat: add login, registration and lecturer screens`.

### Task 9: Staff screens

**Files:**
- Create: `public/admin/{dashboard,timetable,versions,review,structure,courses,lecturers,groups,rooms,issues,outbox,settings,users,audit}.html` and matching `public/js/pages/*.js`

**Interfaces:**
- Consumes: everything above. `rankRooms` for the room picker.

- [ ] **Step 1: Dashboard** (FR-11, FR-18): stat tiles (current version and status badge, hard clashes, warnings, coverage percent), room usage bars, coverage list top 5, recent activity timeline, quick actions.
- [ ] **Step 2: Timetable editor** (FR-10 to FR-18), the centrepiece. Version picker (only drafts editable; others show a read-only banner "Version 1 is published. Create a revision to make changes."), view by Group / Room / Lecturer, week grid with `clashIds` and `warnIds` from `/api/versions/:id/check`, Friday band. Right side panel with three tabs: Clashes (red, count), Warnings (amber), Unscheduled courses; clicking an item scrolls to and highlights the session. Clicking an empty slot opens "Add session": course select, groups prefilled from the course, lecturer prefilled from allocations, kind, duration prefilled from the credit guideline, and the room picker from `rankRooms` showing capacity against expected students, type, free or busy, own department. Clicking a session opens edit or delete. Saving re-runs the check and updates the panel. (Drag to move is Plan 2.)
- [ ] **Step 3: Versions** (FR-19 to FR-22, FR-27, FR-28): table of versions with status badges, history timeline per version (created, submitted, decisions with comments, published), Compare view (added in green, removed in red with icon, moved in amber), buttons Submit (disabled with reason while hard clashes exist), Publish (only approved), Create revision.
- [ ] **Step 4: Committee review** (FR-20): submitted version read-only grid, summary card (hard clashes, warnings, coverage), Approve and Reject buttons, Reject requires comments.
- [ ] **Step 5: Records pages** via `createTable` (FR-01 to FR-09): Structure (departments and programmes), Courses (with allocations column and session type badge), Lecturers, Groups, Rooms (capacity, type, facilities, department; HOD sees an "Assign to department" control).
- [ ] **Step 6: Issues inbox** (FR-29): filters by source (Lecturer, Student unverified, Recorded by staff) and status, detail with reply and status change, "Record an issue" button. **Outbox** (FR-26 to FR-28): list with kind, recipient, scheduled time, status badge, preview drawer, and a banner showing the email mode ("Redirect mode: all emails go to the demo inbox"). **Settings** (section 10 of spec, labelled "Sample values, to be confirmed by the faculty"), **Users** (role, status, pending accounts with Verify), **Audit** (filterable log).
- [ ] **Step 7: Check every page** at 1440 and 390 with `?as=officer`, plus review with `?as=committee`, rooms with `?as=hod`, users and audit with `?as=admin`. Save screenshots.
- [ ] **Step 8: Commit** `feat: add staff screens`.

### Task 10: Design QA pass

**Files:**
- Modify: any page or CSS from Tasks 6 to 9
- Create: `docs/design/qa-checklist.md`

- [ ] **Step 1: Run the checklist** on every page in ego-browser at 390, 768, 1440 and record results in `qa-checklist.md`:
  - no page-level horizontal scroll;
  - long course titles and lecturer names truncate with ellipsis and full text in `title`;
  - empty states show a message (CMP filter with an empty level, lecturer with nothing today, board on Sunday);
  - every clash shows icon and text, not only colour;
  - keyboard: every control reachable by Tab with a visible focus ring, modals trap focus and close on Escape;
  - no text below 4.5:1 contrast (spot check with the token test values);
  - no em dashes in any visible copy (`grep -rn $'\u2014' public/` returns nothing);
  - print preview of the public timetable fits one landscape page per week.
- [ ] **Step 2: Fix every failure**, re-check, update the file.
- [ ] **Step 3: Run** `npm test`. Expected: PASS.
- [ ] **Step 4: Commit** `fix: design QA pass`.

### Task 11: Diagrams

**Files:**
- Create: `docs/diagrams/mermaid-config.json`, `docs/diagrams/*.mmd`, `scripts/render-diagrams.sh`, rendered `docs/diagrams/out/*.svg` and `*.png`
- Test: `scripts/render-diagrams.sh` exits 0 and produces one SVG and one PNG per `.mmd`

**Interfaces:**
- Consumes: spec sections 5 to 13; `sample-data.js` names for the object diagram.

Diagram list (one file each), all using the theme in `mermaid-config.json` (tokens from Task 1, font Instrument Sans):

| File | Type | Content |
|---|---|---|
| `01-context.mmd` | flowchart | System as one process; Timetable Officer, Dean/HODs, Committee, Lecturers, Students, Administrator, Email service |
| `02-dfd-level0.mmd` | flowchart | Processes 1.0, 2.0, 3.0, data stores D1, D2, D3 (analysis 13) |
| `03-dfd-level1-p1.mmd`, `04-dfd-level1-p2.mmd`, `05-dfd-level1-p3.mmd` | flowchart | Sub-processes from analysis table 13.2 |
| `06-use-case.mmd` | flowchart | Actors outside a system boundary subgraph, UC-01 to UC-13 plus UC-14 Report a problem (student) as stadium nodes |
| `07-erd-logical.mmd` | erDiagram | Analysis entities and cardinalities |
| `08-db-schema.mmd` | erDiagram | Every table and column from spec section 8 with PK, FK, UK |
| `09-class.mmd` | classDiagram | Domain classes (Course, Lecturer, Room, StudentGroup, TimetableVersion, TimetableEntry, Approval, Notification, Issue, User) and service modules (ClashChecker, RoomRanker, VersionWorkflow, Notifier, AuthService) with their main methods |
| `10-object.mmd` | classDiagram | Snapshot of the v3 room clash: two `TimetableEntry` objects, their Course, Lecturer, Room and StudentGroup objects with real sample values, and the resulting clash |
| `11-seq-add-session.mmd` | sequenceDiagram | Officer, editor page, clash.js in browser, Worker, clash.js on server, D1 |
| `12-seq-approval.mmd` | sequenceDiagram | Submit, committee reject with comments, revision, approve, publish, emails queued |
| `13-seq-reminder.mmd` | sequenceDiagram | Cron, Worker, D1, Resend, lecturer inbox, 30 and 10 minute reminders |
| `14-state-version.mmd` | stateDiagram-v2 | draft, submitted, approved, rejected, published, superseded with guards |
| `15-activity-prepare.mmd` | flowchart | Officer's timetable preparation activity with decision diamonds |
| `16-architecture.mmd` | flowchart | Pages, shared modules, Worker routes, lib, D1, cron, email |
| `17-deployment.mmd` | flowchart | Devices, Cloudflare edge (Worker with static assets, D1, Cron Trigger), Resend, GitHub |
| `18-network.mmd` | flowchart | Campus network and mobile data, internet, Cloudflare edge over HTTPS, outbound HTTPS to Resend |

- [ ] **Step 1: Write `render-diagrams.sh`**: for each `.mmd`, run `npx -y @mermaid-js/mermaid-cli@11.4.2 -i <file> -o out/<name>.svg -c mermaid-config.json` and the same with `.png -s 2`; exit non-zero on any failure; print a count at the end.
- [ ] **Step 2: Run it with no `.mmd` files.** Expected: exits 0 with "Rendered 0 diagrams".
- [ ] **Step 3: Write all 18 `.mmd` files.**
- [ ] **Step 4: Run** `bash scripts/render-diagrams.sh`. Expected: "Rendered 18 diagrams", 18 SVG and 18 PNG files.
- [ ] **Step 5: Look at every PNG** (Read tool) and fix any that is cramped, overlapping or unreadable; re-render.
- [ ] **Step 6: Commit** `docs: add analysis and design diagrams`.

### Task 12: Figma import

**Files:**
- Create: `docs/design/figma-import.md`

This task needs Hussein at the keyboard for the Figma sign-in.

- [ ] **Step 1: Start the preview** with `npm run dev` and list every page URL (with `?as=` role) in `figma-import.md`, in the order they should appear in Figma: Styleguide, Public, Board, Auth, Lecturer, Staff.
- [ ] **Step 2: Write step-by-step instructions** in `figma-import.md` for Hussein: open Figma desktop, sign in, create file "FCET Lecture Timetable System", install the html.to.design plugin, import each URL at 1440 and 390 widths into pages named Styleguide, Public, Lecturer, Staff, Diagrams; drag the 18 SVGs from `docs/diagrams/out/` onto the Diagrams page. Local URLs are imported through the html.to.design browser extension because Figma's servers cannot reach `localhost`.
- [ ] **Step 3: Ask Hussein to do the import** (or to give the go-ahead for the agent to drive Figma with computer use), then review the Figma file with him and note fixes.
- [ ] **Step 4: Commit** `docs: add Figma import guide`.

---

## Self-review notes

- Spec coverage for this phase: visual direction (Tasks 1, 6), every screen in spec section 13 (Tasks 7 to 9), the student report form (Task 7), "Record an issue" (Task 9), settings labelled as samples (Task 9), sample data per section 15 (Task 3), all diagrams in section 18 (Task 11), Figma (Task 12). Server-side logic, auth, email, cron, drag to move and the seed SQL are Plan 2.
- Names checked across tasks: `overlaps`, `layoutDay`, `renderWeekGrid`, `rankRooms`, `boardRows`, `mockHandle`, `createTable`, `renderLayout`, `Session`, `CheckResult`.
