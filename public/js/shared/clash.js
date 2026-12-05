/**
 * clash.js
 *
 * What it does: checks a whole timetable version for problems. It is a plain function with no
 * browser or server code in it, so the SAME file runs in two places:
 *   - in the browser, to warn the officer instantly while editing (drag to move), and
 *   - in the Cloudflare Worker, which runs it again before saving. The server has the final say.
 *
 * Three kinds of result (spec section 9):
 *   hard      clashes that block saving and submission: room, lecturer, student group
 *   warnings  shown clearly but allowed: room too small, practical not in a lab, blocked time
 *             (Friday prayer, Saturday), lecturer not allocated, too many hours
 *   coverage  courses offered this semester that are not fully scheduled yet (FR-18)
 *
 * Used by: src/routes/entries.js, src/routes/versions.js, src/routes/dashboard.js,
 *          public/js/pages/admin-timetable.js, public/js/mock/mock-server.js
 * Implements: FR-14, FR-15, FR-16, FR-17, FR-18; business rules 8 to 12.
 */
import { overlaps, DAY_SHORT, formatRange } from './time.js';

/** "Mon 10:00 to 12:00", used inside every message so people can find the session. */
const when = (s) => `${DAY_SHORT[s.day]} ${formatRange(s.start, s.end)}`;

/**
 * Check every session of one version against each other and against the rules.
 * @param {object[]} sessions Sessions of ONE version (the shape from shared/expand.js)
 * @param {{courses: object[], allocations: {courseId, lecturerId}[], settings: {blocked, saturdayEnabled}, semester: number}} ctx
 *   courses carry id, code, title, semester, theoryHours, practicalHours, maxStudents, active
 * @returns {{hard: object[], warnings: object[], coverage: object[]}} the CheckResult in docs/api-contract.md
 */
export function checkSessions(sessions, ctx) {
  const courseById = new Map(ctx.courses.map((c) => [c.id, c]));
  const hard = [];
  const warnings = [];

  // 1. Hard clashes: compare every pair once. A faculty timetable has about 100 sessions,
  //    so about 5,000 pairs: instant, and far easier to explain than a clever index.
  for (let i = 0; i < sessions.length; i++) {
    for (let j = i + 1; j < sessions.length; j++) {
      const a = sessions[i];
      const b = sessions[j];
      if (!overlaps(a, b)) continue;            // touching (12:00 end, 12:00 start) is fine
      const pair = [a.id, b.id];
      const names = `${a.course.code} and ${b.course.code}`;
      // Every room counts, borrowed rooms included. Only general courses whose times another
      // faculty fixed (for example GST in the main auditorium) may share a hall.
      if (a.room.id === b.room.id && !(a.isFixed && b.isFixed)) {
        hard.push({ type: 'room', entryIds: pair, message: `Room clash: ${a.room.name} has ${names} at the same time (${when(a)}).` });
      }
      if (a.lecturer.id && a.lecturer.id === b.lecturer.id) {
        hard.push({ type: 'lecturer', entryIds: pair, message: `Lecturer clash: ${a.lecturer.name} is booked for ${names} at the same time (${when(a)}).` });
      }
      const shared = a.groups.filter((g) => b.groups.some((h) => h.id === g.id));
      if (shared.length) {
        hard.push({ type: 'group', entryIds: pair, message: `Student group clash: ${shared.map((g) => g.label).join(', ')} would attend ${names} at the same time (${when(a)}).` });
      }
    }
  }

  // 2. Warnings about single sessions.
  const blocked = ctx.settings.blocked || [];
  for (const s of sessions) {
    const course = courseById.get(s.course.id);
    // Expected students: the course's own limit when set, otherwise everyone in its groups (rule 9.5).
    const expected = course?.maxStudents || s.groups.reduce((n, g) => n + g.population, 0);
    if (s.room.capacity < expected) {
      warnings.push({ type: 'capacity', entryIds: [s.id], message: `Room too small: ${s.course.code} expects ${expected} students but ${s.room.name} seats ${s.room.capacity}.` });
    }
    if (s.kind === 'practical' && s.room.type !== 'lab') {
      warnings.push({ type: 'roomType', entryIds: [s.id], message: `Practical in a lecture hall: ${s.course.code} practical is in ${s.room.name}, which is not a lab.` });
    }
    const b = blocked.find((x) => overlaps(s, x));
    if (b) warnings.push({ type: 'blocked', entryIds: [s.id], message: `${s.course.code} overlaps ${b.label} (${when(b)}).` });
    if (s.day === 6 && !ctx.settings.saturdayEnabled) {
      warnings.push({ type: 'blocked', entryIds: [s.id], message: `${s.course.code} is on Saturday, which is not a teaching day.` });
    }
    // General courses from other faculties have no FCET lecturer, so there is nothing to allocate.
    if (s.lecturer.id && !ctx.allocations.some((a) => a.courseId === s.course.id && a.lecturerId === s.lecturer.id)) {
      warnings.push({ type: 'allocation', entryIds: [s.id], message: `${s.lecturer.name} is not allocated to ${s.course.code} this term.` });
    }
  }

  // 3. Coverage: scheduled minutes against required minutes for every course offered this semester.
  const minutes = {};
  for (const s of sessions) minutes[s.course.id] = (minutes[s.course.id] || 0) + (s.end - s.start);
  const coverage = [];
  for (const c of ctx.courses) {
    if (c.semester !== ctx.semester || c.active === false) continue;
    const required = (c.theoryHours + c.practicalHours) * 60;
    const scheduled = minutes[c.id] || 0;
    if (scheduled < required) {
      coverage.push({ course: { id: c.id, code: c.code, title: c.title }, requiredMinutes: required, scheduledMinutes: scheduled });
    } else if (scheduled > required) {
      const ids = sessions.filter((s) => s.course.id === c.id).map((s) => s.id);
      warnings.push({ type: 'duration', entryIds: ids, message: `${c.code} has ${scheduled / 60} hours scheduled but needs ${required / 60}.` });
    }
  }
  return { hard, warnings, coverage };
}
