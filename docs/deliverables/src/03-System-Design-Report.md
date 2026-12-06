% System Design Report

{{TEAM_TABLE}}

{{CONTENTS}}

# 1. Architecture

The system uses browser pages served as Cloudflare Static Assets, a plain JavaScript Worker and a Cloudflare D1 database. The public, lecturer and staff views reuse the same visual components and API client. An independent minute trigger invokes the same Worker for reminders.

| Layer | Design responsibility |
|-------|-----------------------|
| Browser | `public/` supplies the timetable, board, forms and role workspaces. `public/js/api.js` handles JSON responses and expired sign-in. |
| Shared modules | `public/js/shared/` supplies time, room ranking, expansion and clash rules. The editor previews clashes and the Worker repeats the check. |
| Worker | `src/index.js` routes requests, checks roles and delegates to auth, public, records, entries, versions, issues, admin and notification handlers. |
| Data | `src/lib/store.js` loads records and expands sessions. D1 stores the schema and preserves history. Batches keep related writes and audit entries consistent. |
| Notifications | `src/cron.js` finds due reminders and `src/lib/email.js` queues or delivers notifications safely. |

![Figure 1. Browser, Worker, data and email components.](docs/diagrams/out/16-architecture.png){width=6.65in}

# 2. Deployment and network

The pilot is deployed at [https://fcet-timetable.husseinyahaya640.workers.dev](https://fcet-timetable.husseinyahaya640.workers.dev). The Worker serves Static Assets, uses the DB binding for the D1 database named lts, and has a minute schedule in the project configuration. The deployment diagram shows the environment boundaries. On 6 December 2026, the home page, sign-in page, public metadata, officer sign-in and officer dashboard responded in a live smoke check. Email delivery remains in outbox mode because no email service key is set. Redirect email requires the Worker secrets RESEND_API_KEY and DEMO_INBOX. Sessions rely on random stored token hashes, so no session signing secret is required.

![Figure 2. Cloudflare deployment topology for the live pilot.](docs/diagrams/out/17-deployment.png){width=6.55in}

Campus computers, the lobby display and mobile devices access the site over HTTPS. D1 is reached through the Worker binding. The outgoing provider request uses HTTPS when email delivery is configured. The network view shows the trust boundaries. The smoke check confirms selected routes responded on 6 December; it does not establish an availability commitment or full operational readiness.

![Figure 3. Network paths and database boundary for the pilot.](docs/diagrams/out/18-network.png){height=7.15in}

The early release uses the configured D1 binding and fictional pilot data. The live check covered the specified public and officer routes. Full role acceptance, scheduled reminder timing, live email, backup export and restore remain release checks. The database schema reset script is for a fresh or disposable database. Use reviewed migrations and restore procedures once persistent faculty data exists.

# 3. Domain and interaction design

## 3.1 Class and object views

Classes describe domain responsibilities and relationships for the design. The implementation uses JavaScript modules and SQL records. The object diagram shows how one version, course, lecturer, room and student group connect through a timetable entry.

![Figure 4. Conceptual class diagram.](docs/diagrams/out/09-class.png){width=6.65in}

![Figure 5. Example timetable objects and links.](docs/diagrams/out/10-object.png){width=6.6in}

## 3.2 Add a session with clash checking

An officer chooses a course, groups, lecturer, time and room. The editor suggests a duration and rooms and previews checks. On save, the Worker validates the request and compares overlapping entries in the same version. A hard clash returns 409. A warning remains visible and can be accepted. Guarded writes recheck draft state and concurrent changes, and save the entry, group links and audit record as a batch.

![Figure 6. Add-session sequence and clash handling.](docs/diagrams/out/11-seq-add-session.png){width=6.65in}

## 3.3 Submit, approve and publish

The officer submits a draft with no remaining hard clashes. One authorised committee member decides. A rejection requires comments and is retained in history. The officer can create a revision for correction. Publication changes the approved version and old same-term publication together with audit and queued notifications. The public views then read the new published version.

![Figure 7. Submission, committee decision and publication sequence.](docs/diagrams/out/12-seq-approval.png){width=6.65in}

## 3.4 Generate reminders and change notices

Each scheduled run computes the Lagos time, finds published lectures in the current term and applies the configured 30- and 10-minute offsets. A unique reminder key covers lecturer, entry, lecture date and kind. The delivery adapter records outbox messages or sends through Resend using a notification-specific idempotency key, and records failures with up to three delivery attempts. Publication queues a first-publication notice or a per-lecturer change summary based on the version diff, including group reassignments.

![Figure 8. Reminder scheduling and delivery sequence.](docs/diagrams/out/13-seq-reminder.png){width=6.65in}

## 3.5 Version state and preparation activity

Permitted transitions run from draft through submit, approve and publish. Rejection stops the submitted version. Republishing supersedes the old publication in the same term. Revisions copy entries and groups into a separate draft, leaving earlier versions readable. The physical implementation can also copy a superseded version.

![Figure 9. Timetable version state diagram.](docs/diagrams/out/14-state-version.png){height=6.8in}

The preparation activity shows the path to complete coverage. The implementation also permits submission with coverage gaps so the committee can make an informed decision. External fixed entries stay locked in the editor and Worker.

![Figure 10. Timetable preparation and approval activity.](docs/diagrams/out/15-activity-prepare.png){height=8.5in}

# 4. Physical database design

D1 uses SQLite tables from `db/schema.sql`. Most keys are short text identifiers. Boolean values use integers, and weekday and time-of-day values use days 1 to 7 and minutes after midnight. Most application timestamps use Lagos time. Session and activation expiry timestamps use UTC ISO time. Deactivation retains academic records referenced by history. Allocation removal deletes the link because that table has no active flag.

![Figure 11. Physical database relationships at a glance.](docs/diagrams/out/08-db-schema.png){width=6.67in}

## 4.1 Data dictionary

The following tables describe every column in the SQL schema. PK means primary key, FK means foreign key, and a nullable value may be absent. A compound key spans the listed columns together. An application check can further restrict values permitted by the database.

### 4.1.1 `departments`

| Column | Type and constraints | Meaning |
|------------------------|-------------------------------|-----------------------------------------------|
| `id` | TEXT, PK | Internal record identifier. |
| `code` | TEXT, required, unique | Short reference code displayed in the application. |
| `name` | TEXT, required | Human-readable label. |
| `active` | INTEGER, required, default 1 | Retains inactive records while removing them from active selections. |

### 4.1.2 `programmes`

| Column | Type and constraints | Meaning |
|------------------------|-------------------------------|-----------------------------------------------|
| `id` | TEXT, PK | Internal record identifier. |
| `department_id` | TEXT, required, FK `departments.id` | Related academic department. |
| `code` | TEXT, required, unique | Short reference code displayed in the application. |
| `name` | TEXT, required | Human-readable label. |
| `active` | INTEGER, required, default 1 | Retains inactive records while removing them from active selections. |

### 4.1.3 `courses`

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

### 4.1.4 `course_programmes`

| Column | Type and constraints | Meaning |
|------------------------|-------------------------------|-----------------------------------------------|
| `course_id` | TEXT, PK, FK `courses.id`, delete cascades | Related course. |
| `programme_id` | TEXT, PK, FK `programmes.id` | Related programme. |

Compound primary key on `course_id`, `programme_id`.

### 4.1.5 `lecturers`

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

### 4.1.6 `terms`

| Column | Type and constraints | Meaning |
|------------------------|-------------------------------|-----------------------------------------------|
| `id` | TEXT, PK | Internal record identifier. |
| `name` | TEXT, required | Human-readable label. |
| `semester` | INTEGER, required | Semester number, 1 or 2. |
| `start_date` | TEXT, required | Inclusive opening date for weekly reminder eligibility. |
| `end_date` | TEXT, required | Inclusive closing date for weekly reminder eligibility. |
| `is_current` | INTEGER, required, default 0 | Identifies a term eligible for the current timetable. |

### 4.1.7 `course_allocations`

| Column | Type and constraints | Meaning |
|------------------------|-------------------------------|-----------------------------------------------|
| `id` | TEXT, PK | Internal record identifier. |
| `course_id` | TEXT, required, FK `courses.id` | Related course. |
| `lecturer_id` | TEXT, required, FK `lecturers.id` | Related approved lecturer record. |
| `term_id` | TEXT, required, FK `terms.id` | Term to which the record applies. |

Compound uniqueness on `course_id`, `lecturer_id`, `term_id`.

### 4.1.8 `student_groups`

| Column | Type and constraints | Meaning |
|------------------------|-------------------------------|-----------------------------------------------|
| `id` | TEXT, PK | Internal record identifier. |
| `programme_id` | TEXT, required, FK `programmes.id` | Related programme. |
| `level` | INTEGER, required | Academic level, such as 100 or 400. |
| `population` | INTEGER, required | Expected group population, zero or greater in SQL. |
| `label` | TEXT, required | Display label combining the programme and level. |
| `active` | INTEGER, required, default 1 | Retains inactive records while removing them from active selections. |

### 4.1.9 `rooms`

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

### 4.1.10 `users`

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

### 4.1.11 `sessions`

| Column | Type and constraints | Meaning |
|------------------------|-------------------------------|-----------------------------------------------|
| `token_hash` | TEXT, PK | SHA-256 hash of the random session token. |
| `user_id` | TEXT, required, FK `users.id`, delete cascades | Account associated with the recorded action. |
| `expires_at` | TEXT, required | UTC expiry deadline for sign-in. |

### 4.1.12 `timetable_versions`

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

### 4.1.13 `timetable_entries`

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

### 4.1.14 `entry_groups`

| Column | Type and constraints | Meaning |
|------------------------|-------------------------------|-----------------------------------------------|
| `entry_id` | TEXT, PK, FK `timetable_entries.id`, delete cascades | Session associated with this row. |
| `group_id` | TEXT, PK, FK `student_groups.id` | Student group that attends the session. |

Compound primary key on `entry_id`, `group_id`.

### 4.1.15 `approvals`

| Column | Type and constraints | Meaning |
|------------------------|-------------------------------|-----------------------------------------------|
| `id` | TEXT, PK | Internal record identifier. |
| `version_id` | TEXT, required, FK `timetable_versions.id` | Related timetable version. |
| `user_id` | TEXT, required, FK `users.id` | Account associated with the recorded action. |
| `decision` | TEXT, required | Committee decision, approved or rejected. |
| `comments` | TEXT, nullable | Committee feedback. The API requires a reason for rejection. |
| `decided_at` | TEXT, required | Timestamp at which the committee decision was recorded. |

### 4.1.16 `notifications`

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

### 4.1.17 `issues`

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

### 4.1.18 `audit_log`

| Column | Type and constraints | Meaning |
|------------------------|-------------------------------|-----------------------------------------------|
| `id` | TEXT, PK | Internal record identifier. |
| `user_id` | TEXT, nullable | Optional acting account ID retained as text for audit history. |
| `action` | TEXT, required | Event label, such as version.publish. |
| `target` | TEXT, nullable | Human-readable record or workflow target. |
| `details` | TEXT, nullable | Additional event description. |
| `at` | TEXT, required | Timestamp of the audited action. |

### 4.1.19 `settings`

| Column | Type and constraints | Meaning |
|------------------------|-------------------------------|-----------------------------------------------|
| `key` | TEXT, PK | Setting name used by the Worker or browser. |
| `value` | TEXT, required | JSON-encoded setting value. |

## 4.2 Indexes and integrity

Non-unique indexes cover sessions by user, entries by version, notifications by status, issues by IP hash and creation time, and audit records by time. The compound keys on programme-course and entry-group links prevent duplicate memberships. The Worker validates domain rules beyond SQL checks, including authorised room ownership, teaching hours, referenced active records and permitted state changes. Restrict production database and export access to the operating team.

# 5. API summary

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

[API contract](https://github.com/Al-hussein31/fcet-lecture-timetable-system/blob/feature/documents/docs/api-contract.md).

# 6. Security design

- Passwords use PBKDF2-SHA256 with 100,000 iterations and a fresh 16-byte salt. The application keeps the salt and derived hash.
- A 32-byte random session token is transmitted in an `HttpOnly; Secure; SameSite=Lax` cookie. The database stores its SHA-256 hash and eight-hour expiry. Logout revokes the session. Disabled accounts lose access.
- Registration matches the staff ID and official mailbox on the roster. It creates a pending account and queues a single-use activation link with a 24-hour expiry. The activation transaction checks the pending account and token again.
- API writes must use JSON. The router enforces roles for every protected route. The HOD room route and lecturer routes also enforce resource scope. SQL binds values and uses allowlisted record fields.
- Public issue reports are marked unverified. The Worker limits reports per network using a stored IP hash. Audit entries tie workflow mutations to a user and timestamp.
- Demo email uses outbox or configured redirect. Staff previews and production configuration should be restricted to their authorised operators.

# 7. User interface design

The visual system uses navy `#182847` for text and headers, deep green `#1F6B3A` for buttons, crest green `#21A466` and blue `#C0E4F3` for accents, and warm paper `#F7F4EC`. Instrument Sans supports reading, and JetBrains Mono aligns times and identifiers. Programme cards have distinct colour treatments. Clash and warning indicators use visible labels and icons. The display board uses amber on near-black.

The week grid supports desktop reading, the mobile display focuses on one day, and the print stylesheet gives students a printable published view. The officer uses a ranked room picker and dedicated checks panel. Committee review keeps the submitted grid read-only and exposes the approval controls.

![Figure 12. Published timetable, desktop prototype.](docs/design/screens/public-timetable-1440.png){width=6.65in}

![Figure 13. Timetable editor, mobile prototype.](docs/design/screens/staff-timetable-390.png){height=6.6in}

![Figure 14. Committee review screen and decision controls.](docs/design/screens/staff-review-1440.png){width=6.65in}

The Figma design file contains the token library, components, key screens and clickable flows. The FigJam board holds 18 analysis and design diagrams. Repository Mermaid sources and the physical SQL schema provide the editable technical references. Figma files are private drafts and may require access. [Figma design](https://www.figma.com/design/kq0bWpFk5lS7kJkH5Kk4W4) and [FigJam diagrams](https://www.figma.com/board/zzLV7rpQFw7jciyKxHex2G).
