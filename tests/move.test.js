/**
 * move.test.js
 *
 * What it checks: where a session lands when the officer drags it in the editor
 * (public/js/shared/move.js): same length, snapped to the grid, never outside the teaching day
 * or on a day that is not taught.
 *
 * Implements: FR-13 (change a session's time), NFR-01 (easy editing).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { moveSession } from '../public/js/shared/move.js';

const settings = { teachingDays: [1, 2, 3, 4, 5], saturdayEnabled: false, dayStart: 480, dayEnd: 1080, step: 30 };
const twoHours = { day: 1, start: 600, end: 720 };

test('keeps a 2-hour session 2 hours long', () => {
  assert.deepEqual(moveSession(twoHours, 3, 840, settings), { day: 3, start: 840, end: 960 });
});

test('snaps 10:10 to 10:00 and 10:20 to 10:30 on a 30-minute grid', () => {
  assert.deepEqual(moveSession(twoHours, 2, 610, settings), { day: 2, start: 600, end: 720 });
  assert.deepEqual(moveSession(twoHours, 2, 620, settings), { day: 2, start: 630, end: 750 });
});

test('refuses a move that would end after 18:00 or start before 08:00', () => {
  assert.equal(moveSession(twoHours, 1, 990, settings), null);
  assert.equal(moveSession(twoHours, 1, 450, settings), null);
});

test('refuses Saturday when Saturday is off, allows it when on', () => {
  assert.equal(moveSession(twoHours, 6, 600, settings), null);
  assert.deepEqual(moveSession(twoHours, 6, 600, { ...settings, saturdayEnabled: true }), { day: 6, start: 600, end: 720 });
});

test('a move to the same place returns null, so nothing is saved', () => {
  assert.equal(moveSession(twoHours, 1, 600, settings), null);
});

test('a general lecture fixed by another faculty cannot be moved', () => {
  assert.equal(moveSession({ ...twoHours, isFixed: true }, 2, 600, settings), null);
});
