/**
 * next-lecture.js
 *
 * What it does: finds the next lecture (or the one happening now) from a weekly list of
 * sessions, for the countdown on a lecturer's My timetable page.
 *
 * How: think of the week as one long line of minutes, starting Monday 00:00. "Now" and each
 * lecture get a position on that line. The next lecture is the one with the smallest distance
 * ahead of now; distances that go past the end of the week wrap round to the next Monday.
 *
 * Used by: lecturer/my-timetable. Shared with the server (Plan 2).
 * Implements: FR-24, FR-25 (personal timetable).
 */

const DAY = 24 * 60;          // minutes in a day
const WEEK = 7 * DAY;         // minutes in a week

/**
 * @param {{id,day,start,end}[]} sessions one lecturer's weekly sessions
 * @param {{day:number, minutes:number}} now day 1 (Mon) to 7 (Sun), minutes from midnight
 * @returns {{session:object, minutesUntil:number, inProgress:boolean} | null}
 */
export function nextLecture(sessions, now) {
  if (!sessions.length) return null;
  const nowPos = (now.day - 1) * DAY + now.minutes;

  // A lecture already running right now comes first.
  const running = sessions.find((s) => s.day === now.day && s.start <= now.minutes && now.minutes < s.end);
  if (running) return { session: running, minutesUntil: 0, inProgress: true };

  let best = null;
  for (const s of sessions) {
    const pos = (s.day - 1) * DAY + s.start;
    const ahead = (pos - nowPos + WEEK) % WEEK;       // wrap round to next week if it is behind us
    if (!best || ahead < best.minutesUntil) best = { session: s, minutesUntil: ahead, inProgress: false };
  }
  return best;
}
