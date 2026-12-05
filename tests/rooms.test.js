/**
 * rooms.test.js
 *
 * What it checks: rankRooms(), the room picker's ordering. It never chooses for the officer
 * (analysis objective 3); it only sorts rooms so the best ones are at the top:
 *   free + fits + own department, then free + fits, then free but unsuitable, then busy.
 *
 * Implements: FR-10, FR-14, business rules 8 to 10.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rankRooms } from '../public/js/shared/rooms.js';

const rooms = [
  { id: 'big', name: 'Big Hall', capacity: 200, type: 'hall', departmentId: null },
  { id: 'mid', name: 'Mid Hall', capacity: 120, type: 'hall', departmentId: 'd-cs' },
  { id: 'mid2', name: 'Other Mid Hall', capacity: 110, type: 'hall', departmentId: null },
  { id: 'small', name: 'Small Hall', capacity: 60, type: 'hall', departmentId: null },
  { id: 'lab', name: 'Lab', capacity: 80, type: 'lab', departmentId: null },
];
const need = { day: 1, start: 600, end: 720, expected: 100, kind: 'theory', departmentId: 'd-cs' };
const busyIn = (roomId, id = 'x') => ({ id, day: 1, start: 660, end: 780, room: { id: roomId } });

test('free, fitting, own-department room comes first, then free fitting rooms smallest first', () => {
  const order = rankRooms(rooms, need, []).map((r) => r.room.id);
  assert.deepEqual(order.slice(0, 3), ['mid', 'mid2', 'big']);
});

test('rooms that are too small or the wrong type come after suitable ones', () => {
  const ranked = rankRooms(rooms, need, []);
  const small = ranked.find((r) => r.room.id === 'small');
  assert.equal(small.fitsCapacity, false);
  assert.ok(ranked.indexOf(small) > ranked.findIndex((r) => r.room.id === 'big'));
});

test('busy rooms go last and are marked not free', () => {
  const ranked = rankRooms(rooms, need, [busyIn('mid')]);
  assert.equal(ranked.at(-1).room.id, 'mid');
  assert.equal(ranked.at(-1).free, false);
});

test('a room busy only with the session being edited still counts as free', () => {
  const ranked = rankRooms(rooms, { ...need, ignoreEntryId: 'me' }, [busyIn('mid', 'me')]);
  assert.equal(ranked[0].room.id, 'mid');
  assert.equal(ranked[0].free, true);
});

test('for a practical, a free lab ranks above a free hall and the hall is marked wrong type', () => {
  const ranked = rankRooms(rooms, { ...need, kind: 'practical', expected: 50 }, []);
  assert.equal(ranked[0].room.id, 'lab');
  assert.equal(ranked.find((r) => r.room.id === 'small').fitsType, false);
});

test('borrowed rooms from other faculties are offered, but after the faculty rooms in the same tier', () => {
  const withExternal = [...rooms, { id: 'ext', name: 'Borrowed Hall', capacity: 300, type: 'hall', departmentId: null, isExternal: true }];
  const order = rankRooms(withExternal, { ...need, departmentId: null }, []).map((r) => r.room.id);
  assert.ok(order.includes('ext'));
  assert.ok(order.indexOf('ext') > order.indexOf('big'), 'external after the free fitting faculty halls');
});
