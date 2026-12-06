/**
 * sample-data.test.js
 *
 * What it checks: that the realistic sample data is believable and internally consistent,
 * and that the generated timetable versions behave exactly as the demo story needs:
 *   - version 1 (published) is perfect: no clashes, everything scheduled, right rooms;
 *   - version 2 (rejected) carries committee comments;
 *   - version 3 (draft) has a known, small set of deliberate problems to show in the demo.
 *
 * The clash counting here is written independently of the generator on purpose, so a bug in
 * the generator cannot hide itself.
 *
 * Implements: supports FR-14 to FR-18 and the demo plan (spec section 15).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as data from '../public/js/mock/sample-data.js';
import { versions, entriesByVersion } from '../public/js/mock/sample-timetable.js';

const FRIDAY_BLOCK = { day: 5, start: 750, end: 840 };
const byId = (list) => Object.fromEntries(list.map((x) => [x.id, x]));
const rooms = byId(data.rooms);
const groups = byId(data.groups);
const courses = byId(data.courses);
const overlap = (a, b) => a.day === b.day && a.start < b.end && b.start < a.end;
const expected = (e) => e.groupIds.reduce((sum, g) => sum + groups[g].population, 0);

/** Count clashing pairs of each kind inside one list of entries. */
function countClashes(entries) {
  const out = { room: 0, lecturer: 0, group: 0 };
  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      const a = entries[i];
      const b = entries[j];
      if (!overlap(a, b)) continue;
      if (a.roomId === b.roomId && !rooms[a.roomId].isExternal) out.room++;
      if (a.lecturerId && a.lecturerId === b.lecturerId) out.lecturer++;
      if (a.groupIds.some((g) => b.groupIds.includes(g))) out.group++;
    }
  }
  return out;
}

/** Minutes scheduled per course id. */
function minutesByCourse(entries) {
  const m = {};
  for (const e of entries) m[e.courseId] = (m[e.courseId] || 0) + (e.end - e.start);
  return m;
}

test('faculty structure matches the analysis', () => {
  assert.equal(data.departments.length, 2);
  assert.deepEqual(data.programmes.map((p) => p.code).sort(), ['CMP', 'CYB', 'INS', 'SEN']);
  assert.equal(data.groups.length, 16);
  for (const g of data.groups) assert.ok(g.population >= 25 && g.population <= 180, g.label);
});

test('rooms: 12 faculty rooms with exactly 3 labs, plus external venues only if marked', () => {
  const faculty = data.rooms.filter((r) => !r.isExternal);
  assert.equal(faculty.length, 12);
  assert.deepEqual(faculty.filter((r) => r.type === 'lab').map((r) => r.name).sort(), ['Cybernetic Lab', 'Forensic Lab', 'iLab (Internet Lab)']);
  assert.ok(faculty.some((r) => r.type === 'hall' && r.capacity < 80), 'need a small hall for capacity warnings');
});

test('lecturers and courses are in the realistic ranges and unique', () => {
  assert.ok(data.lecturers.length >= 24 && data.lecturers.length <= 32);
  assert.ok(data.courses.length >= 60 && data.courses.length <= 80, `courses: ${data.courses.length}`);
  assert.equal(new Set(data.lecturers.map((l) => l.staffId)).size, data.lecturers.length);
  assert.equal(new Set(data.courses.map((c) => c.code)).size, data.courses.length);
  for (const l of data.lecturers) assert.match(l.staffId, /^AUI\/FCET\/0\d{3}$/);
  for (const l of data.lecturers) assert.match(l.email, /^[a-z]+\.[a-z]+@alhikmah\.edu\.ng$/);
});

test('allocations point at real records and every faculty course has a lecturer', () => {
  const lecturers = byId(data.lecturers);
  for (const a of data.allocations) {
    assert.ok(courses[a.courseId], a.courseId);
    assert.ok(lecturers[a.lecturerId], a.lecturerId);
  }
  for (const c of data.courses.filter((c) => !c.isGeneral)) {
    assert.ok(data.allocations.some((a) => a.courseId === c.id), `${c.code} has no lecturer`);
  }
  const free = data.lecturers.filter((l) => !data.allocations.some((a) => a.lecturerId === l.id));
  assert.equal(free.length, 1);
  assert.equal(free[0].onSabbatical, true);
});

test('version 1 (published) has no clashes at all', () => {
  assert.deepEqual(countClashes(entriesByVersion.v1), { room: 0, lecturer: 0, group: 0 });
});

test('version 1 respects the Friday prayer block, labs and room sizes', () => {
  for (const e of entriesByVersion.v1) {
    assert.ok(!overlap(e, FRIDAY_BLOCK), `${e.id} overlaps Friday block`);
    if (e.kind === 'practical') assert.equal(rooms[e.roomId].type, 'lab', `${e.id} practical not in a lab`);
    assert.ok(rooms[e.roomId].capacity >= expected(e), `${e.id} room too small`);
    assert.ok(e.start >= 480 && e.end <= 1080, `${e.id} outside 08:00 to 18:00`);
  }
});

test('version 1 schedules every course for exactly its hours', () => {
  const mins = minutesByCourse(entriesByVersion.v1);
  for (const c of data.courses) {
    assert.equal(mins[c.id] || 0, (c.theoryHours + c.practicalHours) * 60, c.code);
  }
});

test('general courses sit exactly at the times other faculties fixed', () => {
  for (const c of data.courses.filter((c) => c.isGeneral)) {
    const got = entriesByVersion.v1.filter((e) => e.courseId === c.id).map((e) => `${e.day}-${e.start}-${e.end}`).sort();
    const want = c.fixedSlots.map((s) => `${s.day}-${s.start}-${s.end}`).sort();
    assert.deepEqual(got, want, c.code);
  }
});

test('version 3 (draft) has exactly one clash of each kind', () => {
  assert.deepEqual(countClashes(entriesByVersion.v3), { room: 1, lecturer: 1, group: 1 });
});

test('version 3 has a room-size problem and a practical in a lecture hall', () => {
  const v3 = entriesByVersion.v3;
  assert.ok(v3.some((e) => rooms[e.roomId].capacity < expected(e)));
  assert.ok(v3.some((e) => e.kind === 'practical' && rooms[e.roomId].type === 'hall'));
});

test('version 3 leaves exactly two courses completely unscheduled', () => {
  const mins = minutesByCourse(entriesByVersion.v3);
  assert.equal(data.courses.filter((c) => !mins[c.id]).length, 2);
});

test('version 2 was rejected with committee comments', () => {
  const v2 = versions.find((v) => v.id === 'v2');
  assert.equal(v2.status, 'rejected');
  assert.ok(v2.decisions.some((d) => d.decision === 'rejected' && d.comments.length > 20));
  assert.equal(versions.find((v) => v.id === 'v1').status, 'published');
  assert.equal(versions.find((v) => v.id === 'v3').status, 'draft');
});
