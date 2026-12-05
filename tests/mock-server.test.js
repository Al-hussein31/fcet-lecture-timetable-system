/**
 * mock-server.test.js
 *
 * What it checks: the design-phase mock API answers the agreed API contract correctly, so
 * every page built now will work unchanged when Plan 2 swaps in the real server.
 *
 * Implements: API contract in the plan; FR-15 to FR-19, FR-23, FR-29 behaviour in mock form.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mockHandle, resetMock } from '../public/js/mock/mock-server.js';

const officer = { id: 'u-officer', name: 'Dr. Rasheed Adebisi', role: 'officer' };

test('public timetable filtered by programme and level returns only that group, as Sessions', async () => {
  resetMock();
  const { sessions } = await mockHandle('GET', '/api/public/timetable?programme=CMP&level=300');
  assert.ok(sessions.length > 0);
  for (const s of sessions) {
    assert.ok(s.groups.some((g) => g.label === 'CMP 300L'));
    assert.equal(s.versionId, 'v1');
    assert.ok(s.course.code && s.room.name && s.lecturer.name);
  }
});

test('a lecturer on sabbatical has an empty public timetable', async () => {
  resetMock();
  const { sessions } = await mockHandle('GET', '/api/public/timetable?lecturer=l28');
  assert.deepEqual(sessions, []);
});

test('checking version 3 finds 3 hard clashes and 2 unscheduled courses', async () => {
  resetMock();
  const r = await mockHandle('GET', '/api/versions/v3/check');
  assert.equal(r.hard.length, 3);
  assert.deepEqual(r.hard.map((h) => h.type).sort(), ['group', 'lecturer', 'room']);
  for (const h of r.hard) { assert.equal(h.entryIds.length, 2); assert.ok(h.message.length > 10); }
  assert.equal(r.coverage.filter((c) => c.scheduledMinutes === 0).length, 2);
  assert.ok(r.warnings.some((w) => w.type === 'capacity'));
  assert.ok(r.warnings.some((w) => w.type === 'roomType'));
});

test('a student report with an empty message is rejected with 400', async () => {
  resetMock();
  await assert.rejects(
    mockHandle('POST', '/api/public/issues', { programmeId: 'p-cmp', level: 300, message: '   ' }),
    (err) => err.status === 400,
  );
});

test('a valid student report is stored as an unverified student issue', async () => {
  resetMock();
  const r = await mockHandle('POST', '/api/public/issues', { programmeId: 'p-cyb', level: 300, message: 'CYB 305 is missing on Thursday.' });
  assert.equal(r.ok, true);
  const all = await mockHandle('GET', '/api/issues', null, { user: officer });
  assert.equal(all.find((i) => i.id === r.id).source, 'student');
});

test('comparing version 1 with version 2 finds the 4 moved lectures', async () => {
  resetMock();
  const r = await mockHandle('GET', '/api/versions/compare?a=v1&b=v2');
  assert.equal(r.moved.length, 4);
  assert.equal(r.added.length, 0);
  assert.equal(r.removed.length, 0);
});

test('editing a published version is refused with 409', async () => {
  resetMock();
  await assert.rejects(
    mockHandle('DELETE', '/api/versions/v1/entries/e1001', null, { user: officer }),
    (err) => err.status === 409,
  );
});

test('submitting a draft that still has hard clashes is refused with 409', async () => {
  resetMock();
  await assert.rejects(
    mockHandle('POST', '/api/versions/v3/submit', {}, { user: officer }),
    (err) => err.status === 409 && /clash/i.test(err.message),
  );
});

test('login with a wrong password says so without saying which part was wrong', async () => {
  resetMock();
  await assert.rejects(
    mockHandle('POST', '/api/auth/login', { username: 'subdean', password: 'nope' }),
    (err) => err.status === 401 && err.message === 'Staff ID or password is not correct.',
  );
  const ok = await mockHandle('POST', '/api/auth/login', { username: 'subdean', password: 'Officer#2026' });
  assert.equal(ok.user.role, 'officer');
});

test('email confirmation activates a pending lecturer account; an expired link is refused', async () => {
  resetMock();
  await assert.rejects(mockHandle('POST', '/api/auth/verify', { token: 'expired' }), (err) => err.status === 410);
  const r = await mockHandle('POST', '/api/auth/verify', { token: 'demo-AUI/FCET/0119' });
  assert.equal(r.ok, true);
  const login = await mockHandle('POST', '/api/auth/login', { username: 'AUI/FCET/0119', password: 'Lecturer#2026' });
  assert.equal(login.user.role, 'lecturer');
});
