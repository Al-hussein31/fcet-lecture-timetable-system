/**
 * grid-layout.test.js
 *
 * What it checks: layoutDay(), which decides where each session card sits inside one day
 * column of the week grid. The important promise: when two sessions overlap (a clash), BOTH
 * stay visible side by side. Nothing is ever hidden under another card.
 *
 * Implements: supports FR-15, FR-16, FR-17 (clashes must be visible), NFR-01.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutDay } from '../public/js/shared/grid-layout.js';

const s = (id, start, end) => ({ id, day: 1, start, end });
const byId = (out) => Object.fromEntries(out.map((x) => [x.session.id, { lane: x.lane, lanes: x.lanes }]));

test('sessions that do not overlap each take the full width', () => {
  const out = byId(layoutDay([s('a', 480, 600), s('b', 600, 720), s('c', 840, 960)]));
  assert.deepEqual(out, { a: { lane: 0, lanes: 1 }, b: { lane: 0, lanes: 1 }, c: { lane: 0, lanes: 1 } });
});

test('two overlapping sessions sit side by side', () => {
  const out = byId(layoutDay([s('a', 600, 720), s('b', 660, 780)]));
  assert.deepEqual(out, { a: { lane: 0, lanes: 2 }, b: { lane: 1, lanes: 2 } });
});

test('a chain of overlaps shares one cluster and reuses free lanes', () => {
  const out = byId(layoutDay([s('a', 600, 720), s('b', 660, 780), s('c', 720, 840)]));
  assert.deepEqual(out, { a: { lane: 0, lanes: 2 }, b: { lane: 1, lanes: 2 }, c: { lane: 0, lanes: 2 } });
});

test('back-to-back sessions are not treated as overlapping', () => {
  const out = byId(layoutDay([s('a', 600, 720), s('b', 720, 840)]));
  assert.deepEqual(out, { a: { lane: 0, lanes: 1 }, b: { lane: 0, lanes: 1 } });
});

test('every input session comes back exactly once', () => {
  const input = [s('a', 480, 540), s('b', 480, 600), s('c', 500, 560), s('d', 1020, 1080)];
  const out = layoutDay(input);
  assert.equal(out.length, input.length);
  assert.deepEqual(out.map((x) => x.session.id).sort(), ['a', 'b', 'c', 'd']);
});

test('sessions at the edges of the day (08:00 and 18:00) are laid out normally', () => {
  const out = byId(layoutDay([s('first', 480, 600), s('last', 960, 1080)]));
  assert.deepEqual(out, { first: { lane: 0, lanes: 1 }, last: { lane: 0, lanes: 1 } });
});
