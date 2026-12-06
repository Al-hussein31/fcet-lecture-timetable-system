/**
 * entries.js (routes)
 *
 * What it does: adds, moves and removes sessions in a DRAFT timetable version. Before anything
 * is saved the server builds the timetable as it would look after the change and runs the
 * shared clash checker on it. A hard clash (room, lecturer or student group) refuses the save
 * with a message naming both sessions (decision 1: no override). Warnings never block.
 *
 * Nothing is written until every check has passed, and the session, its student groups and
 * the audit row are written in one batch, so a refused or failed save leaves the draft exactly
 * as it was.
 *
 * Used by: admin/timetable.html (the editor)
 * Implements: FR-12, FR-13, FR-14 to FR-17, NFR-07, NFR-11.
 */
import { fail } from '../lib/respond.js';
import { newId } from '../lib/ids.js';
import { logStatement, saveGuarded } from '../lib/audit.js';
import { loadEntries, sessionsOf, checkContext } from '../lib/store.js';
import { findVersion, unchangedDraft } from './versions.js';
import { checkSessions } from '../../public/js/shared/clash.js';
import { DAY_SHORT, formatRange } from '../../public/js/shared/time.js';

/**
 * The version from the address, which must be a draft.
 * @param {object} state
 * @param {string} id
 * @returns {object} Version
 */
function draftVersion(state, id) {
  const v = findVersion(state, id);
  if (v.status !== 'draft') throw fail(409, `Version ${v.no} is ${v.status}. Only drafts can be edited. Create a revision to make changes.`);
  return v;
}

/**
 * Check the request body and turn it into an entry. Same rules and messages as the design
 * mock, so the editor shows the same text.
 * @param {object} b request body
 * @param {object} state
 * @returns {object} entry without id
 */
function readEntry(b, state) {
  const e = {
    courseId: b.courseId, lecturerId: b.lecturerId || null, roomId: b.roomId,
    groupIds: Array.isArray(b.groupIds) ? [...new Set(b.groupIds)] : [],
    day: Number(b.day), start: Number(b.start), end: Number(b.end), kind: b.kind,
  };
  const s = state.settings;
  if (!state.courses.some((c) => c.id === e.courseId)) throw fail(400, 'Choose a course from the list.');
  if (!state.rooms.some((r) => r.id === e.roomId)) throw fail(400, 'Choose a room from the list.');
  if (!e.groupIds.length || !e.groupIds.every((g) => typeof g === 'string' && state.groups.some((x) => x.id === g))) throw fail(400, 'Choose at least one student group.');
  if (e.groupIds.length > 40) throw fail(400, 'Choose at most 40 student groups.');
  if (e.lecturerId && !state.lecturers.some((l) => l.id === e.lecturerId)) throw fail(400, 'Choose a lecturer from the list.');
  if (!Number.isInteger(e.day) || e.day < 1 || e.day > 7) throw fail(400, 'Choose a day from Monday to Sunday.');
  if (e.kind !== 'theory' && e.kind !== 'practical') throw fail(400, 'Choose theory or practical.');
  if (!Number.isInteger(e.start) || !Number.isInteger(e.end) || !(e.end > e.start)) throw fail(400, 'End time must be after start time.');
  if (e.start < s.dayStart || e.end > s.dayEnd) throw fail(400, 'The session must start and finish within the teaching day (it runs past the end of the teaching day or starts too early).');
  return e;
}

/**
 * Refuse the change if it creates a hard clash involving this session.
 * @param {object} state
 * @param {object[]} entries the whole version AFTER the change
 * @param {string} versionId
 * @param {string} entryId the session being saved
 */
function refuseClashes(state, entries, versionId, entryId) {
  const result = checkSessions(sessionsOf(state, entries, versionId), checkContext(state));
  const mine = result.hard.filter((h) => h.entryIds.includes(entryId));
  if (mine.length) throw fail(409, mine.map((h) => h.message).join(' '));
}

/** The SQL to store a session's student groups: one statement (at most 40 groups = 80 values; D1 allows 100). */
function groupStatements(db, entryId, groupIds) {
  return [db.prepare(`INSERT INTO entry_groups (entry_id, group_id) VALUES ${groupIds.map(() => '(?, ?)').join(', ')}`)
    .bind(...groupIds.flatMap((g) => [entryId, g]))];
}

/** "CMP 301 Mon 10:00 to 12:00" for the audit log. */
const describe = (state, e) => `${state.courses.find((c) => c.id === e.courseId)?.code ?? ''} ${DAY_SHORT[e.day]} ${formatRange(e.start, e.end)}`;

/** Save an audited draft change only if the checked entries and status still match. */
async function saveEntryChange(ctx, version, entries, action, details, statements) {
  await saveGuarded(ctx.db, [
    logStatement(ctx.db, ctx.user, action, `Version ${version.no}`, details, unchangedDraft(version.id, entries)),
    ...statements,
  ], fail(409, 'The draft changed. Reload it and try again.'));
}

/** POST /api/versions/:id/entries: add a session. */
export async function add(ctx) {
  const state = await ctx.state();
  const v = draftVersion(state, ctx.params.id);
  const data = readEntry(ctx.body, state);
  const entry = { id: newId('e'), ...data, isFixed: false, note: '' };
  const entries = await loadEntries(ctx.db, v.id);
  refuseClashes(state, [...entries, entry], v.id, entry.id);
  const db = ctx.db;
  await saveEntryChange(ctx, v, entries, 'entry.add', describe(state, entry), [
    db.prepare(`INSERT INTO timetable_entries (id, version_id, course_id, lecturer_id, room_id, day, start_min, end_min, kind, is_fixed, note)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, '')`)
      .bind(entry.id, v.id, entry.courseId, entry.lecturerId, entry.roomId, entry.day, entry.start, entry.end, entry.kind),
    ...groupStatements(db, entry.id, entry.groupIds),
  ]);
  return { ok: true, id: entry.id };
}

/** PUT /api/versions/:id/entries/:entryId: change or move a session. */
export async function edit(ctx) {
  const state = await ctx.state();
  const v = draftVersion(state, ctx.params.id);
  const data = readEntry(ctx.body, state);
  const entries = await loadEntries(ctx.db, v.id);
  const old = entries.find((e) => e.id === ctx.params.entryId);
  if (!old) throw fail(404, 'Session not found.');
  if (old.isFixed) throw fail(409, 'This session is fixed by another faculty.');
  const entry = { ...old, ...data };              // keeps isFixed and the note
  refuseClashes(state, entries.map((e) => (e.id === old.id ? entry : e)), v.id, entry.id);
  const db = ctx.db;
  await saveEntryChange(ctx, v, entries, 'entry.edit', describe(state, entry), [
    db.prepare(`UPDATE timetable_entries SET course_id = ?, lecturer_id = ?, room_id = ?, day = ?, start_min = ?, end_min = ?, kind = ?
                 WHERE id = ? AND version_id = ?`)
      .bind(entry.courseId, entry.lecturerId, entry.roomId, entry.day, entry.start, entry.end, entry.kind, entry.id, v.id),
    db.prepare('DELETE FROM entry_groups WHERE entry_id = ?').bind(entry.id),
    ...groupStatements(db, entry.id, entry.groupIds),
  ]);
  return { ok: true, id: entry.id };
}

/** DELETE /api/versions/:id/entries/:entryId: remove a session from a draft. */
export async function remove(ctx) {
  const state = await ctx.state();
  const v = draftVersion(state, ctx.params.id);
  const entries = await loadEntries(ctx.db, v.id);
  const entry = entries.find((e) => e.id === ctx.params.entryId);
  if (!entry) throw fail(404, 'Session not found.');
  if (entry.isFixed) throw fail(409, 'This session is fixed by another faculty.');
  await saveEntryChange(ctx, v, entries, 'entry.delete', `Removed ${describe(state, entry)}`, [
    ctx.db.prepare('DELETE FROM timetable_entries WHERE id = ? AND version_id = ?').bind(entry.id, v.id),   // its groups go with it (ON DELETE CASCADE)
  ]);
  return { ok: true };
}
