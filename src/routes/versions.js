/**
 * versions.js (routes)
 *
 * What it does: timetable versions and the approval workflow.
 *
 *   draft --submit (no hard clashes)--> submitted --approve--> approved --publish--> published
 *                                           |                                           |
 *                                           +--reject (comments required)--> rejected    +--(next publish)--> superseded
 *   published, rejected or superseded --revise--> a new draft copy (version number + 1)
 *
 * The server enforces every arrow: only drafts change, only approved versions are published
 * (FR-21), and every step is written to the audit log (NFR-11). Publishing emails the
 * lecturers whose sessions changed (FR-27, FR-28).
 *
 * Used by: admin/dashboard.html, admin/timetable.html, admin/versions.html, admin/review.html
 * Implements: FR-11, FR-18 to FR-22, FR-27, FR-28; spec section 11.
 */
import { fail } from '../lib/respond.js';
import { newId } from '../lib/ids.js';
import { logStatement, saveGuarded } from '../lib/audit.js';
import { emailStatements, deliverPending } from '../lib/email.js';
import { loadEntries, sessionsOf, publishedVersion, checkContext } from '../lib/store.js';
import { checkSessions } from '../../public/js/shared/clash.js';
import { compareSessions, affectedLecturers } from '../../public/js/shared/diff.js';
import { DAY_SHORT, formatRange, lagosStamp } from '../../public/js/shared/time.js';

/**
 * A version by id, or a 404.
 * @param {object} state
 * @param {string} id
 * @returns {object} Version
 */
export function findVersion(state, id) {
  const v = state.versions.find((x) => x.id === id);
  if (!v) throw fail(404, 'Version not found.');
  return v;
}

/**
 * The Sessions of one version.
 * @param {object} ctx route context
 * @param {object} state
 * @param {string} versionId
 * @returns {Promise<object[]>}
 */
export async function versionSessions(ctx, state, versionId) {
  return sessionsOf(state, await loadEntries(ctx.db, versionId), versionId);
}

/**
 * Require the version to still be a draft with the same entries and group links that were checked.
 * @param {string} versionId
 * @param {object[]} entries the ordered result of loadEntries()
 * @returns {{condition:string, values:unknown[]}}
 */
export function unchangedDraft(versionId, entries) {
  const snapshot = entries.map((e) => [e.id, e.courseId, e.lecturerId, e.roomId, e.day, e.start, e.end,
    e.kind, Number(e.isFixed), e.note, e.groupIds]);
  return {
    condition: `EXISTS (SELECT 1 FROM timetable_versions WHERE id = ? AND status = 'draft')
      AND (SELECT json_group_array(json_array(id, course_id, lecturer_id, room_id, day, start_min,
                  end_min, kind, is_fixed, COALESCE(note, ''), json((
                    SELECT json_group_array(group_id) FROM (
                      SELECT group_id FROM entry_groups WHERE entry_id = e.id ORDER BY rowid
                    )
                  ))))
           FROM (SELECT * FROM timetable_entries WHERE version_id = ? ORDER BY rowid) e) = ?`,
    values: [versionId, versionId, JSON.stringify(snapshot)],
  };
}

/** GET /api/versions: newest first. */
export async function list(ctx) {
  return (await ctx.state()).versions;
}

/** GET /api/versions/:id: the version and its sessions. */
export async function get(ctx) {
  const state = await ctx.state();
  const v = findVersion(state, ctx.params.id);
  return { version: v, sessions: await versionSessions(ctx, state, v.id) };
}

/** GET /api/versions/:id/check: clashes, warnings and coverage (FR-14 to FR-18). */
export async function check(ctx) {
  const state = await ctx.state();
  const v = findVersion(state, ctx.params.id);
  return checkSessions(await versionSessions(ctx, state, v.id), checkContext(state));
}

/** GET /api/versions/compare?a=v1&b=v2: what changed from a to b. */
export async function compare(ctx) {
  const state = await ctx.state();
  const a = findVersion(state, ctx.query.a);
  const b = findVersion(state, ctx.query.b);
  return compareSessions(await versionSessions(ctx, state, a.id), await versionSessions(ctx, state, b.id));
}

/** POST /api/versions/:id/submit: send a draft to the committee. Refused while hard clashes remain. */
export async function submit(ctx) {
  const state = await ctx.state();
  const v = findVersion(state, ctx.params.id);
  if (v.status !== 'draft') throw fail(409, 'Only a draft can be submitted.');
  const entries = await loadEntries(ctx.db, v.id);
  const c = checkSessions(sessionsOf(state, entries, v.id), checkContext(state));
  if (c.hard.length) throw fail(409, `Fix the ${c.hard.length} clash${c.hard.length > 1 ? 'es' : ''} before submitting.`);
  await saveGuarded(ctx.db, [
    logStatement(ctx.db, ctx.user, 'version.submit', `Version ${v.no}`,
      `Submitted with ${c.warnings.length} warnings and ${c.coverage.length} unscheduled courses`, unchangedDraft(v.id, entries)),
    ctx.db.prepare("UPDATE timetable_versions SET status = 'submitted', submitted_at = ? WHERE id = ?").bind(lagosStamp(), v.id),
  ], fail(409, 'The draft changed. Reload it and try again.'));
  return { ok: true };
}

/**
 * POST /api/versions/:id/approve and /reject: one committee decision is enough (decision 2).
 * Rejecting needs comments, so the officer knows what to change (FR-20).
 * @param {'approved'|'rejected'} decision
 */
function decide(decision) {
  return async (ctx) => {
    const state = await ctx.state();
    const v = findVersion(state, ctx.params.id);
    if (v.status !== 'submitted') throw fail(409, 'Only a submitted version can be reviewed.');
    const comments = String(ctx.body.comments ?? '').trim().slice(0, 2000);
    if (decision === 'rejected' && !comments) throw fail(400, 'Add comments so the officer knows what to change.');
    await saveGuarded(ctx.db, [
      logStatement(ctx.db, ctx.user, decision === 'approved' ? 'version.approve' : 'version.reject', `Version ${v.no}`,
        decision === 'approved' ? 'Approved' : 'Rejected with comments', {
          condition: "EXISTS (SELECT 1 FROM timetable_versions WHERE id = ? AND status = 'submitted')",
          values: [v.id],
        }),
      ctx.db.prepare('UPDATE timetable_versions SET status = ? WHERE id = ?').bind(decision, v.id),
      ctx.db.prepare('INSERT INTO approvals (id, version_id, user_id, decision, comments, decided_at) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(newId('ap'), v.id, ctx.user.id, decision, comments, lagosStamp()),
    ], fail(409, 'Only a submitted version can be reviewed.'));
    return { ok: true };
  };
}
export const approve = decide('approved');
export const reject = decide('rejected');

/** A session's time, venue and groups for publication emails. */
const line = (s) => `${s.course.code} ${s.kind}, ${DAY_SHORT[s.day]} ${formatRange(s.start, s.end)}, ${s.room.name} (${s.groups.map((g) => g.label).join(', ')})`;

/**
 * POST /api/versions/:id/publish: make an approved version the one everybody sees. The old
 * published version becomes "superseded" and each affected lecturer gets one email.
 */
export async function publish(ctx) {
  const state = await ctx.state();
  const v = findVersion(state, ctx.params.id);
  if (v.status !== 'approved') throw fail(409, 'Only an approved version can be published (FR-21).');
  const old = publishedVersion(state, v.termId);
  const termName = state.term?.id === v.termId ? state.term.name
    : await ctx.db.prepare('SELECT name FROM terms WHERE id = ?').bind(v.termId).first('name');
  const fresh = await versionSessions(ctx, state, v.id);
  const lecturerById = new Map(state.lecturers.map((l) => [l.id, l]));
  const mails = [];

  if (old) {
    // A revision: tell each lecturer exactly what changed for them.
    const diff = compareSessions(await versionSessions(ctx, state, old.id), fresh);
    for (const lid of affectedLecturers(diff)) {
      const l = lecturerById.get(lid);
      if (!l) continue;
      const lines = [
        ...diff.added.filter((s) => s.lecturer.id === lid).map((s) => `Added: ${line(s)}`),
        ...diff.removed.filter((s) => s.lecturer.id === lid).map((s) => `Removed: ${line(s)}`),
        ...diff.moved.filter((m) => m.from.lecturer.id === lid || m.to.lecturer.id === lid)
          .map((m) => `Changed: ${line(m.from)}  now  ${line(m.to)}${m.to.lecturer.id !== lid ? ' (now taught by ' + m.to.lecturer.name + ')' : ''}`),
      ];
      mails.push({ lecturerId: lid, kind: 'changed', versionId: v.id, recipient: l.email,
        subject: `Timetable updated: version ${v.no}`,
        body: `Dear ${l.name},\n\nThe faculty timetable (${termName}) has been updated. Your changes:\n\n${lines.join('\n')}\n\nOpen My timetable to see your full week.` });
    }
  } else {
    // The first timetable of the term: everyone who teaches gets their list.
    for (const l of state.lecturers) {
      const mine = fresh.filter((s) => s.lecturer.id === l.id);
      if (!mine.length) continue;
      mails.push({ lecturerId: l.id, kind: 'published', versionId: v.id, recipient: l.email,
        subject: `Timetable published: ${termName} (version ${v.no})`,
        body: `Dear ${l.name},\n\nThe faculty timetable has been published. You have ${mine.length} teaching sessions each week:\n\n${mine.map(line).join('\n')}\n\nOpen My timetable to see your week.` });
    }
  }

  const statements = [logStatement(ctx.db, ctx.user, 'version.publish', `Version ${v.no}`, `Published. ${mails.length} lecturers notified`, {
    condition: `EXISTS (SELECT 1 FROM timetable_versions WHERE id = ? AND term_id = ? AND status = 'approved')
      AND NOT EXISTS (SELECT 1 FROM timetable_versions WHERE term_id = ? AND status = 'published' AND id IS NOT ?)
      AND (? IS NULL OR EXISTS (SELECT 1 FROM timetable_versions WHERE id = ? AND status = 'published'))`,
    values: [v.id, v.termId, v.termId, old?.id ?? null, old?.id ?? null, old?.id ?? null],
  })];
  if (old) statements.push(ctx.db.prepare("UPDATE timetable_versions SET status = 'superseded' WHERE id = ?").bind(old.id));
  statements.push(
    ctx.db.prepare("UPDATE timetable_versions SET status = 'published', published_at = ? WHERE id = ? AND status = 'approved'").bind(lagosStamp(), v.id),
  );
  await saveGuarded(ctx.db, [...statements, ...emailStatements(ctx.db, mails)],
    fail(409, 'The published timetable changed. Reload the versions and try again.'));
  ctx.waitUntil(deliverPending(ctx.db, ctx.env, state.settings));   // the rest go with the next minute's job
  return { ok: true, notified: mails.length };
}

/** POST /api/versions/:id/revise: a new draft copy of a published, rejected or superseded version. */
export async function revise(ctx) {
  const state = await ctx.state();
  const v = findVersion(state, ctx.params.id);
  if (!['published', 'rejected', 'superseded'].includes(v.status)) throw fail(409, 'Create a revision from a published or rejected version.');
  const no = Math.max(0, ...state.versions.filter((x) => x.termId === v.termId).map((x) => x.no)) + 1;
  const id = state.versions.some((x) => x.id === `v${no}`) ? newId('v') : `v${no}`;
  // Copy the sessions inside the database, keeping their order. Each copy gets the id
  // "e<version number>-<row number of the original>", which is unique and links the copied
  // student groups to the copied session.
  await ctx.db.batch([
    ctx.db.prepare(`INSERT INTO timetable_versions (id, term_id, version_no, status, based_on_id, created_by, created_at, note)
                    VALUES (?, ?, ?, 'draft', ?, ?, ?, ?)`).bind(id, v.termId, no, v.id, ctx.user.id, lagosStamp(), `Revision of version ${v.no}.`),
    ctx.db.prepare(`INSERT INTO timetable_entries (id, version_id, course_id, lecturer_id, room_id, day, start_min, end_min, kind, is_fixed, note)
                    SELECT 'e' || ? || '-' || rowid, ?, course_id, lecturer_id, room_id, day, start_min, end_min, kind, is_fixed, note
                      FROM timetable_entries WHERE version_id = ? ORDER BY rowid`).bind(no, id, v.id),
    ctx.db.prepare(`INSERT INTO entry_groups (entry_id, group_id)
                    SELECT 'e' || ? || '-' || e.rowid, eg.group_id
                      FROM entry_groups eg JOIN timetable_entries e ON e.id = eg.entry_id
                     WHERE e.version_id = ? ORDER BY eg.rowid`).bind(no, v.id),
    logStatement(ctx.db, ctx.user, 'version.revise', `Version ${no}`, `Revision created from version ${v.no}`),
  ]);
  return { ok: true, id, no };
}
