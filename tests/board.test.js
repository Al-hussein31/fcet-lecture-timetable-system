/**
 * board.test.js
 *
 * What it checks: boardRows(), which decides what the "Now and next" departure board shows
 * for each room at a given moment.
 *
 * Implements: FR-22, FR-23 (published timetable visible to everyone).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boardRows } from '../public/js/shared/board.js';

const rooms = [{ id: 'A', name: 'Room A' }, { id: 'B', name: 'Room B' }];
const sessions = [
  { id: 's1', day: 1, start: 600, end: 720, room: { id: 'A' } },
  { id: 's2', day: 1, start: 720, end: 840, room: { id: 'A' } },
  { id: 's3', day: 2, start: 480, end: 600, room: { id: 'B' } },
];
const row = (rows, id) => rows.find((r) => r.room.id === id);

test('at Monday 10:15, Room A shows the current lecture and the next one', () => {
  const rows = boardRows(rooms, sessions, { day: 1, minutes: 615 });
  assert.equal(row(rows, 'A').current.id, 's1');
  assert.equal(row(rows, 'A').next.id, 's2');
});

test('at exactly 12:00 the 12:00 lecture is current (start counts, end does not)', () => {
  const rows = boardRows(rooms, sessions, { day: 1, minutes: 720 });
  assert.equal(row(rows, 'A').current.id, 's2');
  assert.equal(row(rows, 'A').next, null);
});

test('a room with nothing today shows nothing now and nothing next', () => {
  const rows = boardRows(rooms, sessions, { day: 1, minutes: 615 });
  assert.equal(row(rows, 'B').current, null);
  assert.equal(row(rows, 'B').next, null);
});

test('on Sunday every room is empty', () => {
  const rows = boardRows(rooms, sessions, { day: 7, minutes: 615 });
  assert.ok(rows.every((r) => r.current === null && r.next === null));
});

test('after the last lecture of the day every room is empty', () => {
  const rows = boardRows(rooms, sessions, { day: 1, minutes: 900 });
  assert.ok(rows.every((r) => r.current === null && r.next === null));
});

test('every room gets exactly one row, in the order given', () => {
  assert.deepEqual(boardRows(rooms, sessions, { day: 1, minutes: 0 }).map((r) => r.room.id), ['A', 'B']);
});
