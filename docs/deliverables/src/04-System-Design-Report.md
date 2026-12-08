% System Design Report

{{TEAM_TABLE}}

{{CONTENTS}}

# 1. Introduction

This report explains the design of the FCET Lecture Timetable System and shows where each design decision appears in the application. The system helps staff prepare a draft, check clashes and coverage, obtain committee approval and publish a timetable for students and lecturers.

We used the Unified Modeling Language (UML) for three views of the system. The structural group contains the class, object, component and deployment diagrams. The behavioural group contains the use case, activity and statechart diagrams. The interaction group contains the sequence and collaboration diagrams.

We drew the diagrams in draw.io (diagrams.net). It is free, provides standard UML shapes, and keeps all nine diagrams on one shared canvas that opens from a link.

- [View the whole canvas (no sign-in)](https://viewer.diagrams.net/?highlight=0000ff&nav=1&lightbox=1&title=FCET%20UML%20diagrams#Uhttps%3A%2F%2Fraw.githubusercontent.com%2FAl-hussein31%2Ffcet-lecture-timetable-system%2Fmain%2Fdocs%2Fdiagrams%2Fuml%2Ffcet-uml.drawio)
- [Open the canvas in the draw.io editor](https://app.diagrams.net/#Uhttps%3A%2F%2Fraw.githubusercontent.com%2FAl-hussein31%2Ffcet-lecture-timetable-system%2Fmain%2Fdocs%2Fdiagrams%2Fuml%2Ffcet-uml.drawio)
- [View the source file on GitHub](https://github.com/Al-hussein31/fcet-lecture-timetable-system/blob/main/docs/diagrams/uml/fcet-uml.drawio)

| Diagram | Group | Figure | Section |
|---------|-------|--------|---------|
| Class | Structural | 2 | 2.1 |
| Object | Structural | 3 | 2.2 |
| Component | Structural | 4 | 2.3 |
| Deployment | Structural | 5 | 2.4 |
| Use case | Behavioural | 6 | 3.1 |
| Activity | Behavioural | 7 | 3.2 |
| Statechart | Behavioural | 8 | 3.3 |
| Sequence | Interaction | 9 | 4.1 |
| Collaboration | Interaction | 10 | 4.2 |

![Figure 1. Overview of the shared draw.io canvas.](docs/diagrams/uml/png/00-all-diagrams.png){height=2.95in}

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

# 2. Structural design

## 2.1 Class

![Figure 2. Timetable entities, relationships and shared modules.](docs/diagrams/uml/png/01-class.png){width=6.6in}

**What it shows**

A TimetableVersion owns its TimetableEntry records. Each entry is linked to a Course, a Room, one or more StudentGroups and an optional Lecturer. The diagram also connects versions to Approval records and shows how User, Session, Issue and Notification fit alongside the main timetable model. The entities describe responsibilities implemented through SQL records and JavaScript modules.

**Where it is used in our project**

- `db/schema.sql` defines `courses`, `lecturers`, `rooms` and `student_groups`. The `course_allocations` table links courses and lecturers for a term (FR-03 to FR-10).
- `src/routes/entries.js` writes `timetable_entries` and `entry_groups`. `src/routes/versions.js` stores version status in `timetable_versions` and committee decisions in `approvals` (FR-11 to FR-22).
- `toSession()` in `public/js/shared/expand.js` builds a session from linked records. `compareSessions()` in `public/js/shared/diff.js` identifies timetable changes, and `src/lib/sessions.js` links sign-ins to user accounts (FR-12, FR-27 to FR-28 and FR-30).

**Why we used it**

The class view guided the use of separate entry and group-link records so one lecture can serve several groups. It also guided version-scoped editing and a shared expanded session shape for display, checks and comparison.

**How to read it**

- The filled diamond marks composition. An entry belongs to its timetable version.
- Multiplicities such as `0..1` and `1..*` mean zero or one and one or more. A dashed arrow points to a dependency.

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

## 2.2 Object

![Figure 3. A seeded CMP 307 lecture and its linked records.](docs/diagrams/uml/png/02-object.png){width=6.6in}

**What it shows**

Published version `v1` contains entry `e1032`, a CMP 307 theory session on Tuesday from 13:00 to 15:00. It links lecturer record `l07`, Lecture Hall C and the CMP 300L student group.

**Where it is used in our project**

- `db/seed.sql` supplies `v1`, `e1032`, course `c-cmp307`, room `r06` and the `entry_groups` link to `cmp-300` (FR-12).
- `loadEntries()` and `sessionsOf()` in `src/lib/store.js` assemble entry and group data. `src/routes/public.js` serves the published sessions through `GET /api/public/timetable` for `public/index.html` (FR-23).

**Why we used it**

A seeded entry gives us concrete values to follow from the SQL rows to the published timetable. It shows why a session needs its group links as well as the course, lecturer and room references.

**How to read it**

- An underlined `name : Class` identifies an instance. The lines inside its box show the stored or displayed values.
- A labelled link shows how two specific records connect. For example, `entry_groups` connects `e1032` to `cmp-300`.

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

## 2.3 Component

![Figure 4. Browser, Worker, database and email components.](docs/diagrams/uml/png/03-component.png){width=6.6in}

**What it shows**

Browser pages call the Worker router through the API client. The router delegates to handlers that use the shared rules and libraries. The D1 binding connects the Worker to its database. The scheduled job uses the same data and delivery libraries as the application routes.

**Where it is used in our project**

- `public/js/api.js` sends JSON requests from page modules under `public/js/pages/` to `src/index.js`, which selects handlers under `src/routes/` (FR-11 to FR-30).
- `checkSessions()` in `public/js/shared/clash.js` supports editor previews in `public/js/pages/admin-timetable.js` and server-side checks in `src/routes/entries.js` and `src/routes/versions.js` (FR-14 to FR-19).
- `src/lib/store.js` reads the D1 tables defined in `db/schema.sql`. `runJob()` in `src/cron.js` queues reminders, and `deliverPending()` in `src/lib/email.js` handles outbox or configured Resend delivery (FR-26 to FR-28).

**Why we used it**

The component view helped place shared rules in one module and keep validation and writes in the Worker. It also isolates mail delivery so the application can queue and inspect notices in outbox mode.

**How to read it**

- A box marked `<<component>>` identifies a software part.
- A circle, or lollipop, represents a provided interface. An open socket represents a required interface. A dashed arrow shows a dependency such as an import.

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

## 2.4 Deployment

![Figure 5. Client devices and the Cloudflare deployment.](docs/diagrams/uml/png/04-deployment.png){width=6.6in}

**What it shows**

Staff, students and lecturers use a PC or phone, while a separate lobby display opens the board. Cloudflare Workers hosts the Worker bundle and static assets. The Worker uses the `DB` binding for the `lts` database, receives minute ticks from the Cron Trigger and can call Resend over HTTPS.

**Where it is used in our project**

- `wrangler.toml` configures the `ASSETS` and `DB` bindings, the timetable domain and the minute trigger. `fetch()` in `src/index.js` serves assets such as `public/board.html` and handles API requests (FR-23).
- `scheduled()` in `src/index.js` invokes `runJob()` in `src/cron.js`. `src/lib/email.js` sends to Resend only when delivery is configured. The pilot otherwise uses the outbox (FR-26 to FR-28).

**Why we used it**

This view identifies which settings must connect for the pilot to work. It guided separate checks for HTTP routes, database access and scheduled delivery.

**How to read it**

- Three-dimensional boxes represent deployment nodes. Named artifacts inside the Cloudflare environment show what runs or is served there.
- Labels on the paths identify the connection, such as HTTPS, the D1 binding or a scheduled invocation.

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

# 3. Behavioural design

## 3.1 Use case

![Figure 6. Actors and functional requirements.](docs/diagrams/uml/png/05-use-case.png){width=6.6in}

**What it shows**

The system boundary contains the actions available to the student or public user, lecturer, timetable officer, committee, HOD and administrator. The clock starts scheduled work, and the email service supports notification delivery. Requirement IDs connect these actions to the SRS.

**Where it is used in our project**

- `src/index.js` sets access for each route. `src/routes/records.js` maintains records and scopes HOD room assignment. `src/routes/entries.js` and `src/routes/versions.js` handle draft editing and review through pages such as `public/admin/timetable.html` and `public/admin/review.html` (FR-01 to FR-22).
- `src/routes/public.js` supplies the public timetable and board. `src/routes/auth.js` handles lecturer registration and activation, and `src/routes/me.js` serves `GET /api/me/timetable` for the lecturer views (FR-23 to FR-25).
- `src/cron.js` and `src/routes/versions.js` cover reminders and change notices. `src/routes/issues.js` handles staff issue review, while `src/index.js` and `src/lib/sessions.js` enforce signed-in access (FR-26 to FR-30).

**Why we used it**

Mapping actions to roles guided both navigation and route permissions. It gave us cases for public reads, committee-only decisions and lecturer-only access to personal records.

**How to read it**

- Actors sit outside the system boundary. Ovals inside it represent use cases.
- `<<include>>` marks required behaviour reused by a use case. `<<extend>>` adds optional behaviour when a condition is met.

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

## 3.2 Activity

![Figure 7. Draft preparation, review and publication workflow.](docs/diagrams/uml/png/06-activity.png){width=6.6in}

**What it shows**

The officer prepares the draft, the system validates entries, and the committee reviews the submission. A hard clash sends the officer back to correct the placement. Rejection sends the officer back with comments to create a revision. Publication makes the timetable available and queues notices.

**Where it is used in our project**

- `public/js/pages/admin-timetable.js` guides session entry and ranks rooms. `readEntry()` and `refuseClashes()` in `src/routes/entries.js` validate and check a placement (FR-11 to FR-18).
- `submit()` in `src/routes/versions.js` blocks hard clashes and records warnings and coverage gaps for review. The activity shows working toward complete coverage. The route also allows submission with coverage gaps (FR-18 to FR-20).
- `publish()` in `src/routes/versions.js` updates `timetable_versions` and queues affected lecturer notices in `notifications`. The scheduled job in `src/cron.js` also generates lecture reminders (FR-21 to FR-22 and FR-26 to FR-28).

**Why we used it**

The activity view guided the handoffs between editor, reviewer and publisher. It helped define cases for retry after a clash, correction after rejection and delivery after publication.

**How to read it**

- Swimlanes identify who performs each action. Diamonds show decisions, with bracketed labels on the outgoing paths.
- A thick bar forks the flow into publication outputs that can proceed independently.

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

## 3.3 Statechart

![Figure 8. States and allowed transitions for a timetable version.](docs/diagrams/uml/png/07-statechart.png){width=6.6in}

**What it shows**

A version moves from Draft to Submitted and then to Approved or Rejected. An Approved version can become Published. Publication of another version in the same term changes the previous Published version to Superseded. A revision creates a separate Draft and keeps the source version in history.

**Where it is used in our project**

- `timetable_versions.status` in `db/schema.sql` defines the six stored states. `draftVersion()` in `src/routes/entries.js` allows edits only in Draft (FR-11).
- `submit()`, `approve()`, `reject()` and `publish()` in `src/routes/versions.js` enforce allowed transitions. `revise()` copies a published, rejected or superseded version and records its source in `based_on_id` (FR-19 to FR-22 and FR-27 to FR-28).
- `tests/worker-versions.test.js` checks refusal of invalid transitions, committee decisions, supersession and the new draft copy.

**Why we used it**

The statechart guided the rules that keep published versions stable and preserve committee decisions. It also gave us explicit cases for blocking publication before approval and rejecting review outside Submitted.

**How to read it**

- Rounded boxes represent states. An arrow names the event that changes the state. A loop represents an action that leaves it unchanged.
- A guard in brackets must be true for the arrow to apply. The filled circle marks the start, and the bullseye marks an end for that version.

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

# 4. Interaction design

## 4.1 Sequence

![Figure 9. Add-session request, hard clash and successful save.](docs/diagrams/uml/png/08-sequence.png){height=4.8in}

**What it shows**

The officer submits a session from the editor. The API client sends the request, the Worker checks the role, and the handler loads the draft and runs the clash checker. A hard clash returns HTTP 409 before any insert. Otherwise D1 saves the entry, its group links and the audit row in one guarded batch.

**Where it is used in our project**

- `public/admin/timetable.html` loads `public/js/pages/admin-timetable.js`, which calls `api.post()` in `public/js/api.js` for `POST /api/versions/:id/entries`. `src/index.js` allows officers and admins to call `add()` in `src/routes/entries.js` (FR-11 to FR-13, FR-30).
- `add()` calls `loadEntries()` and checks the candidate with the rest of the version using `checkSessions()`. `saveEntryChange()` guards the batch that writes `timetable_entries`, `entry_groups` and `audit_log` (FR-14 to FR-17).
- The diagram labels success HTTP 201. The current router returns HTTP 200 with `{ok, id}`, as asserted by `tests/worker-versions.test.js`.

**Why we used it**

The sequence sets the order of validation and writes. It guided route tests for a clash with no saved entry and for a successful save with its groups and audit record.

**How to read it**

- Read messages from top to bottom along the dashed lifelines. Horizontal arrows show calls and returns.
- The `alt` frame shows the two paths. Read the one whose bracketed condition applies.

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

## 4.2 Collaboration

![Figure 10. Add-session messages shown on links between participants.](docs/diagrams/uml/png/09-collaboration.png){width=6.6in}

**What it shows**

The collaboration diagram shows the same add-session scenario as the sequence diagram, organised by links instead of time. It connects the officer, editor, API client, Worker router, entry handler, clash checker and D1. Each link carries the calls and replies exchanged by that pair.

**Where it is used in our project**

- The editor in `public/js/pages/admin-timetable.js` uses `public/js/api.js` to reach `POST /api/versions/:id/entries`. `src/index.js` dispatches that route to `add()` in `src/routes/entries.js` (FR-11 to FR-13, FR-30).
- The handler calls `checkSessions()` in `public/js/shared/clash.js` and writes to D1 only on the clear path. The database link carries the reads and the batch for `timetable_entries`, `entry_groups` and `audit_log` (FR-14 to FR-17).

**Why we used it**

This view helped check which participant owns each exchange. The editor uses the API to save, the shared checker evaluates rules, and the handler controls persistence.

**How to read it**

- A line is a link between two participants. Arrowheads beside message labels give the direction.
- Numbered labels give message order. The `a` labels follow the clash path and the `b` labels follow the successful save.

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

# 5. Data design

The logical ERD is in the Software Requirements Specification. Figure 11 shows the physical database schema.

D1 uses SQLite tables from `db/schema.sql`. Most keys are short text identifiers. Boolean values use integers, and weekday and time-of-day values use days 1 to 7 and minutes after midnight. Most application timestamps use Lagos time. Session and activation expiry timestamps use UTC ISO time. Deactivation retains academic records referenced by history. Allocation removal deletes the link because that table has no active flag.

![Figure 11. Physical database relationships at a glance.](docs/diagrams/out/08-db-schema.png){width=6.67in}

## 5.1 Data dictionary

The following tables describe every column in the SQL schema. PK means primary key, FK means foreign key, and a nullable value may be absent. A compound key spans the listed columns together. An application check can further restrict values permitted by the database.

### 5.1.1 `departments`

| Column | Type and constraints | Meaning |
|------------------------|-------------------------------|-----------------------------------------------|
| `id` | TEXT, PK | Internal record identifier. |
| `code` | TEXT, required, unique | Short reference code displayed in the application. |
| `name` | TEXT, required | Human-readable label. |
| `active` | INTEGER, required, default 1 | Retains inactive records while removing them from active selections. |

### 5.1.2 `programmes`

| Column | Type and constraints | Meaning |
|------------------------|-------------------------------|-----------------------------------------------|
| `id` | TEXT, PK | Internal record identifier. |
| `department_id` | TEXT, required, FK `departments.id` | Related academic department. |
| `code` | TEXT, required, unique | Short reference code displayed in the application. |
| `name` | TEXT, required | Human-readable label. |
| `active` | INTEGER, required, default 1 | Retains inactive records while removing them from active selections. |

### 5.1.3 `courses`

| Column | Type and constraints | Meaning |
|------------------------|-------------------------------|-----------------------------------------------|
| `id` | TEXT, PK | Internal record identifier. |
| `code` | TEXT, required, unique | Short reference code displayed in the application. |
| `title` | TEXT, required | Displayed title. |
| `credit_units` | INTEGER, required | Course credit units from 0 to 6. |
| `session_type` | TEXT, required | Theory, practical or mixed course classification. |
| `level` | INTEGER, required | Academic level, such as 100 or 400. |
| `semester` | INTEGER, required | Semester number, 1 or 2. |
| `theory_hours` | INTEGER, required, default 0 | Required theory hours per week. |
| `practical_hours` | INTEGER, required, default 0 | Required practical hours per week. |
| `max_students` | INTEGER, nullable | Expected course cap. The clash check otherwise totals the chosen groups. |
| `is_general` | INTEGER, required, default 0 | Marks a course arranged by another faculty. |
| `department_id` | TEXT, nullable, FK `departments.id` | Related academic department. |
| `active` | INTEGER, required, default 1 | Retains inactive records while removing them from active selections. |

### 5.1.4 `course_programmes`

| Column | Type and constraints | Meaning |
|------------------------|-------------------------------|-----------------------------------------------|
| `course_id` | TEXT, PK, FK `courses.id`, delete cascades | Related course. |
| `programme_id` | TEXT, PK, FK `programmes.id` | Related programme. |

Compound primary key on `course_id`, `programme_id`.

### 5.1.5 `lecturers`

| Column | Type and constraints | Meaning |
|------------------------|-------------------------------|-----------------------------------------------|
| `id` | TEXT, PK | Internal record identifier. |
| `staff_id` | TEXT, required, unique | University staff ID used for roster matching and lecturer sign-in. |
| `title` | TEXT, nullable | Professional title displayed with the lecturer's name. |
| `name` | TEXT, required | Human-readable label. |
| `email` | TEXT, required | University roster or account email address. |
| `department_id` | TEXT, nullable, FK `departments.id` | Related academic department. |
| `specialisation` | TEXT, nullable | Lecturer's area of expertise. |
| `on_sabbatical` | INTEGER, required, default 0 | Sabbatical flag for the lecturer. |
| `active` | INTEGER, required, default 1 | Retains inactive records while removing them from active selections. |

### 5.1.6 `terms`

| Column | Type and constraints | Meaning |
|------------------------|-------------------------------|-----------------------------------------------|
| `id` | TEXT, PK | Internal record identifier. |
| `name` | TEXT, required | Human-readable label. |
| `semester` | INTEGER, required | Semester number, 1 or 2. |
| `start_date` | TEXT, required | Inclusive opening date for weekly reminder eligibility. |
| `end_date` | TEXT, required | Inclusive closing date for weekly reminder eligibility. |
| `is_current` | INTEGER, required, default 0 | Identifies a term eligible for the current timetable. |

### 5.1.7 `course_allocations`

| Column | Type and constraints | Meaning |
|------------------------|-------------------------------|-----------------------------------------------|
| `id` | TEXT, PK | Internal record identifier. |
| `course_id` | TEXT, required, FK `courses.id` | Related course. |
| `lecturer_id` | TEXT, required, FK `lecturers.id` | Related approved lecturer record. |
| `term_id` | TEXT, required, FK `terms.id` | Term to which the record applies. |

Compound uniqueness on `course_id`, `lecturer_id`, `term_id`.

### 5.1.8 `student_groups`

| Column | Type and constraints | Meaning |
|------------------------|-------------------------------|-----------------------------------------------|
| `id` | TEXT, PK | Internal record identifier. |
| `programme_id` | TEXT, required, FK `programmes.id` | Related programme. |
| `level` | INTEGER, required | Academic level, such as 100 or 400. |
| `population` | INTEGER, required | Expected group population, zero or greater in SQL. |
| `label` | TEXT, required | Display label combining the programme and level. |
| `active` | INTEGER, required, default 1 | Retains inactive records while removing them from active selections. |

### 5.1.9 `rooms`

| Column | Type and constraints | Meaning |
|------------------------|-------------------------------|-----------------------------------------------|
| `id` | TEXT, PK | Internal record identifier. |
| `name` | TEXT, required | Human-readable label. |
| `capacity` | INTEGER, required | Positive number of seats. |
| `room_type` | TEXT, required | Hall or lab. |
| `facilities` | TEXT, nullable | Description of available equipment or facilities. |
| `department_id` | TEXT, nullable, FK `departments.id` | Department assigned to the room. Null means shared. |
| `is_external` | INTEGER, required, default 0 | Marks a venue borrowed from outside FCET. |
| `active` | INTEGER, required, default 1 | Retains inactive records while removing them from active selections. |

### 5.1.10 `users`

| Column | Type and constraints | Meaning |
|------------------------|-------------------------------|-----------------------------------------------|
| `id` | TEXT, PK | Internal record identifier. |
| `username` | TEXT, required, unique | Unique case-insensitive login identifier. |
| `display_name` | TEXT, required | Name shown in signed-in interfaces and workflow history. |
| `email` | TEXT, required | University roster or account email address. |
| `password_hash` | TEXT, required | Hex-encoded PBKDF2-SHA256 password hash. |
| `salt` | TEXT, required | Hex-encoded random 16-byte password salt. |
| `role` | TEXT, required | Admin, officer, HOD, committee or lecturer. |
| `lecturer_id` | TEXT, nullable, FK `lecturers.id` | Related approved lecturer record. |
| `department_id` | TEXT, nullable, FK `departments.id` | Department scope for an HOD account. |
| `status` | TEXT, required | Pending, active or disabled. |
| `email_verified_at` | TEXT, nullable | Timestamp when email activation succeeded. |
| `verify_token_hash` | TEXT, nullable | SHA-256 hash of the single-use activation token. |
| `verify_expires_at` | TEXT, nullable | UTC activation deadline. |
| `created_at` | TEXT, required | Timestamp when the row was created. |

### 5.1.11 `sessions`

| Column | Type and constraints | Meaning |
|------------------------|-------------------------------|-----------------------------------------------|
| `token_hash` | TEXT, PK | SHA-256 hash of the random session token. |
| `user_id` | TEXT, required, FK `users.id`, delete cascades | Account associated with the recorded action. |
| `expires_at` | TEXT, required | UTC expiry deadline for sign-in. |

### 5.1.12 `timetable_versions`

| Column | Type and constraints | Meaning |
|------------------------|-------------------------------|-----------------------------------------------|
| `id` | TEXT, PK | Internal record identifier. |
| `term_id` | TEXT, required, FK `terms.id` | Term to which the record applies. |
| `version_no` | INTEGER, required | Sequence number unique within the term. |
| `status` | TEXT, required | Draft, submitted, approved, rejected, published or superseded. |
| `based_on_id` | TEXT, nullable, FK `timetable_versions.id` | Previous version used as the source of a revision. |
| `created_by` | TEXT, nullable, FK `users.id` | Account that created the version. |
| `created_at` | TEXT, required | Timestamp when the row was created. |
| `submitted_at` | TEXT, nullable | Timestamp when the draft entered committee review. |
| `published_at` | TEXT, nullable | Timestamp when the approved version went public. |
| `note` | TEXT, nullable | Optional note attached to the version or entry. |

Compound uniqueness on `term_id`, `version_no`.

### 5.1.13 `timetable_entries`

| Column | Type and constraints | Meaning |
|------------------------|-------------------------------|-----------------------------------------------|
| `id` | TEXT, PK | Internal record identifier. |
| `version_id` | TEXT, required, FK `timetable_versions.id`, delete cascades | Related timetable version. |
| `course_id` | TEXT, required, FK `courses.id` | Related course. |
| `lecturer_id` | TEXT, nullable, FK `lecturers.id` | Assigned lecturer. External general sessions can have no FCET lecturer. |
| `room_id` | TEXT, required, FK `rooms.id` | Venue selected for the session. |
| `day` | INTEGER, required | Weekday from 1 (Monday) to 7 (Sunday). |
| `start_min` | INTEGER, required | Start time in minutes after midnight. |
| `end_min` | INTEGER, required | End time in minutes after midnight, greater than start time. |
| `kind` | TEXT, required | Theory or practical. |
| `is_fixed` | INTEGER, required, default 0 | Session is fixed by another faculty and locked for editing. |
| `note` | TEXT, nullable | Optional note attached to the version or entry. |

### 5.1.14 `entry_groups`

| Column | Type and constraints | Meaning |
|------------------------|-------------------------------|-----------------------------------------------|
| `entry_id` | TEXT, PK, FK `timetable_entries.id`, delete cascades | Session associated with this row. |
| `group_id` | TEXT, PK, FK `student_groups.id` | Student group that attends the session. |

Compound primary key on `entry_id`, `group_id`.

### 5.1.15 `approvals`

| Column | Type and constraints | Meaning |
|------------------------|-------------------------------|-----------------------------------------------|
| `id` | TEXT, PK | Internal record identifier. |
| `version_id` | TEXT, required, FK `timetable_versions.id` | Related timetable version. |
| `user_id` | TEXT, required, FK `users.id` | Account associated with the recorded action. |
| `decision` | TEXT, required | Committee decision, approved or rejected. |
| `comments` | TEXT, nullable | Committee feedback. The API requires a reason for rejection. |
| `decided_at` | TEXT, required | Timestamp at which the committee decision was recorded. |

### 5.1.16 `notifications`

| Column | Type and constraints | Meaning |
|------------------------|-------------------------------|-----------------------------------------------|
| `id` | TEXT, PK | Internal record identifier. |
| `lecturer_id` | TEXT, nullable, FK `lecturers.id` | Related approved lecturer record. |
| `kind` | TEXT, required | Reminder with an offset, published, changed or verify. |
| `entry_id` | TEXT, nullable | Session ID retained as text for reminder history. |
| `version_id` | TEXT, nullable | Publication or reminder version ID retained as text. |
| `for_date` | TEXT, nullable | Calendar date of the specific lecture occurrence. |
| `subject` | TEXT, required | Email subject line. |
| `body` | TEXT, required | Email text, including the relevant timetable or verification details. |
| `recipient` | TEXT, required | Intended email address. The delivery adapter can redirect it. |
| `scheduled_for` | TEXT, required | Timestamp at which the notification became due. |
| `sent_at` | TEXT, nullable | Timestamp of provider acceptance or local outbox processing. |
| `status` | TEXT, required | Queued, sent, outbox or failed. |
| `attempts` | INTEGER, required, default 0 | Number of recorded delivery attempts. |
| `error` | TEXT, nullable | Latest delivery error recorded for review. |

Compound uniqueness on `lecturer_id`, `entry_id`, `for_date`, `kind`.

### 5.1.17 `issues`

| Column | Type and constraints | Meaning |
|------------------------|-------------------------------|-----------------------------------------------|
| `id` | TEXT, PK | Internal record identifier. |
| `source` | TEXT, required | Lecturer, staff-recorded or unverified student report. |
| `user_id` | TEXT, nullable, FK `users.id` | Account associated with the recorded action. |
| `reporter_name` | TEXT, nullable | Optional name supplied with the report. |
| `reporter_programme` | TEXT, nullable | Programme code supplied with the report. |
| `reporter_level` | INTEGER, nullable | Academic level supplied with the report. |
| `entry_id` | TEXT, nullable | Optional session ID. A stale link can be recorded without a session. |
| `course_code` | TEXT, nullable | Course code resolved or supplied when the issue was recorded. |
| `message` | TEXT, required | Text describing the issue. |
| `status` | TEXT, required | Open, in review, resolved or dismissed. |
| `response` | TEXT, nullable | Staff reply to the issue. |
| `created_at` | TEXT, required | Timestamp when the row was created. |
| `ip_hash` | TEXT, nullable | SHA-256 of the reporting network address for rate limiting. |

### 5.1.18 `audit_log`

| Column | Type and constraints | Meaning |
|------------------------|-------------------------------|-----------------------------------------------|
| `id` | TEXT, PK | Internal record identifier. |
| `user_id` | TEXT, nullable | Optional acting account ID retained as text for audit history. |
| `action` | TEXT, required | Event label, such as version.publish. |
| `target` | TEXT, nullable | Human-readable record or workflow target. |
| `details` | TEXT, nullable | Additional event description. |
| `at` | TEXT, required | Timestamp of the audited action. |

### 5.1.19 `settings`

| Column | Type and constraints | Meaning |
|------------------------|-------------------------------|-----------------------------------------------|
| `key` | TEXT, PK | Setting name used by the Worker or browser. |
| `value` | TEXT, required | JSON-encoded setting value. |

## 5.2 Indexes and integrity

Non-unique indexes cover sessions by user, entries by version, notifications by status, issues by IP hash and creation time, and audit records by time. The compound keys on programme-course and entry-group links prevent duplicate memberships. The Worker validates domain rules beyond SQL checks, including authorised room ownership, teaching hours, referenced active records and permitted state changes. Restrict production database and export access to the operating team.

# 6. API summary

The API uses JSON fields and responses. Errors contain a plain-English `error` field, and use statuses such as 400 for invalid input, 401 for missing sign-in, 403 for disallowed access, 404 for missing records, 409 for clashes or invalid workflow transitions, 410 for expired activation and 429 for excess student reports.

| Area | Representative routes | Access and behaviour |
|------|-----------------------|----------------------|
| Public | GET /api/public/meta, /timetable and /board, POST /api/public/issues | Anonymous published reads and rate-limited reports. Empty schedule before the first publication. |
| Account | POST /api/auth/login, /logout, /register and /verify, GET /api/auth/me | Sign-in and registration lifecycle. Pending or disabled accounts have no personal access. |
| Lecturer | GET /api/me/timetable and /notifications, GET and POST /api/me/issues | Current lecturer's own records. |
| Records | GET and POST /api/courses and other record collections, PUT and DELETE on record IDs | Staff reads, officer/admin maintenance. Department room assignment has its own scoped route. |
| Draft | GET /api/versions/:id/check, POST /api/versions/:id/entries, PUT and DELETE on entry IDs | Staff checks, draft changes by officer/admin. |
| Workflow | POST /api/versions/:id/submit, /approve, /reject, /publish and /revise | Committee decides. Officer/admin submits, publishes and revises. |
| Operations | /api/issues, /api/notifications, /api/settings, /api/users, /api/audit | Issues, outbox, configuration, accounts and audit use their respective staff permissions. |

[API contract](https://github.com/Al-hussein31/fcet-lecture-timetable-system/blob/main/docs/api-contract.md).

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

# 7. Security design

- Passwords use PBKDF2-SHA256 with 100,000 iterations and a fresh 16-byte salt. The application keeps the salt and derived hash.
- A 32-byte random session token is transmitted in an `HttpOnly; Secure; SameSite=Lax` cookie. The database stores its SHA-256 hash and eight-hour expiry. Logout revokes the session. Disabled accounts lose access.
- Registration matches the staff ID and official mailbox on the roster. It creates a pending account and queues a single-use activation link with a 24-hour expiry. The activation transaction checks the pending account and token again.
- API writes must use JSON. The router enforces roles for every protected route. The HOD room route and lecturer routes also enforce resource scope. SQL binds values and uses allowlisted record fields.
- Public issue reports are marked unverified. The Worker limits reports per network using a stored IP hash. Audit entries tie workflow mutations to a user and timestamp.
- Demo email uses outbox or configured redirect. Staff previews and production configuration should be restricted to their authorised operators.

# 8. User interface design (Figma)

The visual system uses navy `#182847` for text and headers, deep green `#1F6B3A` for buttons, crest green `#21A466` and blue `#C0E4F3` for accents, and warm paper `#F7F4EC`. Instrument Sans supports reading, and JetBrains Mono aligns times and identifiers. Programme cards have distinct colour treatments. Clash and warning indicators use visible labels and icons. The display board uses amber on near-black.

The week grid supports desktop reading, the mobile display focuses on one day, and the print stylesheet gives students a printable published view. The officer uses a ranked room picker and dedicated checks panel. Committee review keeps the submitted grid read-only and exposes the approval controls.

![Figure 12. Published timetable, desktop prototype.](docs/design/screens/public-timetable-1440.png){width=6.65in}

The Figma screens and prototype support the UML design by showing how people use the workflows on screen. The Figma design file contains the token library, components, key screens and clickable flows. The FigJam board holds 18 analysis and design diagrams. Figma files are private drafts and may require access. [Figma design](https://www.figma.com/design/kq0bWpFk5lS7kJkH5Kk4W4) and [FigJam diagrams](https://www.figma.com/board/zzLV7rpQFw7jciyKxHex2G).

![Figure 13. Timetable editor, mobile prototype.](docs/design/screens/staff-timetable-390.png){height=4.8in}

![Figure 14. Committee review screen and decision controls.](docs/design/screens/staff-review-1440.png){width=6in}

# 9. Design traceability

| Requirements | Scope | UML diagrams |
|--------------|-------|--------------|
| FR-01 to FR-10 | Records, allocations and room selection | Use case (6), class (2) and object (3) |
| FR-11 to FR-18 | Draft entries, clashes, warnings and coverage | Class (2), activity (7), statechart (8), sequence (9) and collaboration (10) |
| FR-19 to FR-22 | Submission, committee review and publication | Use case (6), activity (7) and statechart (8) |
| FR-23 to FR-25 | Public timetable and board, lecturer accounts and personal views | Object (3), component (4), deployment (5) and use case (6) |
| FR-26 to FR-28 | Reminders, revision, comparison and change notices | Class (2), component (4), deployment (5), use case (6), activity (7) and statechart (8) |
| FR-29 | Issue reporting and staff review | Class (2) and use case (6) |
| FR-30 | Authentication, roles and access scope | Class (2), use case (6), sequence (9) and collaboration (10) |
