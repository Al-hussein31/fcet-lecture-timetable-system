/**
 * time.js
 *
 * What it does: small helpers for times and days that the whole system shares.
 *
 * Two decisions make the rest of the code simple:
 *   1. A time of day is stored as MINUTES FROM MIDNIGHT. 10:00 is 600, 13:30 is 810.
 *      Comparing and subtracting plain numbers is much easier than comparing "10:00" strings.
 *   2. A day is a number: 1 = Monday ... 6 = Saturday (7 = Sunday, only used by the clock).
 *
 * This file is a "shared" module: the browser uses it for instant feedback and the server
 * (Plan 2) imports the very same file, so both sides always agree.
 *
 * Used by: week-grid.js, rooms.js, board.js, the clash checker, most pages.
 * Implements: FR-12 (each entry has day, start and end time), supports FR-15, FR-16, FR-17 (overlap rule).
 */

/** Full day names. Index 0 is empty on purpose so that DAY_NAMES[1] is "Monday". */
export const DAY_NAMES = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** Short day names for grid headers. DAY_SHORT[1] is "Mon". */
export const DAY_SHORT = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/**
 * Days used by the timetable, including Saturday when it is enabled separately.
 * @param {{teachingDays:number[], saturdayEnabled?:boolean}} settings
 * @returns {number[]} days in week order
 */
export function teachingDaysOf({ teachingDays, saturdayEnabled }) {
  const days = new Set(teachingDays);
  if (saturdayEnabled) days.add(6);
  return [...days].sort((a, b) => a - b);
}

/**
 * Convert "HH:MM" into minutes from midnight.
 * @param {string} hhmm for example "08:30"
 * @returns {number} for example 510
 */
export function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/**
 * Convert minutes from midnight into "HH:MM" (always two digits each).
 * @param {number} min for example 510
 * @returns {string} for example "08:30"
 */
export function toHHMM(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Write a time range in plain words, for example "10:00 to 12:00".
 * (We write "to" instead of a dash, which also reads better for screen readers.)
 * @param {number} start minutes from midnight
 * @param {number} end minutes from midnight
 * @returns {string}
 */
export function formatRange(start, end) {
  return `${toHHMM(start)} to ${toHHMM(end)}`;
}

/**
 * Do two sessions overlap in time?
 *
 * The rule: same day AND each one starts before the other ends.
 * Because we use "<" and not "<=", a lecture ending at 12:00 and the next starting at 12:00
 * do NOT overlap. That is exactly how real back-to-back lectures work.
 *
 * @param {{day:number,start:number,end:number}} a
 * @param {{day:number,start:number,end:number}} b
 * @returns {boolean} true when they clash in time
 */
export function overlaps(a, b) {
  return a.day === b.day && a.start < b.end && b.start < a.end;
}

/**
 * The current day and time in Lagos (Nigeria), whatever time zone the computer or server is in.
 *
 * Nigeria is always UTC+1 and has no daylight saving time, so we can simply add 60 minutes to
 * UTC. (Cloudflare servers run on UTC, so this matters for the reminder emails in Plan 2.)
 *
 * @param {Date} [date] the moment to convert; defaults to now
 * @returns {{day:number, minutes:number, isoDate:string}} day 1 (Mon) to 7 (Sun), minutes from midnight, "YYYY-MM-DD"
 */
export function lagosNow(date = new Date()) {
  const lagos = new Date(date.getTime() + 60 * 60 * 1000); // shift by one hour, then read the UTC fields
  const jsDay = lagos.getUTCDay();                          // JavaScript: 0 = Sunday ... 6 = Saturday
  return {
    day: jsDay === 0 ? 7 : jsDay,                           // our numbering: 1 = Monday ... 7 = Sunday
    minutes: lagos.getUTCHours() * 60 + lagos.getUTCMinutes(),
    isoDate: lagos.toISOString().slice(0, 10),
  };
}

/**
 * Read a demo time from the address bar ("?at=2026-12-07T10:15"), meaning Lagos time.
 * Returns null for anything that is not a real date and time, so a mistyped link falls back
 * to the real clock instead of breaking the page.
 * @param {string|null} text
 * @returns {Date|null}
 */
export function parseLagosTime(text) {
  if (!text || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(text)) return null;
  const date = new Date(`${text}:00+01:00`);              // +01:00 is Lagos time
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * A Lagos date and time stamp, "YYYY-MM-DDTHH:MM", the format every record in the system uses
 * (createdAt, publishedAt, ...). Readable in the database and sorts correctly as text.
 * @param {Date} [date] defaults to now
 * @returns {string}
 */
export function lagosStamp(date = new Date()) {
  return new Date(date.getTime() + 60 * 60 * 1000).toISOString().slice(0, 16);
}
