/**
 * public.js (routes)
 *
 * What it does: the routes anyone can use without signing in: the published timetable
 * (by programme and level, room or lecturer), the "Now and next" board, the facts the pages
 * need to draw themselves (meta), and the student problem report form.
 *
 * Used by: index.html, board.html, and every page through api.js (meta)
 * Implements: FR-23 (view published timetable), FR-29 (students report problems, unverified).
 */
import { fail } from '../lib/respond.js';
import { newId } from '../lib/ids.js';
import { sha256 } from '../lib/passwords.js';
import { loadEntries, sessionsOf, publishedVersion } from '../lib/store.js';
import { lagosStamp, teachingDaysOf } from '../../public/js/shared/time.js';

/** Most reports one connection may send per hour, so the inbox cannot be flooded. */
const REPORTS_PER_HOUR = 5;

/**
 * Sessions of the published version, or [] before anything is published.
 * @param {object} ctx route context
 * @returns {Promise<{state: object, sessions: object[]}>}
 */
async function publishedSessions(ctx) {
  const state = await ctx.state();
  const v = publishedVersion(state);
  if (!v) return { state, sessions: [] };
  return { state, sessions: sessionsOf(state, await loadEntries(ctx.db, v.id), v.id) };
}

/** GET /api/public/meta: what every page needs to draw itself. */
export async function meta(ctx) {
  const state = await ctx.state();
  const v = publishedVersion(state);
  const s = state.settings;
  return {
    term: state.term ? { id: state.term.id, name: state.term.name } : null,
    version: v ? { id: v.id, no: v.no, publishedAt: v.publishedAt } : null,
    programmes: state.programmes.filter((p) => p.active).map((p) => ({
      id: p.id, code: p.code, name: p.name, department: state.departments.find((d) => d.id === p.departmentId)?.name ?? '',
    })),
    levels: [100, 200, 300, 400],
    rooms: state.rooms.filter((r) => r.active).map((r) => ({ id: r.id, name: r.name })),
    lecturers: state.lecturers.filter((l) => l.active).map((l) => ({ id: l.id, name: l.name })),
    settings: { teachingDays: teachingDaysOf(s), dayStart: s.dayStart, dayEnd: s.dayEnd, step: s.step, blocked: s.blocked, emailDomain: s.emailDomain },
  };
}

/** GET /api/public/timetable?programme=SEN&level=300 (or ?room=, or ?lecturer=). */
export async function timetable(ctx) {
  const { sessions } = await publishedSessions(ctx);
  const q = ctx.query;
  let list = sessions;
  if (q.programme && q.level) list = list.filter((s) => s.groups.some((g) => g.programme === q.programme && g.level === Number(q.level)));
  else if (q.room) list = list.filter((s) => s.room.id === q.room);
  else if (q.lecturer) list = list.filter((s) => s.lecturer.id === q.lecturer);
  return { sessions: list };
}

/** GET /api/public/board: every published session and the faculty's own rooms (the page picks today). */
export async function board(ctx) {
  const { state, sessions } = await publishedSessions(ctx);
  return { rooms: state.rooms.filter((r) => r.active && !r.isExternal), sessions };
}

/**
 * POST /api/public/issues: a student reports a problem. Stored as an unverified "student"
 * report. Only a hash of the IP address is kept, to limit reports per connection.
 */
export async function studentIssue(ctx) {
  const b = ctx.body;
  const message = String(b.message ?? '').trim();
  if (!message) throw fail(400, 'Please describe the problem.');
  if (message.length > 2000) throw fail(400, 'Please keep the message under 2,000 characters.');
  const state = await ctx.state();
  const prog = state.programmes.find((p) => p.id === b.programmeId);
  const level = Number(b.level);
  if (!prog || ![100, 200, 300, 400].includes(level)) throw fail(400, 'Please choose your programme and level.');

  const ipHash = await sha256(ctx.request.headers.get('CF-Connecting-IP') || 'local');
  const since = lagosStamp(new Date(Date.now() - 3600 * 1000));
  const recent = await ctx.db.prepare('SELECT COUNT(*) AS n FROM issues WHERE ip_hash = ? AND created_at >= ?').bind(ipHash, since).first('n');
  if (recent >= REPORTS_PER_HOUR) throw fail(429, 'Too many reports from this connection. Try again later.');

  const courseCode = await courseCodeOfEntry(ctx.db, b.entryId, publishedVersion(state)?.id);
  const id = newId('i');
  await ctx.db.prepare(
    `INSERT INTO issues (id, source, user_id, reporter_name, reporter_programme, reporter_level, entry_id, course_code, message, status, created_at, ip_hash)
     VALUES (?, 'student', NULL, ?, ?, ?, ?, ?, ?, 'open', ?, ?)`,
  ).bind(id, String(b.name ?? '').trim().slice(0, 100), prog.code, level, courseCode ? b.entryId : null, courseCode, message, lagosStamp(), ipHash).run();
  return { ok: true, id };
}

/**
 * Resolve the optional session on the report against what the caller can see. An old page
 * may still report a problem after its timetable is replaced, without attaching the session.
 * @param {D1Database} db
 * @param {string|undefined} entryId
 * @param {string|undefined} versionId the visible published version
 * @param {string|null} [lecturerId] restrict lecturer reports to their own sessions
 * @returns {Promise<string|null>}
 */
export async function courseCodeOfEntry(db, entryId, versionId, lecturerId = null) {
  if (!entryId || typeof entryId !== 'string' || !versionId) return null;
  return db.prepare(`SELECT c.code FROM timetable_entries e JOIN courses c ON c.id = e.course_id
    JOIN timetable_versions v ON v.id = e.version_id
    WHERE e.id = ? AND v.id = ? AND v.status = 'published' AND (? IS NULL OR e.lecturer_id = ?)`)
    .bind(entryId, versionId, lecturerId, lecturerId).first('code');
}
