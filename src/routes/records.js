/**
 * records.js (routes)
 *
 * What it does: the faculty records the timetable is built from: departments, programmes,
 * courses, lecturers, student groups, rooms and course allocations. One set of routes serves
 * all seven, driven by the FIELDS table below, which says for each kind of record which
 * fields a page may send, what type each must be, and which table column it is stored in.
 * Anything not in the table is ignored, so a page can never write a column it should not.
 *
 * Records are never deleted: "Deactivate" sets active = 0, so old timetable versions still
 * show the course or room they used (NFR-07).
 *
 * Used by: admin/structure.html, courses.html, lecturers.html, groups.html, rooms.html
 * Implements: FR-01 to FR-10, NFR-07, NFR-08, NFR-11.
 */
import { fail } from '../lib/respond.js';
import { newId } from '../lib/ids.js';
import { logStatement } from '../lib/audit.js';

/**
 * Field types. Each turns what the page sent into the value to store, or throws a 400.
 * Forms send everything as text ("40", "false"), so the converters accept text too.
 */
const T = {
  text: (max = 200) => (v, label) => {
    const s = String(v ?? '').trim();
    if (s.length > max) throw fail(400, `${label} is too long (at most ${max} characters).`);
    return s;
  },
  int: (min, max) => (v, label) => {
    const n = Number(v);
    if (v === '' || v === null || v === undefined || !Number.isInteger(n) || n < min || n > max) throw fail(400, `${label} must be a whole number from ${min} to ${max}.`);
    return n;
  },
  optionalInt: (min, max) => (v, label) => (v === '' || v === null || v === undefined ? null : T.int(min, max)(v, label)),
  bool: () => (v) => (v === true || v === 'true' || v === 1 || v === '1' ? 1 : 0),
  oneOf: (...values) => (v, label) => {
    if (!values.includes(v)) throw fail(400, `${label} must be one of: ${values.join(', ')}.`);
    return v;
  },
  ref: (table, optional = false) => ({ ref: table, optional }),
};

/**
 * What each kind of record accepts: camelCase field -> [column, type, label, required on add].
 * `ref` fields are checked against their table so links between records are always valid.
 */
const FIELDS = {
  departments: { table: 'departments', prefix: 'd', fields: {
    code: ['code', T.text(10), 'Code', true], name: ['name', T.text(), 'Name', true] } },
  programmes: { table: 'programmes', prefix: 'p', fields: {
    code: ['code', T.text(10), 'Code', true], name: ['name', T.text(), 'Name', true],
    departmentId: ['department_id', T.ref('departments'), 'Department', true] } },
  courses: { table: 'courses', prefix: 'c', fields: {
    code: ['code', T.text(12), 'Course code', true], title: ['title', T.text(), 'Title', true],
    creditUnits: ['credit_units', T.int(0, 6), 'Credit units', true],
    sessionType: ['session_type', T.oneOf('theory', 'practical', 'mixed'), 'Session type', true],
    level: ['level', T.int(100, 900), 'Level', true], semester: ['semester', T.int(1, 2), 'Semester', true],
    theoryHours: ['theory_hours', T.int(0, 12), 'Theory hours', true], practicalHours: ['practical_hours', T.int(0, 12), 'Practical hours', true],
    maxStudents: ['max_students', T.optionalInt(1, 2000), 'Maximum students', false], isGeneral: ['is_general', T.bool(), 'General course', false],
    departmentId: ['department_id', T.ref('departments', true), 'Department', false] } },
  lecturers: { table: 'lecturers', prefix: 'l', fields: {
    staffId: ['staff_id', (v, l) => T.text(30)(v, l).toUpperCase(), 'Staff ID', true], title: ['title', T.text(20), 'Title', false],
    name: ['name', T.text(), 'Name', true], email: ['email', (v, l) => T.text(120)(v, l).toLowerCase(), 'Email', true],
    departmentId: ['department_id', T.ref('departments'), 'Department', true], specialisation: ['specialisation', T.text(), 'Specialisation', false],
    onSabbatical: ['on_sabbatical', T.bool(), 'On sabbatical', false] } },
  groups: { table: 'student_groups', prefix: 'g', fields: {
    programmeId: ['programme_id', T.ref('programmes'), 'Programme', true], level: ['level', T.int(100, 900), 'Level', true],
    population: ['population', T.int(1, 2000), 'Number of students', true], label: ['label', T.text(30), 'Label', true] } },
  rooms: { table: 'rooms', prefix: 'r', fields: {
    name: ['name', T.text(), 'Room name', true], capacity: ['capacity', T.int(1, 2000), 'Seats', true],
    type: ['room_type', T.oneOf('hall', 'lab'), 'Type', true], facilities: ['facilities', T.text(300), 'Facilities', false],
    departmentId: ['department_id', T.ref('departments', true), 'Department', false], isExternal: ['is_external', T.bool(), 'Other faculty', false] } },
  allocations: { table: 'course_allocations', prefix: 'a', fields: {
    courseId: ['course_id', T.ref('courses'), 'Course', true], lecturerId: ['lecturer_id', T.ref('lecturers'), 'Lecturer', true],
    termId: ['term_id', T.ref('terms'), 'Term', true] } },
};

/** Which record kind the address names: "/api/rooms/r02" -> "rooms". */
const kindOf = (ctx) => new URL(ctx.request.url).pathname.split('/')[2];

/**
 * Turn the request body into column values, checking every field.
 * @param {object} ctx
 * @param {object} spec FIELDS entry
 * @param {boolean} adding true for POST (required fields must be present)
 * @returns {Promise<object>} { column: value }
 */
async function readFields(ctx, spec, adding) {
  const out = {};
  for (const [field, [column, type, label, required]] of Object.entries(spec.fields)) {
    const present = Object.prototype.hasOwnProperty.call(ctx.body, field);
    if (!present) {
      if (adding && required && !(field === 'termId')) throw fail(400, `${label} is required.`);
      continue;
    }
    const v = ctx.body[field];
    if (type.ref) {
      if (v === '' || v === null || v === undefined) {
        if (!type.optional) throw fail(400, `Choose a ${label.toLowerCase()} from the list.`);
        out[column] = null;
        continue;
      }
      const exists = await ctx.db.prepare(`SELECT 1 AS ok FROM ${type.ref} WHERE id = ?`).bind(String(v)).first('ok');
      if (!exists) throw fail(400, `Choose a ${label.toLowerCase()} from the list.`);
      out[column] = String(v);
      continue;
    }
    out[column] = type(v, label);
    if (required && out[column] === '') throw fail(400, `${label} is required.`);
  }
  // Allocations belong to the current term unless the page says otherwise.
  if (adding && spec.table === 'course_allocations' && !out.term_id) {
    out.term_id = (await ctx.state()).term?.id;
    if (!out.term_id) throw fail(400, 'Create a current term in Settings first.');
  }
  return out;
}

/**
 * Courses list their programme codes in a separate table; rewrite it when they are sent.
 * @returns {D1PreparedStatement[]}
 */
async function programmeLinks(ctx, courseId) {
  if (!Array.isArray(ctx.body.programmeCodes)) return [];
  const state = await ctx.state();
  const ids = [...new Set(ctx.body.programmeCodes)].map((code) => {
    const p = state.programmes.find((x) => x.code === code);
    if (!p) throw fail(400, 'Choose a programme from the list.');
    return p.id;
  });
  if (!ids.length) throw fail(400, 'Choose at least one programme.');
  if (ids.length > 20) throw fail(400, 'Choose at most 20 programmes.');
  return [
    ctx.db.prepare('DELETE FROM course_programmes WHERE course_id = ?').bind(courseId),
    ctx.db.prepare(`INSERT INTO course_programmes (course_id, programme_id) VALUES ${ids.map(() => '(?, ?)').join(', ')}`).bind(...ids.flatMap((p) => [courseId, p])),
  ];
}

/** A readable name for the audit log. */
const nameOf = (cols, id) => cols.name || cols.code || cols.label || id;

/**
 * Run a batch and turn database rule failures into plain messages.
 * @param {D1Database} db
 * @param {D1PreparedStatement[]} statements
 */
async function save(db, statements) {
  try {
    await db.batch(statements);
  } catch (err) {
    const m = String(err?.message || err);
    if (/UNIQUE/i.test(m)) throw fail(409, 'That code or ID is already used by another record.');
    if (/CHECK|FOREIGN KEY/i.test(m)) throw fail(400, 'Some of the details are not valid. Check the form and try again.');
    throw err;
  }
}

/** GET /api/<records>: every record of that kind, inactive ones included (pages filter them). */
export async function list(ctx) {
  const state = await ctx.state();
  const kind = kindOf(ctx);
  if (kind === 'courses') {
    return state.courses.map((c) => ({ ...c, lecturers: state.allocations.filter((a) => a.courseId === c.id)
      .map((a) => state.lecturers.find((l) => l.id === a.lecturerId)?.name).filter(Boolean) }));
  }
  if (kind === 'lecturers') {
    const accounts = (await ctx.db.prepare('SELECT lecturer_id, status FROM users WHERE lecturer_id IS NOT NULL').all()).results;
    return state.lecturers.map((l) => ({ ...l,
      courses: state.allocations.filter((a) => a.lecturerId === l.id).map((a) => state.courses.find((c) => c.id === a.courseId)?.code).filter(Boolean),
      account: accounts.find((u) => u.lecturer_id === l.id)?.status ?? 'none' }));
  }
  return state[kind];
}

/** POST /api/<records>: add one. */
export async function add(ctx) {
  const kind = kindOf(ctx);
  const spec = FIELDS[kind];
  const cols = await readFields(ctx, spec, true);
  const id = newId(spec.prefix);
  const names = Object.keys(cols);
  const statements = [
    ctx.db.prepare(`INSERT INTO ${spec.table} (id, ${names.join(', ')}) VALUES (?, ${names.map(() => '?').join(', ')})`).bind(id, ...Object.values(cols)),
  ];
  if (kind === 'courses') {
    if (!Array.isArray(ctx.body.programmeCodes)) throw fail(400, 'Choose at least one programme.');
    statements.push(...await programmeLinks(ctx, id));
  }
  statements.push(logStatement(ctx.db, ctx.user, `${kind}.add`, nameOf(cols, id), 'Added'));
  await save(ctx.db, statements);
  return { ok: true, id };
}

/**
 * The record from the address, or a 404.
 * @returns {Promise<object>} the stored row
 */
async function findRow(ctx, spec) {
  const row = await ctx.db.prepare(`SELECT * FROM ${spec.table} WHERE id = ?`).bind(ctx.params.id).first();
  if (!row) throw fail(404, 'Record not found.');
  return row;
}

/** PUT /api/<records>/:id: change the fields that were sent. */
export async function edit(ctx) {
  const kind = kindOf(ctx);
  const spec = FIELDS[kind];
  const row = await findRow(ctx, spec);
  const cols = await readFields(ctx, spec, false);
  const statements = [];
  const names = Object.keys(cols);
  if (names.length) {
    statements.push(ctx.db.prepare(`UPDATE ${spec.table} SET ${names.map((n) => `${n} = ?`).join(', ')} WHERE id = ?`).bind(...Object.values(cols), row.id));
  }
  if (kind === 'courses') statements.push(...await programmeLinks(ctx, row.id));
  statements.push(logStatement(ctx.db, ctx.user, `${kind}.edit`, nameOf({ ...row, ...cols }, row.id), 'Updated'));
  await save(ctx.db, statements);
  return { ok: true };
}

/** DELETE /api/<records>/:id: deactivate (allocations, which have no "active", are removed). */
export async function deactivate(ctx) {
  const kind = kindOf(ctx);
  const spec = FIELDS[kind];
  const row = await findRow(ctx, spec);
  const change = kind === 'allocations'
    ? ctx.db.prepare('DELETE FROM course_allocations WHERE id = ?').bind(row.id)
    : ctx.db.prepare(`UPDATE ${spec.table} SET active = 0 WHERE id = ?`).bind(row.id);
  await save(ctx.db, [change, logStatement(ctx.db, ctx.user, kind === 'allocations' ? 'allocations.remove' : `${kind}.deactivate`, nameOf(row, row.id), kind === 'allocations' ? 'Removed' : 'Deactivated')]);
  return { ok: true };
}

/**
 * PUT /api/rooms/:id/department: give a room to a department, or share it (null) (FR-09).
 * An HOD may only give rooms to their own department and take back rooms that are theirs.
 */
export async function assignRoom(ctx) {
  const state = await ctx.state();
  const room = state.rooms.find((r) => r.id === ctx.params.id);
  if (!room) throw fail(404, 'Room not found.');
  const to = ctx.body.departmentId || null;
  if (to && !state.departments.some((d) => d.id === to)) throw fail(400, 'Choose a department from the list.');
  if (ctx.user.role === 'hod') {
    const mine = ctx.user.departmentId;
    const allowed = (to === mine && (room.departmentId === null || room.departmentId === mine)) || (to === null && room.departmentId === mine);
    if (!allowed) throw fail(403, 'You can only assign rooms to your own department.');
  }
  await ctx.db.batch([
    ctx.db.prepare('UPDATE rooms SET department_id = ? WHERE id = ?').bind(to, room.id),
    logStatement(ctx.db, ctx.user, 'room.assign', room.name, to ? `Assigned to ${state.departments.find((d) => d.id === to).name}` : 'Shared by all departments'),
  ]);
  return { ok: true };
}
