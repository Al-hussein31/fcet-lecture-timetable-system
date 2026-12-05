/**
 * issues.js (routes)
 *
 * What it does: problem reports about the timetable (FR-29), from three sources:
 *   lecturer        sent from the lecturer's own Issues page (see me.js)
 *   student         sent from the public timetable, unverified (see public.js)
 *   staff_recorded  typed in by the officer for someone who reported in person (course reps)
 * The officer reads them all here, answers, and marks them in review, resolved or dismissed.
 *
 * Used by: admin/issues.html
 * Implements: FR-29, NFR-11.
 */
import { fail } from '../lib/respond.js';
import { newId } from '../lib/ids.js';
import { logStatement } from '../lib/audit.js';
import { lagosStamp } from '../../public/js/shared/time.js';

const STATUSES = ['open', 'in_review', 'resolved', 'dismissed'];

/**
 * One issue row in the shape the pages use.
 * @param {object} r database row
 * @returns {object} Issue
 */
export function issueShape(r) {
  return {
    id: r.id, source: r.source, userId: r.user_id, reporterName: r.reporter_name, programme: r.reporter_programme,
    level: r.reporter_level, entryId: r.entry_id, courseCode: r.course_code, message: r.message, status: r.status,
    response: r.response, createdAt: r.created_at,
  };
}

/**
 * The message from a request body: required, and not a novel.
 * @param {object} body
 * @returns {string}
 */
export function readMessage(body) {
  const message = String(body.message ?? '').trim();
  if (!message) throw fail(400, 'Please describe the problem.');
  if (message.length > 2000) throw fail(400, 'Please keep the message under 2,000 characters.');
  return message;
}

/** GET /api/issues: every report, newest first. */
export async function list(ctx) {
  return (await ctx.db.prepare('SELECT * FROM issues ORDER BY created_at DESC, rowid DESC').all()).results.map(issueShape);
}

/** POST /api/issues: the officer records a report made in person. */
export async function record(ctx) {
  const b = ctx.body;
  const message = readMessage(b);
  const name = String(b.reporterName ?? '').trim().slice(0, 100) || 'In person';
  const level = b.level ? Number(b.level) : null;
  const id = newId('i');
  await ctx.db.batch([
    ctx.db.prepare(`INSERT INTO issues (id, source, user_id, reporter_name, reporter_programme, reporter_level, course_code, message, status, created_at)
                    VALUES (?, 'staff_recorded', ?, ?, ?, ?, ?, ?, 'open', ?)`)
      .bind(id, ctx.user.id, name, b.programme ? String(b.programme).slice(0, 10) : null, Number.isInteger(level) ? level : null,
        b.courseCode ? String(b.courseCode).slice(0, 12) : null, message, lagosStamp()),
    logStatement(ctx.db, ctx.user, 'issue.record', name, 'Recorded an issue'),
  ]);
  return { ok: true, id };
}

/** PUT /api/issues/:id: change the status and/or the answer. */
export async function update(ctx) {
  const row = await ctx.db.prepare('SELECT * FROM issues WHERE id = ?').bind(ctx.params.id).first();
  if (!row) throw fail(404, 'Issue not found.');
  const status = ctx.body.status ?? row.status;
  if (!STATUSES.includes(status)) throw fail(400, 'Choose a status from the list.');
  const response = ctx.body.response === undefined ? row.response : (ctx.body.response === null ? null : String(ctx.body.response).slice(0, 2000));
  await ctx.db.batch([
    ctx.db.prepare('UPDATE issues SET status = ?, response = ? WHERE id = ?').bind(status, response, row.id),
    logStatement(ctx.db, ctx.user, 'issue.update', row.reporter_name || 'Student', `Marked ${status.replace('_', ' ')}`),
  ]);
  return { ok: true };
}
