/**
 * clash.test.js
 *
 * What it checks: the shared clash checker (public/js/shared/clash.js) that both the browser
 * editor and the Worker run. Every hard rule, every warning, coverage, and the edge cases
 * that matter in real timetables (back-to-back sessions, shared general-course halls).
 *
 * Implements: FR-14 to FR-18 and spec section 9 (business rules 8 to 12).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkSessions } from '../public/js/shared/clash.js';

/** A small, readable Session for tests. Override any field. */
function S(id, over = {}) {
  return {
    id, versionId: 'v9', day: 1, start: 600, end: 720, kind: 'theory', isFixed: false, note: '',
    course: { id: `c-${id}`, code: `CMP ${id}`, title: 'Test course', creditUnits: 2 },
    lecturer: { id: `l-${id}`, name: `Lecturer ${id}` },
    room: { id: `r-${id}`, name: `Room ${id}`, capacity: 300, type: 'hall', isExternal: false },
    groups: [{ id: `g-${id}`, label: `Group ${id}`, programme: 'CMP', level: 100, population: 50 }],
    programme: 'CMP',
    ...over,
  };
}
const room = { id: 'r1', name: 'Lecture Theatre 2', capacity: 30, type: 'hall', isExternal: false };
const lab = { id: 'r9', name: 'iLab', capacity: 60, type: 'lab', isExternal: false };
const settings = { blocked: [{ day: 5, start: 750, end: 840, label: "Jumu'ah prayer" }], saturdayEnabled: false };
/** Context with each test course allocated to its own lecturer and needing exactly 2 hours. */
function ctx(sessions, over = {}) {
  const courses = sessions.map((s) => ({ id: s.course.id, code: s.course.code, title: s.course.title, semester: 1, theoryHours: 2, practicalHours: 0, maxStudents: null, active: true }));
  const allocations = sessions.filter((s) => s.lecturer.id).map((s) => ({ courseId: s.course.id, lecturerId: s.lecturer.id }));
  return { courses, allocations, settings, semester: 1, ...over };
}

test('back-to-back sessions that touch do not clash', () => {
  const list = [S('a', { room }), S('b', { room, start: 720, end: 840 })];
  assert.deepEqual(checkSessions(list, ctx(list)).hard, []);
});

test('two fixed general courses may share a room', () => {
  const list = [S('a', { room, isFixed: true }), S('b', { room, isFixed: true })];
  assert.deepEqual(checkSessions(list, ctx(list)).hard.filter((h) => h.type === 'room'), []);
});

test('same room overlap is a room clash naming both courses', () => {
  const list = [S('a', { room }), S('b', { room, start: 660, end: 780 })];
  const hard = checkSessions(list, ctx(list)).hard;
  assert.equal(hard.length, 1);
  assert.equal(hard[0].type, 'room');
  assert.deepEqual(hard[0].entryIds, ['a', 'b']);
  assert.match(hard[0].message, /Lecture Theatre 2/);
  assert.match(hard[0].message, /CMP a/);
  assert.match(hard[0].message, /CMP b/);
});

test('same lecturer overlap is a lecturer clash', () => {
  const lecturer = { id: 'l07', name: 'Mrs. Khadijat Bello' };
  const list = [S('a', { lecturer }), S('b', { lecturer })];
  const hard = checkSessions(list, ctx(list)).hard;
  assert.deepEqual(hard.map((h) => h.type), ['lecturer']);
  assert.match(hard[0].message, /Khadijat Bello/);
});

test('shared group overlap is a group clash', () => {
  const g = { id: 'sen-300', label: 'SEN 300L', programme: 'SEN', level: 300, population: 90 };
  const list = [S('a', { groups: [g] }), S('b', { groups: [g] })];
  const hard = checkSessions(list, ctx(list)).hard;
  assert.deepEqual(hard.map((h) => h.type), ['group']);
  assert.match(hard[0].message, /SEN 300L/);
});

test('capacity uses the course maxStudents when set', () => {
  const groups = [{ id: 'g1', label: 'CMP 100L', programme: 'CMP', level: 100, population: 200 }];
  const list = [S('a', { room, groups })];
  const c = ctx(list);
  c.courses[0].maxStudents = 40;
  const w = checkSessions(list, c).warnings.filter((x) => x.type === 'capacity');
  assert.equal(w.length, 1);
  assert.match(w[0].message, /expects 40 students/);
  // Without maxStudents the group populations count.
  const w2 = checkSessions(list, ctx(list)).warnings.filter((x) => x.type === 'capacity');
  assert.match(w2[0].message, /expects 200 students/);
});

test('practical outside a lab warns, inside a lab does not', () => {
  const list = [S('a', { kind: 'practical' }), S('b', { kind: 'practical', room: lab, day: 2 })];
  const w = checkSessions(list, ctx(list)).warnings.filter((x) => x.type === 'roomType');
  assert.deepEqual(w.map((x) => x.entryIds[0]), ['a']);
});

test('Friday prayer overlap warns, it is not a hard clash', () => {
  const list = [S('a', { day: 5, start: 720, end: 840 })];
  const r = checkSessions(list, ctx(list));
  assert.deepEqual(r.hard, []);
  assert.equal(r.warnings.filter((x) => x.type === 'blocked').length, 1);
  assert.match(r.warnings.find((x) => x.type === 'blocked').message, /Jumu'ah prayer/);
});

test('Saturday warns while Saturday is off', () => {
  const list = [S('a', { day: 6 })];
  assert.equal(checkSessions(list, ctx(list)).warnings.filter((x) => x.type === 'blocked').length, 1);
});

test('unallocated lecturer warns', () => {
  const list = [S('a')];
  const r = checkSessions(list, ctx(list, { allocations: [] }));
  assert.equal(r.warnings.filter((x) => x.type === 'allocation').length, 1);
});

test('general courses without an FCET lecturer are not allocation warnings', () => {
  const list = [S('a', { lecturer: { id: null, name: 'Other faculty' } })];
  assert.equal(checkSessions(list, ctx(list, { allocations: [] })).warnings.filter((x) => x.type === 'allocation').length, 0);
});

test('coverage lists courses under their required hours, and too many hours warn', () => {
  const list = [S('a', { end: 660 }), S('b', { start: 480, end: 720, day: 3 })];
  const r = checkSessions(list, ctx(list));
  assert.deepEqual(r.coverage, [{ course: { id: 'c-a', code: 'CMP a', title: 'Test course' }, requiredMinutes: 120, scheduledMinutes: 60 }]);
  assert.equal(r.warnings.filter((x) => x.type === 'duration').length, 1);
});

test('inactive courses and courses of the other semester are not in coverage', () => {
  const list = [];
  const courses = [
    { id: 'c1', code: 'CMP 1', title: 'x', semester: 1, theoryHours: 2, practicalHours: 0, active: false },
    { id: 'c2', code: 'CMP 2', title: 'y', semester: 2, theoryHours: 2, practicalHours: 0, active: true },
  ];
  assert.deepEqual(checkSessions(list, { courses, allocations: [], settings, semester: 1 }).coverage, []);
});
