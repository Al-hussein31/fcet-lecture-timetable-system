/**
 * diff.js
 *
 * What it does: compares two versions of the timetable and says what was added, removed and
 * moved. Used when a revision is published (to email only the lecturers whose sessions
 * changed) and on the Versions page ("Compare").
 *
 * A revision copies every session under a NEW id, so sessions cannot be matched by id.
 * Instead they are matched by course, kind (theory or practical) and their order inside that
 * course: "the 1st theory session of CMP 301" in version 1 is the same as in version 2.
 *
 * Used by: src/routes/versions.js, public/js/mock/mock-server.js
 * Implements: FR-27, FR-28 (notify on change), spec section 11 (compare any two versions).
 */

/**
 * Give each session a stable key: course|kind|n.
 * @param {object[]} sessions
 * @returns {Map<string, object>}
 */
function keyed(sessions) {
  const seen = {};
  // Keep the stored order: a revision copies entries in the same order, so "the 1st theory
  // session of CMP 301" stays the 1st even after it moves to another day.
  return new Map(sessions.map((s) => {
    const k = `${s.course.id}|${s.kind}`;
    seen[k] = (seen[k] || 0) + 1;
    return [`${k}|${seen[k]}`, s];
  }));
}

/**
 * Compare an older and a newer version.
 * @param {object[]} oldSessions
 * @param {object[]} newSessions
 * @returns {{added: object[], removed: object[], moved: {from: object, to: object}[]}}
 */
export function compareSessions(oldSessions, newSessions) {
  const a = keyed(oldSessions);
  const b = keyed(newSessions);
  const added = [];
  const removed = [];
  const moved = [];
  for (const [k, s] of b) if (!a.has(k)) added.push(s);
  for (const [k, s] of a) {
    if (!b.has(k)) { removed.push(s); continue; }
    const t = b.get(k);
    // A lecturer needs to hear about changes to the booking or to who attends it.
    const beforeGroups = new Set((s.groups ?? []).map((g) => g.id));
    const afterGroups = new Set((t.groups ?? []).map((g) => g.id));
    const groupsChanged = beforeGroups.size !== afterGroups.size || [...beforeGroups].some((id) => !afterGroups.has(id));
    if (groupsChanged || s.day !== t.day || s.start !== t.start || s.end !== t.end || s.room.id !== t.room.id || s.lecturer.id !== t.lecturer.id) {
      moved.push({ from: s, to: t });
    }
  }
  return { added, removed, moved };
}

/**
 * Lecturers who must be told about a change: anyone teaching an added, removed or moved
 * session, on either side of a move. General courses (no FCET lecturer) are skipped.
 * @param {{added, removed, moved}} diff from compareSessions()
 * @returns {string[]} lecturer ids, each once
 */
export function affectedLecturers(diff) {
  const ids = new Set();
  for (const s of [...diff.added, ...diff.removed]) if (s.lecturer.id) ids.add(s.lecturer.id);
  for (const m of diff.moved) {
    if (m.from.lecturer.id) ids.add(m.from.lecturer.id);
    if (m.to.lecturer.id) ids.add(m.to.lecturer.id);
  }
  return [...ids];
}
