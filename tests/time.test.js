/**
 * time.test.js
 *
 * What it checks: the time helpers in public/js/shared/time.js. These sit under every clash
 * check, so the edge cases matter: back-to-back lectures must NOT count as a clash, and the
 * Lagos clock must be right even near midnight.
 *
 * Implements: FR-12, FR-15, FR-16, FR-17 (supporting logic)
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toMinutes, toHHMM, formatRange, overlaps, DAY_NAMES, DAY_SHORT, lagosNow } from '../public/js/shared/time.js';

test('toMinutes turns "HH:MM" into minutes from midnight', () => {
  assert.equal(toMinutes('08:00'), 480);
  assert.equal(toMinutes('18:30'), 1110);
});

test('toHHMM turns minutes back into "HH:MM" with leading zeros', () => {
  assert.equal(toHHMM(630), '10:30');
  assert.equal(toHHMM(480), '08:00');
});

test('formatRange writes a range in words, without dashes', () => {
  assert.equal(formatRange(600, 720), '10:00 to 12:00');
});

test('back-to-back sessions do not overlap', () => {
  assert.equal(overlaps({ day: 1, start: 600, end: 720 }, { day: 1, start: 720, end: 840 }), false);
});

test('partly overlapping sessions on the same day overlap', () => {
  assert.equal(overlaps({ day: 1, start: 600, end: 720 }, { day: 1, start: 660, end: 780 }), true);
});

test('same times on different days do not overlap', () => {
  assert.equal(overlaps({ day: 1, start: 600, end: 720 }, { day: 2, start: 600, end: 720 }), false);
});

test('a session inside another overlaps', () => {
  assert.equal(overlaps({ day: 3, start: 480, end: 720 }, { day: 3, start: 540, end: 600 }), true);
});

test('day names start at index 1 for Monday', () => {
  assert.equal(DAY_NAMES[1], 'Monday');
  assert.equal(DAY_SHORT[5], 'Fri');
});

test('lagosNow converts UTC to Lagos time (UTC+1)', () => {
  assert.deepEqual(lagosNow(new Date('2026-12-07T09:15:00Z')), { day: 1, minutes: 615, isoDate: '2026-12-07' });
});

test('lagosNow rolls over midnight into the next Lagos day', () => {
  assert.deepEqual(lagosNow(new Date('2026-12-06T23:30:00Z')), { day: 1, minutes: 30, isoDate: '2026-12-07' });
});

test('lagosNow reports Sunday as day 7', () => {
  assert.equal(lagosNow(new Date('2026-12-06T12:00:00Z')).day, 7);
});

test('parseLagosTime reads "?at=" demo times as Lagos time and rejects nonsense', async () => {
  const { parseLagosTime } = await import('../public/js/shared/time.js');
  assert.equal(parseLagosTime('2026-12-07T10:15').toISOString(), '2026-12-07T09:15:00.000Z');
  assert.equal(parseLagosTime('garbage'), null);
  assert.equal(parseLagosTime('2026-13-45T99:99'), null);
  assert.equal(parseLagosTime(null), null);
});
