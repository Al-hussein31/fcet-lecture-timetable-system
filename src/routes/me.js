/**
 * me.js (routes)
 *
 * What it does: a lecturer's own pages: their weekly timetable and courses, the emails the
 * system sent them, and their problem reports. Every query is limited to the signed-in
 * lecturer, so nobody can read another lecturer's data by changing an id.
 *
 * Used by: lecturer/my-timetable.html, lecturer/profile.html, lecturer/issues.html
 * Implements: FR-24, FR-25, FR-26, FR-29.
 */
import { fail } from '../lib/respond.js';
import { newId } from '../lib/ids.js';
import { loadEntries, sessionsOf, publishedVersion } from '../lib/store.js';
import { courseCodeOfEntry } from './public.js';
import { issueShape, readMessage } from './issues.js';
import { lagosStamp } from '../../public/js/shared/time.js';

/**
 * The lecturer record of the signed-in user.
 * @param {object} ctx
 * @param {object} state
 * @returns {object} Lecturer
 */
function myLecturer(ctx, state) {
  const l = state.lecturers.find((x) => x.id === ctx.user.lecturerId);
  if (!l) throw fail(404, 'Your lecturer record was not found. Contact the timetable officer.');
  return l;
}

/** GET /api/me/timetable */
export async function timetable(ctx) {
  const state = await ctx.state();
  const l = myLecturer(ctx, state);
  const v = publishedVersion(state);
  const sessions = v ? sessionsOf(state, await loadEntries(ctx.db, v.id), v.id).filter((s) => s.lecturer.id === l.id) : [];
  const courses = state.allocations.filter((a) => a.lecturerId === l.id)
    .map((a) => state.courses.find((c) => c.id === a.courseId)).filter(Boolean);
  return {
    lecturer: { staffId: l.staffId, name: l.name, email: l.email, department: state.departments.find((d) => d.id === l.departmentId)?.name ?? '', specialisation: l.specialisation },
    courses: courses.map((c) => ({ id: c.id, code: c.code, title: c.title, creditUnits: c.creditUnits, sessionType: c.sessionType })),
    sessions,
  };
}

/** GET /api/me/notifications: the last 100 emails to this lecturer. */
export async function notifications(ctx) {
  const rows = (await ctx.db.prepare('SELECT * FROM notifications WHERE lecturer_id = ? ORDER BY scheduled_for DESC, rowid DESC LIMIT 100').bind(ctx.user.lecturerId).all()).results;
  return rows.map(notificationShape);
}

/**
 * One notifications row in the shape the pages use.
 * @param {object} n database row
 * @returns {object}
 */
export function notificationShape(n) {
  return { id: n.id, lecturerId: n.lecturer_id, kind: n.kind, subject: n.subject, body: n.body, recipient: n.recipient,
    scheduledFor: n.scheduled_for, sentAt: n.sent_at, status: n.status, attempts: n.attempts, error: n.error || undefined };
}

/** GET /api/me/issues: this lecturer's own reports. */
export async function issues(ctx) {
  return (await ctx.db.prepare('SELECT * FROM issues WHERE user_id = ? ORDER BY created_at DESC, rowid DESC').bind(ctx.user.id).all()).results.map(issueShape);
}

/** POST /api/me/issues: report a problem, optionally about one of their sessions. */
export async function report(ctx) {
  const state = await ctx.state();
  const l = myLecturer(ctx, state);
  const message = readMessage(ctx.body);
  const courseCode = await courseCodeOfEntry(ctx.db, ctx.body.entryId, publishedVersion(state)?.id, l.id);
  const id = newId('i');
  await ctx.db.prepare(
    `INSERT INTO issues (id, source, user_id, reporter_name, entry_id, course_code, message, status, created_at)
     VALUES (?, 'lecturer', ?, ?, ?, ?, ?, 'open', ?)`,
  ).bind(id, ctx.user.id, l.name, courseCode ? ctx.body.entryId : null, courseCode, message, lagosStamp()).run();
  return { ok: true, id };
}
