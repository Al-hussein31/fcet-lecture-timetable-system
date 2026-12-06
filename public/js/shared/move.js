/**
 * move.js
 *
 * What it does: works out where a session lands when the officer drags it to a new place in
 * the timetable editor. The session keeps its length, its start snaps to the grid (30-minute
 * steps by default), and a move that would leave the teaching day, or land on a day that is
 * not taught, is refused. A plain function, so it is easy to test and explain.
 *
 * Used by: public/js/pages/admin-timetable.js (drag to move)
 * Implements: FR-13 (change a session's day and time), NFR-01 (easy editing).
 */

/**
 * The new day and times for a dragged session, or null if it cannot go there.
 * @param {{day:number, start:number, end:number, isFixed?:boolean}} session where it is now
 * @param {number} day the day column it was dropped on (1 = Monday)
 * @param {number} start minutes from midnight where its top edge was dropped
 * @param {{teachingDays:number[], saturdayEnabled?:boolean, dayStart:number, dayEnd:number, step:number}} settings
 * @returns {{day:number, start:number, end:number}|null} null = refuse (or nothing changed)
 */
export function moveSession(session, day, start, settings) {
  if (session.isFixed) return null;
  const taught = settings.teachingDays.includes(day) || (day === 6 && settings.saturdayEnabled);
  if (!taught) return null;
  const length = session.end - session.start;
  // Snap to the nearest grid line, measured from the start of the teaching day.
  const snapped = settings.dayStart + Math.round((start - settings.dayStart) / settings.step) * settings.step;
  if (snapped < settings.dayStart || snapped + length > settings.dayEnd) return null;
  if (day === session.day && snapped === session.start) return null;
  return { day, start: snapped, end: snapped + length };
}
