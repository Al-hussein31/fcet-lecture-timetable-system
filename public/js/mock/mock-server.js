/**
 * mock-server.js
 *
 * What it is: a pretend server that lives in the browser, used during the DESIGN phase.
 * Every page asks for data through api.js; while api.js is in "mock" mode, the requests land
 * here and are answered from the sample data. In Plan 2 the real Cloudflare Worker answers
 * the very same paths, so no page has to change.
 *
 * Changes (adding a session, approving a version, ...) are kept for the browser tab: api.js
 * saves the state in sessionStorage after every change (exportState / importState), so moving
 * between pages keeps them. "?reset" on any page starts again from the sample data.
 *
 * The simple clash checker in this file (checkVersion) is temporary: Plan 2 replaces it with
 * public/js/shared/clash.js, which the server will also use.
 *
 * Used by: public/js/api.js (mock mode) and tests/mock-server.test.js.
 * Implements (mock form): FR-01 to FR-30 as listed per route below.
 */
import * as D from './sample-data.js';
import { versions as SAMPLE_VERSIONS, entriesByVersion as SAMPLE_ENTRIES } from './sample-timetable.js';
import { toSession, makeLookup } from './expand.js';
import { overlaps, DAY_SHORT, formatRange } from '../shared/time.js';

/* ------------------------------------------------------------------ state */

/** In-memory copy of everything that can change. Rebuilt by resetMock(). */
let db;

/** Deep copy, so the original sample data is never changed. */
const clone = (x) => JSON.parse(JSON.stringify(x));

/** Start again from the sample data (used on page load and by tests). */
export function resetMock() {
  db = {
    versions: clone(SAMPLE_VERSIONS),
    entries: clone(SAMPLE_ENTRIES),
    courses: clone(D.courses),
    lecturers: clone(D.lecturers),
    rooms: clone(D.rooms),
    groups: clone(D.groups),
    departments: clone(D.departments),
    programmes: clone(D.programmes),
    allocations: clone(D.allocations),
    users: clone(D.users),
    settings: clone(D.settings),
    notifications: clone(D.notifications),
    issues: clone(D.issues),
    audit: clone(D.audit),
    nextId: 1,
  };
}
resetMock();

/**
 * Save and restore the whole mock state as text. api.js keeps it in sessionStorage, so a
 * change made on one page (for example approving a version) is still there on the next page.
 * @returns {string}
 */
export function exportState() { return JSON.stringify(db); }

/** @param {string} json text from exportState() */
export function importState(json) { db = JSON.parse(json); }

/**
 * Demo scenarios for design reviews (mock mode only, chosen with ?scenario= in the address).
 *   review: version 2 is waiting for the committee again (its rejection is undone), so the
 *           Committee review screen can be shown and tried.
 * @param {string} name
 */
export function applyScenario(name) {
  if (name === 'review') {
    const v2 = db.versions.find((v) => v.id === 'v2');
    v2.status = 'submitted';
    v2.decisions = [];
  }
}

/** A fresh id with a prefix, for records created in the mock. */
const newId = (prefix) => `${prefix}-new${db.nextId++}`;

/** An error with an HTTP-style status, the same shape the real server will send. */
function fail(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

/** Current time in Lagos as "YYYY-MM-DDTHH:MM" (the format used in the sample data). */
function nowStamp() {
  return new Date(Date.now() + 3600 * 1000).toISOString().slice(0, 16);
}

/** Record an action in the audit log (NFR-11). */
function log(user, action, target, details) {
  db.audit.unshift({ id: newId('au'), userId: user?.id ?? null, action, target, details, at: nowStamp() });
}

/** Find a record by id or throw 404. */
function find(list, id, what) {
  const item = list.find((x) => x.id === id);
  if (!item) throw fail(404, `${what} not found.`);
  return item;
}

/** Only these roles may call a route (the real server enforces the same, FR-30). */
function requireRole(ctx, ...roles) {
  if (!ctx.user) throw fail(401, 'Please sign in.');
  if (!roles.includes(ctx.user.role)) throw fail(403, 'Your role cannot do this.');
}

/* ---------------------------------------------------------- helpers */

const byId = (list) => Object.fromEntries(list.map((x) => [x.id, x]));
const published = () => db.versions.find((v) => v.status === 'published');
/** Expand a version's entries using the LIVE records, so new courses and rooms show up at once. */
const sessionsOf = (versionId) => {
  const look = makeLookup(db);
  return (db.entries[versionId] || []).map((e) => toSession(e, versionId, look));
};
const userName = (id) => db.users.find((u) => u.id === id)?.displayName ?? 'System';
const courseCode = (id) => db.courses.find((c) => c.id === id)?.code ?? id;
const when = (s) => `${DAY_SHORT[s.day]} ${formatRange(s.start, s.end)}`;

/** Public shape of a user (never includes the password). */
const publicUser = (u) => ({ id: u.id, name: u.displayName, role: u.role, lecturerId: u.lecturerId, departmentId: u.departmentId });

/**
 * The simple design-phase checker. Returns the CheckResult shape described in the plan.
 * Hard clashes: room, lecturer, student group. Warnings: capacity, room type, blocked time
 * (Friday prayer, Saturday), allocation, duration. Coverage: courses not fully scheduled.
 * @param {string} versionId
 * @returns {{hard:object[], warnings:object[], coverage:object[]}}
 */
export function checkVersion(versionId) {
  const list = sessionsOf(versionId);
  const rooms = byId(db.rooms);
  const hard = [];
  const warnings = [];

  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i]; const b = list[j];
      if (!overlaps(a, b)) continue;
      const pair = [a.id, b.id];
      const names = `${a.course.code} and ${b.course.code}`;
      // Every room counts, borrowed rooms included. Only general courses from other faculties,
      // which share the University Main Auditorium at times those faculties fixed, are exempt.
      if (a.room.id === b.room.id && !(a.isFixed && b.isFixed)) {
        hard.push({ type: 'room', entryIds: pair, message: `Room clash: ${a.room.name} has ${names} at the same time (${when(a)}).` });
      }
      if (a.lecturer.id && a.lecturer.id === b.lecturer.id) {
        hard.push({ type: 'lecturer', entryIds: pair, message: `Lecturer clash: ${a.lecturer.name} is booked for ${names} at the same time (${when(a)}).` });
      }
      const shared = a.groups.filter((g) => b.groups.some((h) => h.id === g.id));
      if (shared.length) {
        hard.push({ type: 'group', entryIds: pair, message: `Student group clash: ${shared.map((g) => g.label).join(', ')} would attend ${names} at the same time (${when(a)}).` });
      }
    }
  }

  const blocked = db.settings.blocked;
  for (const s of list) {
    const expected = s.groups.reduce((n, g) => n + g.population, 0);
    if (s.room.capacity < expected) {
      warnings.push({ type: 'capacity', entryIds: [s.id], message: `Room too small: ${s.course.code} expects ${expected} students but ${s.room.name} seats ${s.room.capacity}.` });
    }
    if (s.kind === 'practical' && rooms[s.room.id].type !== 'lab') {
      warnings.push({ type: 'roomType', entryIds: [s.id], message: `Practical in a lecture hall: ${s.course.code} practical is in ${s.room.name}, which is not a lab.` });
    }
    const b = blocked.find((x) => overlaps(s, x));
    if (b) warnings.push({ type: 'blocked', entryIds: [s.id], message: `${s.course.code} overlaps ${b.label} (${when(b)}).` });
    if (s.day === 6 && !db.settings.saturdayEnabled) {
      warnings.push({ type: 'blocked', entryIds: [s.id], message: `${s.course.code} is on Saturday, which is not a teaching day.` });
    }
    if (s.lecturer.id && !db.allocations.some((a) => a.courseId === s.course.id && a.lecturerId === s.lecturer.id)) {
      warnings.push({ type: 'allocation', entryIds: [s.id], message: `${s.lecturer.name} is not allocated to ${s.course.code} this term.` });
    }
  }

  const minutes = {};
  for (const s of list) minutes[s.course.id] = (minutes[s.course.id] || 0) + (s.end - s.start);
  const coverage = [];
  for (const c of db.courses.filter((x) => x.semester === D.term.semester && x.active !== false)) {
    const required = (c.theoryHours + c.practicalHours) * 60;
    const scheduled = minutes[c.id] || 0;
    if (scheduled < required) coverage.push({ course: { id: c.id, code: c.code, title: c.title }, requiredMinutes: required, scheduledMinutes: scheduled });
    else if (scheduled > required) {
      const ids = list.filter((s) => s.course.id === c.id).map((s) => s.id);
      warnings.push({ type: 'duration', entryIds: ids, message: `${c.code} has ${scheduled / 60} hours scheduled but needs ${required / 60}.` });
    }
  }
  return { hard, warnings, coverage };
}

/**
 * Compare two versions. Entries are matched by course, kind and their order within that
 * course, because a revision copies entries under new ids.
 */
function compareVersions(aId, bId) {
  const keyed = (vid) => {
    const seen = {};
    return sessionsOf(vid).map((s) => {
      const k = `${s.course.id}|${s.kind}`;
      seen[k] = (seen[k] || 0) + 1;
      return [`${k}|${seen[k]}`, s];
    });
  };
  const a = new Map(keyed(aId));
  const b = new Map(keyed(bId));
  const added = []; const removed = []; const moved = [];
  for (const [k, s] of b) if (!a.has(k)) added.push(s);
  for (const [k, s] of a) {
    if (!b.has(k)) { removed.push(s); continue; }
    const t = b.get(k);
    if (s.day !== t.day || s.start !== t.start || s.end !== t.end || s.room.id !== t.room.id) moved.push({ from: s, to: t });
  }
  return { added, removed, moved };
}

/** Versions with readable names for people, newest first. */
function versionList() {
  return db.versions
    .map((v) => ({ ...v, createdByName: userName(v.createdBy), entryCount: (db.entries[v.id] || []).length }))
    .sort((x, y) => y.no - x.no);
}

/* ------------------------------------------------------------ routes */

/**
 * Handle one request, exactly like the real server will.
 * @param {'GET'|'POST'|'PUT'|'DELETE'} method
 * @param {string} path for example "/api/public/timetable?programme=CMP&level=300"
 * @param {object|null} [body] JSON body for POST and PUT
 * @param {{user?: object}} [ctx] the signed-in user (api.js passes it in mock mode)
 * @returns {Promise<any>} the JSON response; rejects with {status, message} on errors
 */
export async function mockHandle(method, path, body = null, ctx = {}) {
  const url = new URL(path, 'http://mock');
  const q = Object.fromEntries(url.searchParams);
  const p = url.pathname.replace(/\/+$/, '');
  const seg = p.split('/').slice(2);           // "/api/versions/v3/check" -> ["versions","v3","check"]
  const route = `${method} /${seg[0]}${seg[1] ? '/' + seg[1] : ''}`;

  /* Public pages, no login (FR-23, FR-29 for students) */
  if (method === 'GET' && p === '/api/public/meta') {
    const v = published();
    return {
      term: { id: D.term.id, name: D.term.name },
      version: { id: v.id, no: v.no, publishedAt: v.publishedAt },
      programmes: db.programmes.map((x) => ({ id: x.id, code: x.code, name: x.name, department: db.departments.find((d) => d.id === x.departmentId).name })),
      levels: [100, 200, 300, 400],
      rooms: db.rooms.map((r) => ({ id: r.id, name: r.name })),
      lecturers: db.lecturers.map((l) => ({ id: l.id, name: l.name })),
      settings: { teachingDays: db.settings.teachingDays, dayStart: db.settings.dayStart, dayEnd: db.settings.dayEnd, step: db.settings.step, blocked: db.settings.blocked, emailDomain: db.settings.emailDomain },
    };
  }
  if (method === 'GET' && p === '/api/public/timetable') {
    let list = sessionsOf(published().id);
    if (q.programme && q.level) list = list.filter((s) => s.groups.some((g) => g.programme === q.programme && g.level === Number(q.level)));
    else if (q.room) list = list.filter((s) => s.room.id === q.room);
    else if (q.lecturer) list = list.filter((s) => s.lecturer.id === q.lecturer);
    return { sessions: list };
  }
  if (method === 'GET' && p === '/api/public/board') {
    return { rooms: db.rooms.filter((r) => !r.isExternal), sessions: sessionsOf(published().id) };
  }
  if (method === 'POST' && p === '/api/public/issues') {
    const message = (body?.message || '').trim();
    if (!message) throw fail(400, 'Please describe the problem.');
    if (!body.programmeId || !body.level) throw fail(400, 'Please choose your programme and level.');
    const prog = db.programmes.find((x) => x.id === body.programmeId);
    const entry = body.entryId ? Object.values(db.entries).flat().find((e) => e.id === body.entryId) : null;
    const issue = { id: newId('i'), source: 'student', userId: null, reporterName: (body.name || '').trim(),
      programme: prog?.code, level: Number(body.level), courseCode: entry ? courseCode(entry.courseId) : null, entryId: body.entryId || null,
      message, status: 'open', response: null, createdAt: nowStamp() };
    db.issues.unshift(issue);
    return { ok: true, id: issue.id };
  }

  /* Sign in and registration (FR-24, NFR-05, NFR-16) */
  if (method === 'POST' && p === '/api/auth/login') {
    const u = db.users.find((x) => x.username.toLowerCase() === String(body?.username || '').trim().toLowerCase());
    if (!u || u.password !== body?.password) throw fail(401, 'Staff ID or password is not correct.');
    if (u.status === 'pending') throw fail(403, 'Your account is waiting for email confirmation. Check your university email for the activation link.');
    if (u.status === 'disabled') throw fail(403, 'This account has been disabled. Contact the faculty administrator.');
    return { user: publicUser(u) };
  }
  if (method === 'POST' && p === '/api/auth/logout') return { ok: true };
  if (method === 'GET' && p === '/api/auth/me') return { user: ctx.user ?? null };
  if (method === 'GET' && p === '/api/auth/demo-accounts') return db.settings.demoAccounts ? D.demoAccounts : [];
  if (method === 'POST' && p === '/api/auth/verify') {
    // The real server checks a signed, single-use token. The mock accepts "demo-<staff ID>".
    const token = String(body?.token || '');
    if (token === 'expired') throw fail(410, 'This link has expired. Register again to get a new link.');
    const staffId = token.startsWith('demo-') ? token.slice(5) : '';
    const u = db.users.find((x) => x.username === staffId && x.status === 'pending');
    if (!u) throw fail(400, 'This link is not valid. It may have been used already.');
    u.status = 'active';
    log(u, 'user.verify', u.username, 'Email confirmed, account activated');
    return { ok: true, name: u.displayName };
  }
  if (method === 'POST' && p === '/api/auth/register') {
    const staffId = String(body?.staffId || '').trim().toUpperCase();
    const email = String(body?.email || '').trim().toLowerCase();
    const lecturer = db.lecturers.find((l) => l.staffId === staffId);
    if (!lecturer) throw fail(400, 'This staff ID is not on the faculty list. Ask the timetable officer to add you first.');
    if (db.users.some((u) => u.lecturerId === lecturer.id)) throw fail(409, 'An account already exists for this staff ID. Sign in instead.');
    if (!email.endsWith(`@${db.settings.emailDomain}`)) throw fail(400, `Use your official university email (ending @${db.settings.emailDomain}).`);
    if (String(body?.password || '').length < 8) throw fail(400, 'Choose a password of at least 8 characters.');
    db.users.push({ id: newId('u'), username: staffId, password: body.password, displayName: lecturer.name, email, role: 'lecturer', lecturerId: lecturer.id, departmentId: lecturer.departmentId, status: 'pending' });
    db.notifications.unshift({ id: newId('n'), lecturerId: lecturer.id, kind: 'verify', recipient: email, subject: 'Activate your timetable account', body: 'Click the link to confirm this is your university email and activate your account. The link expires in 24 hours.', scheduledFor: nowStamp(), sentAt: nowStamp(), status: 'sent' });
    return { ok: true };
  }

  /* Lecturer's own pages (FR-24, FR-25, FR-26, FR-29) */
  if (seg[0] === 'me') {
    requireRole(ctx, 'lecturer');
    const lecturer = find(db.lecturers, ctx.user.lecturerId, 'Lecturer');
    if (method === 'GET' && seg[1] === 'timetable') {
      const sessions = sessionsOf(published().id).filter((s) => s.lecturer.id === lecturer.id);
      const courses = db.allocations.filter((a) => a.lecturerId === lecturer.id).map((a) => db.courses.find((c) => c.id === a.courseId));
      return {
        lecturer: { staffId: lecturer.staffId, name: lecturer.name, email: lecturer.email, department: db.departments.find((d) => d.id === lecturer.departmentId).name, specialisation: lecturer.specialisation },
        courses: courses.map((c) => ({ id: c.id, code: c.code, title: c.title, creditUnits: c.creditUnits, sessionType: c.sessionType })),
        sessions,
      };
    }
    if (method === 'GET' && seg[1] === 'notifications') return db.notifications.filter((n) => n.lecturerId === lecturer.id);
    if (method === 'GET' && seg[1] === 'issues') return db.issues.filter((i) => i.userId === ctx.user.id);
    if (method === 'POST' && seg[1] === 'issues') {
      const message = (body?.message || '').trim();
      if (!message) throw fail(400, 'Please describe the problem.');
      const entry = body.entryId ? Object.values(db.entries).flat().find((e) => e.id === body.entryId) : null;
      const issue = { id: newId('i'), source: 'lecturer', userId: ctx.user.id, reporterName: lecturer.name, courseCode: entry ? courseCode(entry.courseId) : null, entryId: body.entryId || null, message, status: 'open', response: null, createdAt: nowStamp() };
      db.issues.unshift(issue);
      return { ok: true, id: issue.id };
    }
  }

  /* Staff dashboard (FR-11, FR-18) */
  if (method === 'GET' && p === '/api/dashboard') {
    const current = versionList()[0];
    const check = checkVersion(current.id);
    const required = db.courses.reduce((n, c) => n + (c.theoryHours + c.practicalHours) * 60, 0);
    const missing = check.coverage.reduce((n, c) => n + (c.requiredMinutes - c.scheduledMinutes), 0);
    const teachingMinutes = db.settings.teachingDays.length * (db.settings.dayEnd - db.settings.dayStart);
    const used = {};
    for (const s of sessionsOf(current.id)) used[s.room.id] = (used[s.room.id] || 0) + (s.end - s.start);
    return {
      term: { id: D.term.id, name: D.term.name },
      current,
      published: { id: published().id, no: published().no, publishedAt: published().publishedAt },
      counts: { hard: check.hard.length, warnings: check.warnings.length, unscheduled: check.coverage.length },
      coveragePercent: Math.round(((required - missing) / required) * 100),
      roomUsage: db.rooms.filter((r) => !r.isExternal).map((r) => ({ room: { id: r.id, name: r.name, type: r.type }, percent: Math.round(((used[r.id] || 0) / teachingMinutes) * 100) })),
      coverage: check.coverage.slice(0, 5),
      recent: db.audit.slice(0, 6).map((a) => ({ ...a, userName: userName(a.userId) })),
      openIssues: db.issues.filter((i) => i.status === 'open').length,
    };
  }

  /* Timetable versions and workflow (FR-11 to FR-22, FR-27, FR-28) */
  if (seg[0] === 'versions') {
    if (method === 'GET' && !seg[1]) return versionList();
    if (method === 'GET' && seg[1] === 'compare') return compareVersions(q.a, q.b);
    const v = find(db.versions, seg[1], 'Version');
    if (method === 'GET' && !seg[2]) return { version: versionList().find((x) => x.id === v.id), sessions: sessionsOf(v.id) };
    if (method === 'GET' && seg[2] === 'check') return checkVersion(v.id);

    if (seg[2] === 'entries') {
      requireRole(ctx, 'officer', 'admin');
      if (v.status !== 'draft') throw fail(409, `Version ${v.no} is ${v.status}. Only drafts can be edited. Create a revision to make changes.`);
      const list = db.entries[v.id];
      if (method === 'DELETE') {
        const e = find(list, seg[3], 'Session');
        db.entries[v.id] = list.filter((x) => x !== e);
        log(ctx.user, 'entry.delete', `Version ${v.no}`, `Removed ${courseCode(e.courseId)}`);
        return { ok: true };
      }
      const data = { day: Number(body.day), start: Number(body.start), end: Number(body.end), kind: body.kind, courseId: body.courseId,
        lecturerId: body.lecturerId || null, roomId: body.roomId, groupIds: body.groupIds || [], isFixed: false, note: '' };
      // Check the request before changing anything (NFR-07: valid links between records).
      if (!(data.end > data.start)) throw fail(400, 'End time must be after start time.');
      if (data.start < db.settings.dayStart || data.end > db.settings.dayEnd) throw fail(400, 'The session must start and finish within the teaching day (it runs past the end of the teaching day or starts too early).');
      if (!db.courses.some((c) => c.id === data.courseId)) throw fail(400, 'Choose a course from the list.');
      if (!db.rooms.some((r) => r.id === data.roomId)) throw fail(400, 'Choose a room from the list.');
      if (!data.groupIds.length || !data.groupIds.every((g) => db.groups.some((x) => x.id === g))) throw fail(400, 'Choose at least one student group.');
      if (data.lecturerId && !db.lecturers.some((l) => l.id === data.lecturerId)) throw fail(400, 'Choose a lecturer from the list.');
      const before = JSON.stringify(list);
      let entry;
      try {
        if (method === 'POST') { entry = { id: newId('e'), ...data }; list.push(entry); }
        else if (method === 'PUT') { entry = find(list, seg[3], 'Session'); Object.assign(entry, data); }
        // Hard clashes block saving (spec decision 1): undo and explain.
        const hard = checkVersion(v.id).hard.filter((h) => h.entryIds.includes(entry.id));
        if (hard.length) throw fail(409, hard.map((h) => h.message).join(' '));
      } catch (err) {
        db.entries[v.id] = JSON.parse(before);   // any failure leaves the draft exactly as it was
        throw err;
      }
      log(ctx.user, method === 'POST' ? 'entry.add' : 'entry.edit', `Version ${v.no}`, `${courseCode(entry.courseId)} ${when(entry)}`);
      return { ok: true, id: entry.id };
    }

    if (method === 'POST' && seg[2] === 'submit') {
      requireRole(ctx, 'officer', 'admin');
      if (v.status !== 'draft') throw fail(409, 'Only a draft can be submitted.');
      const c = checkVersion(v.id);
      if (c.hard.length) throw fail(409, `Fix the ${c.hard.length} clash${c.hard.length > 1 ? 'es' : ''} before submitting.`);
      Object.assign(v, { status: 'submitted', submittedAt: nowStamp() });
      log(ctx.user, 'version.submit', `Version ${v.no}`, `Submitted with ${c.warnings.length} warnings and ${c.coverage.length} unscheduled courses`);
      return { ok: true };
    }
    if (method === 'POST' && (seg[2] === 'approve' || seg[2] === 'reject')) {
      requireRole(ctx, 'committee');
      if (v.status !== 'submitted') throw fail(409, 'Only a submitted version can be reviewed.');
      const comments = (body?.comments || '').trim();
      if (seg[2] === 'reject' && !comments) throw fail(400, 'Add comments so the officer knows what to change.');
      const decision = seg[2] === 'approve' ? 'approved' : 'rejected';
      v.status = decision;
      v.decisions.push({ by: ctx.user.id, byName: ctx.user.name, decision, comments, at: nowStamp() });
      log(ctx.user, `version.${seg[2]}`, `Version ${v.no}`, decision === 'approved' ? 'Approved' : 'Rejected with comments');
      return { ok: true };
    }
    if (method === 'POST' && seg[2] === 'publish') {
      requireRole(ctx, 'officer', 'admin');
      if (v.status !== 'approved') throw fail(409, 'Only an approved version can be published (FR-21).');
      const old = published();
      const diff = old ? compareVersions(old.id, v.id) : null;
      if (old) old.status = 'superseded';
      Object.assign(v, { status: 'published', publishedAt: nowStamp() });
      // One email per affected lecturer (FR-27, FR-28).
      const affected = new Set();
      if (diff) for (const s of [...diff.added, ...diff.removed, ...diff.moved.map((m) => m.to)]) if (s.lecturer.id) affected.add(s.lecturer.id);
      for (const lid of affected) {
        const l = db.lecturers.find((x) => x.id === lid);
        db.notifications.unshift({ id: newId('n'), lecturerId: lid, kind: 'changed', recipient: l.email, subject: `Timetable updated: version ${v.no}`, body: 'Your teaching timetable has changed. Open My timetable to see the new days, times and venues.', scheduledFor: nowStamp(), sentAt: nowStamp(), status: 'sent' });
      }
      log(ctx.user, 'version.publish', `Version ${v.no}`, `Published. ${affected.size} lecturers notified`);
      return { ok: true, notified: affected.size };
    }
    if (method === 'POST' && seg[2] === 'revise') {
      requireRole(ctx, 'officer', 'admin');
      if (!['published', 'rejected', 'superseded'].includes(v.status)) throw fail(409, 'Create a revision from a published or rejected version.');
      const no = Math.max(...db.versions.map((x) => x.no)) + 1;
      const id = `v${no}`;
      db.versions.push({ id, no, termId: v.termId, status: 'draft', basedOnId: v.id, createdBy: ctx.user.id, createdAt: nowStamp(), submittedAt: null, publishedAt: null, note: `Revision of version ${v.no}.`, decisions: [] });
      db.entries[id] = db.entries[v.id].map((e, i) => ({ ...clone(e), id: `e${no}${String(i + 1).padStart(3, '0')}` }));
      log(ctx.user, 'version.revise', `Version ${no}`, `Revision created from version ${v.no}`);
      return { ok: true, id, no };
    }
  }

  /* Records (FR-01 to FR-10) */
  const RECORDS = { departments: 'departments', programmes: 'programmes', courses: 'courses', lecturers: 'lecturers', groups: 'groups', rooms: 'rooms', allocations: 'allocations' };
  if (RECORDS[seg[0]]) {
    const list = db[RECORDS[seg[0]]];
    if (method === 'GET' && !seg[1]) {
      if (seg[0] === 'courses') {
        return list.map((c) => ({ ...c, lecturers: db.allocations.filter((a) => a.courseId === c.id).map((a) => db.lecturers.find((l) => l.id === a.lecturerId).name) }));
      }
      if (seg[0] === 'lecturers') {
        return list.map((l) => ({ ...l, courses: db.allocations.filter((a) => a.lecturerId === l.id).map((a) => courseCode(a.courseId)), account: db.users.find((u) => u.lecturerId === l.id)?.status ?? 'none' }));
      }
      return list;
    }
    if (method === 'PUT' && seg[0] === 'rooms' && seg[2] === 'department') {
      requireRole(ctx, 'hod', 'officer', 'admin');
      const room = find(list, seg[1], 'Room');
      room.departmentId = body.departmentId || null;
      log(ctx.user, 'room.assign', room.name, room.departmentId ? `Assigned to ${db.departments.find((d) => d.id === room.departmentId).name}` : 'Shared by all departments');
      return { ok: true };
    }
    requireRole(ctx, 'officer', 'admin');
    if (method === 'POST') { const item = { id: newId(seg[0].slice(0, 1)), active: true, ...body }; list.push(item); log(ctx.user, `${seg[0]}.add`, item.name || item.code || item.id, 'Added'); return { ok: true, id: item.id }; }
    const item = find(list, seg[1], 'Record');
    if (method === 'PUT') { Object.assign(item, body); log(ctx.user, `${seg[0]}.edit`, item.name || item.code || item.id, 'Updated'); return { ok: true }; }
    if (method === 'DELETE') { item.active = false; log(ctx.user, `${seg[0]}.deactivate`, item.name || item.code || item.id, 'Deactivated'); return { ok: true }; }
  }

  /* Notifications outbox (FR-26 to FR-28) */
  if (method === 'GET' && p === '/api/notifications') {
    requireRole(ctx, 'officer', 'admin');
    return { mode: db.settings.emailMode, items: db.notifications };
  }

  /* Issues inbox (FR-29) */
  if (seg[0] === 'issues') {
    requireRole(ctx, 'officer', 'admin');
    if (method === 'GET') return db.issues;
    if (method === 'POST') {
      const message = (body?.message || '').trim();
      if (!message) throw fail(400, 'Please describe the problem.');
      const issue = { id: newId('i'), source: 'staff_recorded', userId: ctx.user.id, reporterName: (body.reporterName || '').trim() || 'In person', programme: body.programme || null, level: body.level ? Number(body.level) : null, courseCode: body.courseCode || null, message, status: 'open', response: null, createdAt: nowStamp() };
      db.issues.unshift(issue);
      log(ctx.user, 'issue.record', issue.reporterName, 'Recorded an issue');
      return { ok: true, id: issue.id };
    }
    if (method === 'PUT') {
      const issue = find(db.issues, seg[1], 'Issue');
      Object.assign(issue, { status: body.status ?? issue.status, response: body.response ?? issue.response });
      log(ctx.user, 'issue.update', issue.reporterName || 'Student', `Marked ${issue.status}`);
      return { ok: true };
    }
  }

  /* Settings, users and audit (admin; FR-30, NFR-11) */
  if (seg[0] === 'settings') {
    if (method === 'GET') return db.settings;
    requireRole(ctx, 'admin');
    Object.assign(db.settings, body);
    log(ctx.user, 'settings.edit', 'Settings', Object.keys(body).join(', '));
    return { ok: true };
  }
  if (seg[0] === 'users') {
    requireRole(ctx, 'admin');
    if (method === 'GET') return db.users.map(({ password, ...u }) => u);
    const u = find(db.users, seg[1], 'User');
    Object.assign(u, { status: body.status ?? u.status, role: body.role ?? u.role });
    log(ctx.user, 'user.edit', u.username, `Status ${u.status}, role ${u.role}`);
    return { ok: true };
  }
  if (method === 'GET' && p === '/api/audit') {
    requireRole(ctx, 'admin', 'officer');
    return db.audit.map((a) => ({ ...a, userName: userName(a.userId) }));
  }

  throw fail(404, `No mock route for ${route}`);
}
