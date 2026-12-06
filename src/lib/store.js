/**
 * store.js
 *
 * What it does: reads the faculty's records from D1 and gives them to the routes as plain
 * JavaScript objects, in exactly the shape the pages (and the design-phase mock) use:
 * camelCase names, true/false instead of 1/0, programme codes on courses, and so on.
 *
 * Why load everything at once: the whole faculty is a few hundred rows (2 departments,
 * 67 courses, 28 lecturers, 13 rooms, 16 groups). Reading them in one batch per request is
 * fast, and it lets the shared clash checker and expand.js work on ordinary arrays, the same
 * code the browser runs. Timetable entries, which are the big table, are read per version.
 *
 * Used by: src/routes/*.js, src/cron.js
 * Implements: FR-12 (a session shows course, lecturer, group, venue, day and times).
 */
import { makeLookup, toSession } from '../../public/js/shared/expand.js';

/** 1/0 from SQLite to true/false for the pages. */
const bool = (v) => v === 1 || v === true;

/**
 * Read all records, settings, the current term and the list of versions.
 * @param {D1Database} db
 * @returns {Promise<object>} State: { settings, term, departments, programmes, courses, lecturers,
 *   allocations, groups, rooms, versions }
 */
export async function loadState(db) {
  const [settings, terms, departments, programmes, courses, courseProgrammes, lecturers, allocations, groups, rooms, versions, approvals] = (await db.batch([
    db.prepare('SELECT key, value FROM settings'),
    db.prepare('SELECT * FROM terms WHERE is_current = 1 ORDER BY start_date DESC'),
    db.prepare('SELECT * FROM departments ORDER BY name'),
    db.prepare('SELECT * FROM programmes ORDER BY code'),
    db.prepare('SELECT * FROM courses ORDER BY code'),
    db.prepare('SELECT cp.course_id, p.code FROM course_programmes cp JOIN programmes p ON p.id = cp.programme_id ORDER BY cp.rowid'),
    db.prepare('SELECT * FROM lecturers ORDER BY rowid'),
    db.prepare('SELECT * FROM course_allocations ORDER BY rowid'),
    db.prepare('SELECT g.*, p.code AS programme FROM student_groups g JOIN programmes p ON p.id = g.programme_id ORDER BY p.code, g.level'),
    db.prepare('SELECT * FROM rooms ORDER BY rowid'),
    db.prepare(`SELECT v.*, u.display_name AS created_by_name,
                       (SELECT COUNT(*) FROM timetable_entries e WHERE e.version_id = v.id) AS entry_count
                  FROM timetable_versions v LEFT JOIN users u ON u.id = v.created_by
                 ORDER BY v.version_no DESC`),
    db.prepare('SELECT a.*, u.display_name FROM approvals a JOIN users u ON u.id = a.user_id ORDER BY a.decided_at'),
  ])).map((r) => r.results);

  const t = terms[0];
  const codesOf = {};
  for (const cp of courseProgrammes) (codesOf[cp.course_id] ||= []).push(cp.code);

  // The term used for allocations: the current one, so last semester's allocations do not count.
  const termId = t?.id ?? null;

  return {
    settings: Object.fromEntries(settings.map((s) => [s.key, JSON.parse(s.value)])),
    term: t ? { id: t.id, name: t.name, semester: t.semester, startDate: t.start_date, endDate: t.end_date, isCurrent: bool(t.is_current) } : null,
    departments: departments.map((d) => ({ id: d.id, code: d.code, name: d.name, active: bool(d.active) })),
    programmes: programmes.map((p) => ({ id: p.id, code: p.code, name: p.name, departmentId: p.department_id, active: bool(p.active) })),
    courses: courses.map((c) => ({
      id: c.id, code: c.code, title: c.title, creditUnits: c.credit_units, sessionType: c.session_type, level: c.level,
      semester: c.semester, theoryHours: c.theory_hours, practicalHours: c.practical_hours, maxStudents: c.max_students,
      programmeCodes: codesOf[c.id] || [], departmentId: c.department_id, isGeneral: bool(c.is_general), active: bool(c.active),
    })),
    lecturers: lecturers.map((l) => ({
      id: l.id, staffId: l.staff_id, title: l.title, name: l.name, email: l.email, departmentId: l.department_id,
      specialisation: l.specialisation, onSabbatical: bool(l.on_sabbatical), active: bool(l.active),
    })),
    allocations: allocations.filter((a) => a.term_id === termId).map((a) => ({ id: a.id, courseId: a.course_id, lecturerId: a.lecturer_id, termId: a.term_id })),
    groups: groups.map((g) => ({ id: g.id, programmeId: g.programme_id, programme: g.programme, level: g.level, label: g.label, population: g.population, active: bool(g.active) })),
    rooms: rooms.map((r) => ({
      id: r.id, name: r.name, capacity: r.capacity, type: r.room_type, facilities: r.facilities,
      departmentId: r.department_id, isExternal: bool(r.is_external), active: bool(r.active),
    })),
    versions: versions.map((v) => ({
      id: v.id, no: v.version_no, termId: v.term_id, status: v.status, basedOnId: v.based_on_id,
      createdBy: v.created_by, createdByName: v.created_by_name ?? 'System', createdAt: v.created_at,
      submittedAt: v.submitted_at, publishedAt: v.published_at, note: v.note, entryCount: v.entry_count,
      decisions: approvals.filter((a) => a.version_id === v.id)
        .map((a) => ({ by: a.user_id, byName: a.display_name, decision: a.decision, comments: a.comments || '', at: a.decided_at })),
    })),
  };
}

/**
 * The stored entries of one version, in the order they were added (the version diff relies on
 * that order), each with its list of student group ids.
 * @param {D1Database} db
 * @param {string} versionId
 * @returns {Promise<object[]>} entries: { id, day, start, end, kind, isFixed, courseId, lecturerId, roomId, groupIds, note }
 */
export async function loadEntries(db, versionId) {
  const [entries, links] = (await db.batch([
    db.prepare('SELECT * FROM timetable_entries WHERE version_id = ? ORDER BY rowid').bind(versionId),
    db.prepare(`SELECT eg.entry_id, eg.group_id FROM entry_groups eg
                  JOIN timetable_entries e ON e.id = eg.entry_id WHERE e.version_id = ? ORDER BY eg.rowid`).bind(versionId),
  ])).map((r) => r.results);
  const groupsOf = {};
  for (const l of links) (groupsOf[l.entry_id] ||= []).push(l.group_id);
  return entries.map((e) => ({
    id: e.id, day: e.day, start: e.start_min, end: e.end_min, kind: e.kind, isFixed: bool(e.is_fixed),
    courseId: e.course_id, lecturerId: e.lecturer_id, roomId: e.room_id, groupIds: groupsOf[e.id] || [], note: e.note || '',
  }));
}

/**
 * Turn stored entries into the Session objects the pages draw (shared/expand.js).
 * @param {object} state from loadState()
 * @param {object[]} entries from loadEntries()
 * @param {string} versionId
 * @returns {object[]} Sessions
 */
export function sessionsOf(state, entries, versionId) {
  const look = makeLookup(state);
  return entries.map((e) => toSession(e, versionId, look));
}

/**
 * The published version of the requested term, or the current term by default.
 * @param {object} state
 * @param {string} [termId]
 * @returns {object|null}
 */
export function publishedVersion(state, termId = state.term?.id) {
  return state.versions.find((v) => v.status === 'published' && v.termId === termId) ?? null;
}

/**
 * The context the shared clash checker needs (public/js/shared/clash.js).
 * @param {object} state
 * @returns {{courses, allocations, settings, semester}}
 */
export function checkContext(state) {
  return { courses: state.courses, allocations: state.allocations, settings: state.settings, semester: state.term?.semester };
}
