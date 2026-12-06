# Lecture Timetable Management System: Build Design

Date: 5 December 2026
Project: Group 1, FCET (Faculty of Computing Engineering and Technology), Al-Hikmah University, Ilorin
Source of requirements: `FCET_Lecture_Timetable_System_Analysis_Report.docx` (FR-01 to FR-30, NFR-01 to NFR-16, business rules in section 8)

---

## 1. Intent

This is a graded SDLC group project. Planning and System Analysis are done. We now carry the project through Design, Development, Testing and Deployment, and produce polished supporting material: a rewritten Planning document, a proper SRS, a Design report with all diagrams, Figma screens, and a presentation deck.

What success looks like:

- A live system on Cloudflare that the group can demo end to end in front of lecturers: an officer builds a timetable, the system catches clashes, the committee approves, it is published, students view it with no login, lecturers sign in and get reminders.
- Very realistic sample data, so the demo feels like the real faculty.
- Code that every group member can open and explain. Plain HTML, CSS and JavaScript, heavy comments, every file tagged with the requirements it implements.
- Documents that agree with each other and with the code.

## 2. Goals, non-goals, anti-goals

**Goals**
- Implement every "Essential" and "Important" requirement from analysis section 7.4.
- Clash detection for room, lecturer and student group, plus warnings for capacity, room type, blocked times and course coverage.
- The full approval workflow with version history.
- Lecturer email: published or changed timetable, and reminders 30 and 10 minutes before each lecture.
- A visually strong interface using the university's colours.

**Non-goals**
- Automatic timetable generation. The analysis says the system supports the officer's decisions and must not assign rooms by itself. We suggest and warn; the officer decides.
- Student accounts. Students view without login (FR-23). They can send an unverified problem report from the public timetable (section 13), which needs no account.
- Importing from spreadsheets or other university systems (analysis 11.5 marks it as future).
- Other faculties. FCET only.

**Anti-goals (would count as failure even if it works)**
- Any framework, build pipeline or library the group cannot explain. No React, no Tailwind, no ORM.
- Sending real emails to made-up addresses that might belong to real people.
- Documents that claim things that did not happen (for example an observation session that never took place).
- Using real lecturer names. The allocation list is private; all people in the sample data are fictional.

## 3. Constraints

- Language: HTML, CSS, JavaScript only (decided by Hussein). SQL for the database.
- Hosting: Cloudflare (decided by Hussein). Code lives on GitHub.
- Timeline (from the planning document): Design 8 to 12 Dec, Development 13 to 23 Dec, Testing 24 to 26 Dec, Deployment 27 to 28 Dec, Final review 29 Dec. We are starting early, on 5 Dec.
- Time zone: Africa/Lagos (UTC+1, no daylight saving).
- Faculty name everywhere: "Faculty of Computing Engineering and Technology (FCET)". The planning PDF's "Computing and Emerging Technologies" is wrong and gets fixed in the rewrite.
- Going live (production deploy, public repo) needs Hussein's OK at that moment.

## 4. Approaches considered

| Approach | Trade-off | Verdict |
|---|---|---|
| **A. Plain HTML/CSS/JS pages + one Cloudflare Worker in plain JS + D1 (SQL) + Cron Trigger** | No build step, every file readable, real server so login, shared data and timed reminders all work. Needs the `wrangler` CLI to deploy. | **Chosen** |
| B. Browser only, data in localStorage | Simplest, but students on another device never see the timetable, logins are fake, and reminders cannot fire while the browser is closed. Fails FR-23, FR-24, FR-26. | Rejected |
| C. React/TypeScript frontend + API on Workers | Cleaner at scale, but the group does not know it and could not defend it. | Rejected by Hussein |
| D. PHP or Node server on another host | Works, but adds a second host and contradicts the Cloudflare choice. | Rejected |

## 5. Architecture

```
Browser: static pages (public/*.html + css + js)
   |  fetch("/api/...") with a session cookie
   v
Cloudflare Worker (src/index.js routes each /api path to a small handler file)
   |  SQL through the D1 binding
   v
D1 database (db/schema.sql)

Cron Trigger, every minute -> src/cron.js -> finds lectures starting in 30 and 10 minutes
   -> writes rows to the notifications table -> sends through the email service (or outbox only)
```

- The Worker also serves the static pages (Workers Static Assets, `assets.directory = "./public"`). One Cloudflare project, one URL.
- No npm runtime dependencies. The only dev tool is `wrangler`.
- **Shared logic:** the clash checker lives in `public/js/shared/clash.js` as a plain ES module. The browser imports it for instant feedback while editing; the Worker imports the same file and runs it again before saving. One source of truth, and the server always has the final say.

### Folder layout

```
public/
  index.html            public timetable (students, no login)
  board.html            "Now and next" departure board for a lobby TV
  login.html, register.html, verify.html
  lecturer/             my-timetable.html, profile.html, issues.html
  admin/                dashboard.html, timetable.html (editor), versions.html,
                        review.html (committee), courses.html, lecturers.html,
                        rooms.html, groups.html, structure.html (departments and programmes),
                        outbox.html, issues.html, settings.html, users.html, audit.html
  css/                  tokens.css (colours, type, spacing), base.css, components.css, grid.css, print.css
  js/                   api.js (fetch wrapper), auth.js, layout.js (header and nav injected on each page),
                        ui.js (toasts, modals, confirm), table.js (reusable records table),
                        week-grid.js (renders any list of sessions as a week grid), pages/*.js
  js/shared/            clash.js, time.js, durations.js (used by browser and Worker)
  fonts/, img/          self-hosted fonts and the university crest
src/
  index.js              router: matches method + path, checks role, calls a handler
  routes/               auth.js, structure.js, courses.js, lecturers.js, rooms.js, groups.js,
                        timetable.js, versions.js, publish.js, issues.js, notifications.js,
                        settings.js, users.js, audit.js, public.js
  lib/                  db.js (small query helpers), passwords.js (PBKDF2), sessions.js,
                        email.js, audit.js, diff.js, respond.js (JSON and error helpers)
  cron.js               reminder job
db/
  schema.sql            all tables, keys, indexes
  seed.sql              generated sample data
scripts/
  make-seed.js          generates seed.sql from readable lists (run with node)
tests/
  clash.test.js, durations.test.js, diff.test.js   (node --test, no libraries)
docs/                   planning, SRS, design report, diagrams, test report, user guide, deck
wrangler.toml
```

### Comment standard (applies to every file)

- A header block at the top: what the file does, which pages or routes use it, which requirements it implements (for example `Implements: FR-15, FR-16, FR-17`).
- A JSDoc comment on every function: purpose, parameters, return value.
- Inline comments that explain why, not just what.
- The aim: any member can open any file during the defence and explain it from the comments.

## 6. Users and roles (FR-30)

| Role | Who | Can do |
|---|---|---|
| `admin` | System administrator | Everything, including users, settings and audit log |
| `officer` | Sub-Dean / Timetable Officer | Maintain records, build and edit drafts, submit, publish approved versions, handle issues |
| `hod` | Dean / HOD | View records, assign rooms to their department (FR-09), view drafts |
| `committee` | Timetable Committee member | Review submitted versions, approve or reject with comments (FR-20) |
| `lecturer` | Teaching staff | See own courses and timetable, profile, report issues, receive emails |
| (public) | Students and anyone | View the published timetable and the board |

The server checks the role on every API call. Hiding a button is never the only protection.

The login page shows a "Demo accounts" panel (one per role) so graders can try each view. It can be switched off in settings.

## 7. Authentication and lecturer registration (FR-24, FR-25, NFR-05, NFR-16)

- Staff log in with username (staff ID for lecturers) and password.
- Passwords are hashed with PBKDF2-SHA256 (100,000 iterations, random 16-byte salt) using Web Crypto, which is built into Workers. No library.
- Sessions: a random 32-byte token in an `HttpOnly; Secure; SameSite=Lax` cookie. Only its SHA-256 hash is stored in the `sessions` table. Sessions expire after 8 hours.
- Lecturer registration: the lecturer enters staff ID, official email and a password.
  1. The staff ID must already exist in the lecturer list the admin maintains (the "approved staff ID list" from the analysis risk register) and must not already have an account.
  2. The email must end in the configured official domain (setting, default `alhikmah.edu.ng`).
  3. The account is created as `pending` and a verification link is emailed (also visible in the outbox).
  4. Clicking the link activates it. Pending accounts cannot see any personal timetable data.

## 8. Data model (refined from analysis ERD, section 15)

| Table | Key columns | Notes |
|---|---|---|
| `departments` | id, code, name | Computer Science; Data Science and Technology |
| `programmes` | id, department_id, code, name | CMP, SEN, CYB under Computer Science; INS under Data Science and Technology |
| `courses` | id, code (unique), title, credit_units, session_type (`theory`/`practical`/`mixed`), level, semester (1 or 2), theory_hours, practical_hours, max_students (optional), is_general | `is_general` marks courses run or fixed by other faculties (for example GST) |
| `course_programmes` | course_id, programme_id | Many-to-many, so one course can be shared across programmes (resolves analysis 17.3 item 13) |
| `lecturers` | id, staff_id (unique), name, email, department_id, specialisation | |
| `course_allocations` | id, course_id, lecturer_id, term_id | A course may have more than one lecturer |
| `student_groups` | id, programme_id, level, population, label | Label like "SEN 300L" |
| `rooms` | id, name, capacity, room_type (`hall`/`lab`), facilities, department_id (nullable), is_external | `department_id` is the HOD room allocation (FR-09); `is_external` covers borrowed space (rule 13) |
| `terms` | id, name, semester (1 or 2), start_date, end_date, is_current | For example "2026/2027 First Semester". A course is offered in a term when its semester matches. Reminders need real dates. Admin creates terms in Settings |
| `timetable_versions` | id, term_id, version_no, status, based_on_id, created_by, created_at, submitted_at, published_at, note | Status: `draft`, `submitted`, `approved`, `rejected`, `published`, `superseded` |
| `timetable_entries` | id, version_id, course_id, lecturer_id, room_id, day (1 to 6), start_min, end_min, kind (`theory`/`practical`), is_fixed, note | Times stored as minutes from midnight (for example 600 = 10:00), which makes overlap maths simple |
| `entry_groups` | entry_id, group_id | One session can serve several groups (shared courses) |
| `approvals` | id, version_id, user_id, decision, comments, decided_at | |
| `users` | id, username, display_name, email, password_hash, salt, role, lecturer_id (nullable), department_id (nullable), status (`pending`/`active`/`disabled`), email_verified_at | `department_id` limits an HOD to their own department's room assignments |
| `sessions` | token_hash, user_id, expires_at | |
| `notifications` | id, lecturer_id, kind, entry_id, version_id, for_date, subject, body, recipient, scheduled_for, sent_at, status, attempts, error | Unique on (lecturer_id, entry_id, for_date, kind) so a reminder is never sent twice. Kinds: `reminder_30`, `reminder_10`, `published`, `changed`, `verify` |
| `issues` | id, source (`lecturer`/`staff_recorded`/`student`), user_id (nullable), reporter_name, reporter_programme_id, reporter_level, entry_id (nullable), message, status (`open`/`in_review`/`resolved`/`dismissed`), response, created_at, ip_hash | FR-29. Student reports are marked unverified. `ip_hash` (SHA-256 of the IP, never the raw IP) supports the rate limit |
| `audit_log` | id, user_id, action, target_type, target_id, details, at | NFR-11 |
| `settings` | key, value | Teaching grid and rules, see section 10 |

## 9. Clash and validation rules (FR-14 to FR-18, business rules 8, 9, 10, 11, 12)

Two sessions overlap when they are on the same day and `a.start < b.end && b.start < a.end`. All checks compare entries inside the same timetable version.

**Hard clashes: block saving and block submission**
1. Room clash: same room, overlapping time (FR-15).
2. Lecturer clash: same lecturer, overlapping time (FR-16).
3. Group clash: any shared student group, overlapping time (FR-17). Fixed general courses count, so a GST slot set by another faculty blocks that time for its groups (rule 5).
4. End time not after start time; references to missing records.

**Warnings: shown clearly, the officer may still save**
5. Capacity: room capacity is less than expected students (sum of group populations, or the course's `max_students` if set).
6. Room type: practical session in a non-lab room.
7. Blocked time: session overlaps a break or the Friday prayer block.
8. Allocation: lecturer is not allocated to that course this term.
9. Duration: scheduled hours differ from the course's theory and practical hours (credit guideline from analysis 8.1, configurable).

Entries repeat every week between the term's start and end dates. Public holidays are out of scope.

**Coverage (FR-18)**: for each course offered this term, scheduled hours compared with required hours. The editor lists unscheduled and partly scheduled courses. Submission is allowed with coverage gaps, but the committee sees them.

Every clash message names both sessions in plain words, for example: "Room clash: Lecture Theatre 2 is already used by CMP 301 (Mon 10:00 to 12:00)." Clashes show an icon and text as well as red, so colour is never the only signal.

**Room picker**: when placing a session the officer sees every room with capacity, type, facilities, whether it is free at that time and whether it belongs to the department. Free and suitable rooms are listed first. This is guidance only (analysis objective 3).

## 10. Settings (analysis 8.3: configurable, not hard-coded)

Stored in `settings`, editable by admin. Sample values, labelled as samples in the UI and docs:

- Teaching days Monday to Friday (Saturday available but off)
- Day 08:00 to 18:00, 30-minute grid steps
- Break: none by default (configurable list)
- Friday prayer block 12:30 to 14:00 (sample, to be confirmed by faculty)
- Credit guideline: 1 unit = 1 hour (3 hours if fully practical), 2 units = 2 hours, 3 units = 3 hours (2 theory + 1 practical)
- Reminder offsets 30 and 10 minutes
- Official email domain `alhikmah.edu.ng`
- Email mode (see section 12)
- Demo accounts panel on or off

## 11. Workflow and versions (FR-19 to FR-22, FR-27, FR-28)

```
draft --submit (no hard clashes)--> submitted --approve--> approved --publish--> published
                                        |                                          |
                                        +--reject (comments required)--> rejected   +--(next publish)--> superseded
rejected or published --"Create revision"--> new draft (copy of all entries, version_no + 1)
```

- Only drafts can be edited. The server rejects any edit to a non-draft version.
- Only `approved` can be published, and the server enforces it (FR-21).
- One committee decision is enough to approve or reject. (Builder's call, see section 16.)
- Publishing marks the previous published version of that term `superseded`, then compares old and new entries per lecturer (`lib/diff.js`) and queues one email per affected lecturer: "published" for first publication, "changed" with a list of added, moved and removed sessions for revisions.
- Old versions stay viewable read-only, and any two versions can be compared (resolves analysis 17.3 item 20).
- Every submit, decision, publish and revision is written to `audit_log`.

## 12. Notifications and email (FR-26, FR-27, FR-28, NFR-15)

- Cron runs every minute. Using Lagos time it finds published entries in the current term, for today's weekday, that start exactly 30 or 10 minutes from now (within the current minute). It inserts a `notifications` row per lecturer (the unique key stops duplicates), then sends.
- Email content: course code and title, day, start and end time, venue, groups.
- **Email mode setting**, to keep real people safe:
  - `outbox`: nothing leaves the system. Emails are recorded and shown on the Outbox page. This is the safe demo mode.
  - `redirect` (default when the email key is set, so FR-26 "shall send" is true on the live site): emails really send, but every one goes to one demo inbox address (set by us), with the intended recipient shown in the subject.
  - `live`: send to the real recipient. Only for a real deployment with real data. Not used in this project.
- Sending uses the Resend HTTP API with a key held as a Worker secret (`RESEND_API_KEY`). If the key is missing the system falls back to outbox mode and says so on the Outbox page.
- Sender: until a university domain is verified with Resend, mail goes from Resend's test sender, which can only deliver to the Resend account owner's own address. That fits redirect mode exactly.
- Failed sends are retried up to 3 times by the cron and the status is shown in the outbox (analysis risk: email delivery failure).

## 13. Screens

**Public (no login)**
1. Timetable (`index.html`): pick programme and level (default), or view by room or lecturer. Week grid on desktop, one day at a time on phones. Shows the published version number and date. Print-friendly stylesheet, so "Print / Save as PDF" replaces the old PDF.
2. Report a problem (form on the public timetable, can be opened from a specific session): programme, level, optional name, optional session, message. Lands in the issues inbox as "Student report (unverified)". Limit: 5 reports per hour from one network, enforced by the Worker. Resolves analysis 17.3 item 19.
3. Board (`board.html`): dark, departure-board style "Now and next" per room with a live clock. Refreshes every minute. Built for a lobby TV, and the showpiece screen of the demo.

**Auth**
4. Login with demo accounts panel. 5. Lecturer registration. 6. Email verification result.

**Lecturer**
7. My timetable: today's lectures with a countdown to the next one, my week grid, my courses (FR-25). 8. Profile. 9. Report an issue and see replies (FR-29), plus the emails sent to me.

**Staff (shown by role)**
10. Dashboard: current version and status, hard clash count, coverage percentage, room usage, recent activity.
11. Timetable editor: week grid for a draft with view by group, room or lecturer. Click an empty slot to add a session (course, then groups suggested from the course, lecturer suggested from allocations, duration suggested from the credit guideline, room picker). Click a session to edit or delete. Drag to move, with the clash check running while dragging. A side panel lists clashes, warnings and unscheduled courses; clicking one jumps to it.
12. Versions: list with status badges, history timeline, compare two versions, submit, publish, create revision.
13. Committee review: read-only grid with clash and coverage summary, approve or reject with comments.
14. Records: departments and programmes, courses (with allocations), lecturers, student groups, rooms (with department assignment for HODs). All built from one reusable table component (`table.js`): search, sort, add, edit, deactivate.
15. Outbox: every notification with status and a preview.
16. Issues inbox: all reports by source (lecturer, student, recorded by staff), reply, change status. Includes a "Record an issue" button so the officer can log a complaint brought in person by a course rep (FR-29 "report or record").
17. Settings, Users and roles, Audit log.

## 14. Visual direction

- Colours (from the university's own logo and website):
  - Brand: deep green around `#1F6B3A`
  - Text and dark surfaces: navy `#182847`
  - Background: warm off-white "paper"
  - Red only for clashes and errors
  - Crest accents (sampled from the official crest supplied by Hussein): crest green `#21A466` and crest light blue `#C0E4F3`, for highlights and soft panels. Crest green is too light for white text, so buttons use the deep green
  - Programme colours: blue (CMP), violet (SEN), magenta (CYB), teal (INS)
  - Board: near-black with amber type
- University crest: `public/img/crest.png`, cut out of Hussein's `logo.jpg` (1280 px source) with `docs/design/source/cutout-crest.py`. Used on login, public header, documents and deck. Footer on the live site: "FCET Group 1 student project".
- All colours, fonts and spacing live as CSS variables in `tokens.css`, so the Figma styles and the code use the same names.
- Final fonts, spacing scale and component look are settled in the Figma phase.

## 15. Sample data (realistic, all fictional people)

Generated by `scripts/make-seed.js` from readable lists, so it is easy to change and re-run.

- 2 departments, 4 programmes (CMP, SEN, CYB, INS), levels 100 to 400, so 16 student groups with populations between about 25 and 180.
- About 70 courses with believable codes and titles per programme and level (for example CMP 201 Computer Programming I, CYB 305 Digital Forensics, INS 207 Database Systems), plus general courses fixed by other faculties (GST, MTH, PHY, ENT) marked `is_general`. Some courses are shared across programmes.
- About 28 fictional lecturers with Nigerian names, staff IDs like `AUI/FCET/0412` and emails on the official domain. Emails are never sent to them (outbox or redirect mode only).
- 12 rooms: 9 lecture halls with sample capacities, plus Cybernetic Lab, Forensic Lab and iLab (names from the analysis). Room capacities are marked as samples.
- Term "2026/2027 First Semester".
- Three versions so every workflow state can be shown:
  - v1 published (complete, clash-free)
  - v2 rejected with committee comments
  - v3 draft containing a few deliberate clashes and gaps for the live demo
- One demo account per role, plus some lecturers already registered and one pending.

## 16. Decisions (reviewed with Hussein on 5 Dec 2026)

1. Hard clashes block saving outright rather than allowing an override. Room shortages are handled by adding an external room (rule 13).
2. One committee member's decision approves or rejects.
3. Students can send unverified problem reports from the public timetable (decided by Hussein: option B). Staff can also record issues on behalf of course reps.
4. Lecturer verification uses the approved staff ID list plus an email link.
5. Sample Friday prayer block 12:30 to 14:00, labelled as a sample.
6. Email sends for real in redirect mode (all mail to one demo inbox) whenever the key is set; outbox-only is the fallback. The Friday block (5) is a warning, not a hard clash.

## 17. Testing approach

- Unit tests with Node's built-in runner (`node --test`), no libraries: clash detection (every rule, edge cases like back-to-back sessions that touch but do not overlap), duration guideline, version diff.
- A manual test case list linked to every FR, run against the local server (`wrangler dev`) and then the deployed site. Results go into the Test report.
- Acceptance criteria from analysis 11.7 each map to at least one test.

## 18. Deliverables and where the diagrams go

| Deliverable | Contents |
|---|---|
| Planning document (rewrite) | Fix faculty name; budget aligned with the SRS feasibility section; corrected timeline; roles; risk register |
| SRS (rewrite of the analysis into a clean SRS) | Redrawn context diagram, DFD level 0 and 1, use case diagram, logical ERD, FRs, NFRs, traceability |
| Design report | Architecture, deployment, network, class, object, sequence (add session with clash check, approval, reminder), state (version lifecycle), activity (timetable preparation), physical DB schema and data dictionary, UI screens from Figma |
| Figma file | Design tokens, components, every screen, imported from the HTML screens via html.to.design and tidied |
| Code | This design |
| Test report | Unit test output plus manual cases with pass or fail |
| User guide | Per role, short, with screenshots |
| Deck | Whole SDLC story, live demo plan |

Diagrams are written as code (Mermaid or PlantUML) in `docs/diagrams/`, exported to SVG/PNG, and styled with the same palette.

## 19. Left to the builder

- Exact fonts, spacing and component styling (Figma phase).
- Exact sample names, capacities and course lists inside the realistic ranges above.
- Document format (Word or Google Docs) and team member names for the cover pages: ask Hussein when the documents phase starts.
- Whether the GitHub repo is public or private: ask Hussein before creating it.
