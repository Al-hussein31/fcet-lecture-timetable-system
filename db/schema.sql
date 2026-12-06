-- schema.sql
--
-- What it is: every table of the Lecture Timetable Management System, for Cloudflare D1
-- (which is SQLite). Run it once on an empty database, then load db/seed.sql:
--   npm run db:reset
--
-- Conventions:
--   ids are short TEXT values ("v3", "r02", "e3001") so they read well in the demo and in logs.
--   Times of day are minutes from midnight (600 = 10:00), so "do two sessions overlap" is simple
--   arithmetic. Days are 1 (Monday) to 7 (Sunday). Timestamps are Lagos time, "YYYY-MM-DDTHH:MM",
--   except sessions.expires_at and users.verify_expires_at, which are UTC ISO strings for maths.
--   true/false is stored as 1/0. Records are never deleted, only made inactive (active = 0), so
--   old timetable versions still show the course and room they used.
--
-- Used by: the Worker (src/), scripts/make-seed.js, tests/db.test.js
-- Implements: spec section 8 (data model), NFR-07 (valid links between records), NFR-11 (audit).

DROP TABLE IF EXISTS audit_log;
DROP TABLE IF EXISTS issues;
DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS sessions;
DROP TABLE IF EXISTS approvals;
DROP TABLE IF EXISTS entry_groups;
DROP TABLE IF EXISTS timetable_entries;
DROP TABLE IF EXISTS timetable_versions;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS rooms;
DROP TABLE IF EXISTS student_groups;
DROP TABLE IF EXISTS course_allocations;
DROP TABLE IF EXISTS terms;
DROP TABLE IF EXISTS lecturers;
DROP TABLE IF EXISTS course_programmes;
DROP TABLE IF EXISTS courses;
DROP TABLE IF EXISTS programmes;
DROP TABLE IF EXISTS departments;
DROP TABLE IF EXISTS settings;

-- Academic structure (FR-01, FR-02) ------------------------------------------------------

CREATE TABLE departments (
  id     TEXT PRIMARY KEY,
  code   TEXT NOT NULL UNIQUE,
  name   TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE programmes (
  id            TEXT PRIMARY KEY,
  department_id TEXT NOT NULL REFERENCES departments(id),
  code          TEXT NOT NULL UNIQUE,          -- CMP, SEN, CYB, INS: also the card colour
  name          TEXT NOT NULL,
  active        INTEGER NOT NULL DEFAULT 1
);

-- Courses (FR-03, FR-04) -----------------------------------------------------------------

CREATE TABLE courses (
  id              TEXT PRIMARY KEY,
  code            TEXT NOT NULL UNIQUE,        -- "CMP 301"
  title           TEXT NOT NULL,
  credit_units    INTEGER NOT NULL CHECK (credit_units BETWEEN 0 AND 6),
  session_type    TEXT NOT NULL CHECK (session_type IN ('theory', 'practical', 'mixed')),
  level           INTEGER NOT NULL,            -- 100 to 400
  semester        INTEGER NOT NULL CHECK (semester IN (1, 2)),
  theory_hours    INTEGER NOT NULL DEFAULT 0,  -- per week
  practical_hours INTEGER NOT NULL DEFAULT 0,  -- per week
  max_students    INTEGER,                     -- optional cap; otherwise group sizes count
  is_general      INTEGER NOT NULL DEFAULT 0,  -- run or fixed by another faculty (GST, MTH)
  department_id   TEXT REFERENCES departments(id),
  active          INTEGER NOT NULL DEFAULT 1
);

-- One course can serve several programmes (shared courses, analysis 17.3 item 13).
CREATE TABLE course_programmes (
  course_id    TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  programme_id TEXT NOT NULL REFERENCES programmes(id),
  PRIMARY KEY (course_id, programme_id)
);

-- People and teaching load (FR-05, FR-06) ------------------------------------------------

CREATE TABLE lecturers (
  id             TEXT PRIMARY KEY,
  staff_id       TEXT NOT NULL UNIQUE,         -- "AUI/FCET/0102": the approved staff ID list
  title          TEXT,
  name           TEXT NOT NULL,
  email          TEXT NOT NULL,
  department_id  TEXT REFERENCES departments(id),
  specialisation TEXT,
  on_sabbatical  INTEGER NOT NULL DEFAULT 0,
  active         INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE terms (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,                    -- "2026/2027 First Semester"
  semester   INTEGER NOT NULL CHECK (semester IN (1, 2)),
  start_date TEXT NOT NULL,                    -- "2026-09-07"
  end_date   TEXT NOT NULL,
  is_current INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE course_allocations (
  id          TEXT PRIMARY KEY,
  course_id   TEXT NOT NULL REFERENCES courses(id),
  lecturer_id TEXT NOT NULL REFERENCES lecturers(id),
  term_id     TEXT NOT NULL REFERENCES terms(id),
  UNIQUE (course_id, lecturer_id, term_id)
);

CREATE TABLE student_groups (
  id           TEXT PRIMARY KEY,
  programme_id TEXT NOT NULL REFERENCES programmes(id),
  level        INTEGER NOT NULL,
  population   INTEGER NOT NULL CHECK (population >= 0),
  label        TEXT NOT NULL,                  -- "SEN 300L"
  active       INTEGER NOT NULL DEFAULT 1
);

-- Rooms (FR-07 to FR-10). department_id is the HOD's allocation (FR-09); null = shared.
CREATE TABLE rooms (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  capacity      INTEGER NOT NULL CHECK (capacity > 0),
  room_type     TEXT NOT NULL CHECK (room_type IN ('hall', 'lab')),
  facilities    TEXT,
  department_id TEXT REFERENCES departments(id),
  is_external   INTEGER NOT NULL DEFAULT 0,    -- borrowed from another faculty (rule 13)
  active        INTEGER NOT NULL DEFAULT 1
);

-- Accounts (FR-24, FR-25, FR-30, NFR-05) -------------------------------------------------

CREATE TABLE users (
  id                TEXT PRIMARY KEY,
  username          TEXT NOT NULL UNIQUE COLLATE NOCASE,   -- staff ID for lecturers
  display_name      TEXT NOT NULL,
  email             TEXT NOT NULL,
  password_hash     TEXT NOT NULL,             -- PBKDF2-SHA256, hex; never the password
  salt              TEXT NOT NULL,             -- 16 random bytes, hex
  role              TEXT NOT NULL CHECK (role IN ('admin', 'officer', 'hod', 'committee', 'lecturer')),
  lecturer_id       TEXT REFERENCES lecturers(id),
  department_id     TEXT REFERENCES departments(id),       -- limits an HOD to their department
  status            TEXT NOT NULL CHECK (status IN ('pending', 'active', 'disabled')),
  email_verified_at TEXT,
  verify_token_hash TEXT,                      -- SHA-256 of the emailed activation token
  verify_expires_at TEXT,                      -- UTC ISO time
  created_at        TEXT NOT NULL
);

-- Signed-in sessions. Only the SHA-256 of the cookie token is stored, so a stolen copy of
-- the database cannot be used to sign in.
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL                     -- UTC ISO time, 8 hours after sign-in
);
CREATE INDEX idx_sessions_user ON sessions(user_id);

-- Timetable versions and their sessions (FR-11 to FR-22) ---------------------------------

CREATE TABLE timetable_versions (
  id           TEXT PRIMARY KEY,               -- "v3"
  term_id      TEXT NOT NULL REFERENCES terms(id),
  version_no   INTEGER NOT NULL,
  status       TEXT NOT NULL CHECK (status IN ('draft', 'submitted', 'approved', 'rejected', 'published', 'superseded')),
  based_on_id  TEXT REFERENCES timetable_versions(id),
  created_by   TEXT REFERENCES users(id),
  created_at   TEXT NOT NULL,
  submitted_at TEXT,
  published_at TEXT,
  note         TEXT,
  UNIQUE (term_id, version_no)
);

CREATE TABLE timetable_entries (
  id          TEXT PRIMARY KEY,
  version_id  TEXT NOT NULL REFERENCES timetable_versions(id) ON DELETE CASCADE,
  course_id   TEXT NOT NULL REFERENCES courses(id),
  lecturer_id TEXT REFERENCES lecturers(id),   -- null for general courses of other faculties
  room_id     TEXT NOT NULL REFERENCES rooms(id),
  day         INTEGER NOT NULL CHECK (day BETWEEN 1 AND 7),
  start_min   INTEGER NOT NULL,
  end_min     INTEGER NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('theory', 'practical')),
  is_fixed    INTEGER NOT NULL DEFAULT 0,      -- time set by another faculty
  note        TEXT,
  CHECK (end_min > start_min)
);
CREATE INDEX idx_entries_version ON timetable_entries(version_id);

-- One session can serve several student groups (shared courses).
CREATE TABLE entry_groups (
  entry_id TEXT NOT NULL REFERENCES timetable_entries(id) ON DELETE CASCADE,
  group_id TEXT NOT NULL REFERENCES student_groups(id),
  PRIMARY KEY (entry_id, group_id)
);

CREATE TABLE approvals (
  id         TEXT PRIMARY KEY,
  version_id TEXT NOT NULL REFERENCES timetable_versions(id),
  user_id    TEXT NOT NULL REFERENCES users(id),
  decision   TEXT NOT NULL CHECK (decision IN ('approved', 'rejected')),
  comments   TEXT,
  decided_at TEXT NOT NULL
);

-- Email (FR-26 to FR-28). The unique key means a reminder is never sent twice, even if the
-- every-minute job runs twice. (Rows with no entry, like "published", are not limited by it.)
CREATE TABLE notifications (
  id            TEXT PRIMARY KEY,
  lecturer_id   TEXT REFERENCES lecturers(id),
  kind          TEXT NOT NULL CHECK (kind LIKE 'reminder\_%' ESCAPE '\' OR kind IN ('published', 'changed', 'verify')),  -- reminder_30, reminder_10 (minutes before)
  entry_id      TEXT,                          -- no foreign key: draft entries may be removed later
  version_id    TEXT,
  for_date      TEXT,                          -- the lecture date a reminder is for
  subject       TEXT NOT NULL,
  body          TEXT NOT NULL,
  recipient     TEXT NOT NULL,
  scheduled_for TEXT NOT NULL,
  sent_at       TEXT,
  status        TEXT NOT NULL CHECK (status IN ('queued', 'sent', 'outbox', 'failed')),
  attempts      INTEGER NOT NULL DEFAULT 0,
  error         TEXT,
  UNIQUE (lecturer_id, entry_id, for_date, kind)
);
CREATE INDEX idx_notifications_status ON notifications(status);

-- Problem reports (FR-29). Student reports are unverified; ip_hash supports the rate limit.
CREATE TABLE issues (
  id                 TEXT PRIMARY KEY,
  source             TEXT NOT NULL CHECK (source IN ('lecturer', 'student', 'staff_recorded')),
  user_id            TEXT REFERENCES users(id),
  reporter_name      TEXT,
  reporter_programme TEXT,                     -- programme code, for example "SEN"
  reporter_level     INTEGER,
  entry_id           TEXT,
  course_code        TEXT,
  message            TEXT NOT NULL,
  status             TEXT NOT NULL CHECK (status IN ('open', 'in_review', 'resolved', 'dismissed')),
  response           TEXT,
  created_at         TEXT NOT NULL,
  ip_hash            TEXT                      -- SHA-256 of the IP address, never the address
);
CREATE INDEX idx_issues_ip ON issues(ip_hash, created_at);

-- Audit trail (NFR-11): who did what, when.
CREATE TABLE audit_log (
  id      TEXT PRIMARY KEY,
  user_id TEXT,
  action  TEXT NOT NULL,                       -- "version.publish"
  target  TEXT,                                -- what it was done to, in words: "Version 3"
  details TEXT,
  at      TEXT NOT NULL
);
CREATE INDEX idx_audit_at ON audit_log(at);

-- Settings (spec section 10): one row per setting, the value is JSON.
CREATE TABLE settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
