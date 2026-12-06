/**
 * board.js
 *
 * What it does: decides what the "Now and next" departure board shows for each room.
 *   current = the lecture happening in that room right now (start counts, end does not,
 *             so at exactly 12:00 the 12:00 lecture is "now", not the one that just ended)
 *   next    = the next lecture later today in that room
 *
 * Used by: board.html. Pure logic, unit tested in tests/board.test.js.
 * Implements: FR-22, FR-23 (published timetable visible to everyone without login).
 */

/**
 * Build one board row per room.
 * @param {{id,name}[]} rooms rooms to show, in display order
 * @param {{id,day,start,end,room:{id}}[]} sessions published sessions (any day)
 * @param {{day:number, minutes:number}} now from lagosNow(): day 1 (Mon) to 7 (Sun), minutes from midnight
 * @returns {{room, current: object|null, next: object|null}[]}
 */
export function boardRows(rooms, sessions, now) {
  const today = sessions.filter((s) => s.day === now.day).sort((a, b) => a.start - b.start);
  return rooms.map((room) => {
    const here = today.filter((s) => s.room.id === room.id);
    const current = here.find((s) => s.start <= now.minutes && now.minutes < s.end) ?? null;
    const next = here.find((s) => s.start > now.minutes) ?? null;
    return { room, current, next };
  });
}
