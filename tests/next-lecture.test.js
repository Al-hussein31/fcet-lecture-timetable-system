/**
 * next-lecture.test.js
 *
 * What it checks: nextLecture(), which finds a lecturer's next lecture from "now" for the
 * countdown card on My timetable. Lectures repeat every week, so after Friday it wraps round
 * to the next Monday.
 *
 * Implements: FR-24, FR-25 (personal timetable), supports FR-26 (reminders use the same idea).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextLecture } from '../public/js/shared/next-lecture.js';

const s = (id, day, start, end) => ({ id, day, start, end });
const week = [s('mon10', 1, 600, 720), s('mon14', 1, 840, 960), s('wed08', 3, 480, 600)];

test('later the same day: the next lecture and the minutes until it', () => {
  assert.deepEqual(nextLecture(week, { day: 1, minutes: 815 }), { session: week[1], minutesUntil: 25, inProgress: false });
});

test('a lecture happening now is returned as in progress', () => {
  const r = nextLecture(week, { day: 1, minutes: 630 });
  assert.equal(r.session.id, 'mon10');
  assert.equal(r.inProgress, true);
  assert.equal(r.minutesUntil, 0);
});

test('after the last lecture of the day it looks at later days', () => {
  const r = nextLecture(week, { day: 1, minutes: 1000 });
  assert.equal(r.session.id, 'wed08');
  assert.equal(r.minutesUntil, (24 * 60 - 1000) + 24 * 60 + 480);
});

test('after Friday it wraps round to the next week', () => {
  const r = nextLecture(week, { day: 6, minutes: 600 });
  assert.equal(r.session.id, 'mon10');
  assert.equal(r.minutesUntil, (24 * 60 - 600) + 24 * 60 + 600);
});

test('no lectures at all gives null', () => {
  assert.equal(nextLecture([], { day: 1, minutes: 600 }), null);
});
