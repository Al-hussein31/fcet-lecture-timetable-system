/**
 * diff.test.js
 *
 * What it checks: comparing two timetable versions (public/js/shared/diff.js), which decides
 * which lecturers get a "Timetable updated" email when a revision is published.
 *
 * Implements: FR-27, FR-28 and the version comparison in spec section 11.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareSessions, affectedLecturers } from '../public/js/shared/diff.js';

const S = (id, courseId, over = {}) => ({ id, day: 1, start: 600, end: 720, kind: 'theory', course: { id: courseId }, room: { id: 'r1' }, lecturer: { id: 'l1' }, ...over });

test('a moved session appears once in moved, with its old and new times', () => {
  const d = compareSessions([S('e1', 'c1')], [S('e9', 'c1', { day: 2 })]);
  assert.equal(d.moved.length, 1);
  assert.equal(d.moved[0].from.day, 1);
  assert.equal(d.moved[0].to.day, 2);
  assert.deepEqual([d.added, d.removed], [[], []]);
});

test('a session in only one version is added or removed; same time is unchanged', () => {
  const d = compareSessions([S('e1', 'c1'), S('e2', 'c2')], [S('e8', 'c1'), S('e9', 'c3')]);
  assert.deepEqual(d.added.map((s) => s.id), ['e9']);
  assert.deepEqual(d.removed.map((s) => s.id), ['e2']);
  assert.deepEqual(d.moved, []);
});

test('a group reassignment alone notifies the lecturer, while group order does not', () => {
  const a = { id: 'g1' };
  const b = { id: 'g2' };
  const c = { id: 'g3' };
  const original = S('e1', 'c1', { groups: [a, b] });
  const reassigned = S('e2', 'c1', { groups: [a, c] });
  assert.deepEqual(affectedLecturers(compareSessions([original], [reassigned])), ['l1']);
  const reordered = S('e3', 'c1', { groups: [b, a] });
  assert.deepEqual(affectedLecturers(compareSessions([original], [reordered])), []);
});

test('affectedLecturers skips null and repeats', () => {
  const d = {
    added: [S('a', 'c1', { lecturer: { id: 'l1' } }), S('b', 'c2', { lecturer: { id: null } })],
    removed: [S('c', 'c3', { lecturer: { id: 'l2' } })],
    moved: [{ from: S('d', 'c4', { lecturer: { id: 'l3' } }), to: S('e', 'c4', { lecturer: { id: 'l1' } }) }],
  };
  assert.deepEqual(affectedLecturers(d).sort(), ['l1', 'l2', 'l3']);
});
