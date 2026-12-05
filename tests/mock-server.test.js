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
import { exportState, importState, mockHandle, resetMock } from '../public/js/mock/mock-server.js';

const officer = { id: 'u-officer', name: 'Dr. Rasheed Adebisi', role: 'officer' };

test('the design preview supports a timetable with no published version', async (t) => {
  resetMock();
  t.after(resetMock);
  const state = JSON.parse(exportState());
  state.versions.find((v) => v.status === 'published').status = 'superseded';
  importState(JSON.stringify(state));
  const lecturer = { id: 'u-l02', lecturerId: 'l02', role: 'lecturer' };
  assert.equal((await mockHandle('GET', '/api/public/meta')).version, null);
  assert.deepEqual((await mockHandle('GET', '/api/public/timetable')).sessions, []);
  assert.deepEqual((await mockHandle('GET', '/api/public/board')).sessions, []);
  assert.deepEqual((await mockHandle('GET', '/api/me/timetable', null, { user: lecturer })).sessions, []);
  assert.equal((await mockHandle('GET', '/api/dashboard', null, { user: officer })).published, null);
});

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

test('the review scenario puts version 2 back in front of the committee, which can then decide', async () => {
  resetMock();
  const { applyScenario } = await import('../public/js/mock/mock-server.js');
  applyScenario('review');
  const v2 = (await mockHandle('GET', '/api/versions')).find((v) => v.id === 'v2');
  assert.equal(v2.status, 'submitted');
  assert.equal(v2.decisions.length, 0);
  const committee = { id: 'u-dap', name: 'Prof. Saidat Oyeleke', role: 'committee' };
  await assert.rejects(mockHandle('POST', '/api/versions/v2/reject', { comments: '' }, { user: committee }), (e) => e.status === 400);
  await mockHandle('POST', '/api/versions/v2/approve', { comments: '' }, { user: committee });
  assert.equal((await mockHandle('GET', '/api/versions/v2')).version.status, 'approved');
});

test('mock state can be exported and imported, so changes survive moving between pages', async () => {
  resetMock();
  const { exportState, importState } = await import('../public/js/mock/mock-server.js');
  await mockHandle('POST', '/api/public/issues', { programmeId: 'p-sen', level: 200, message: 'Saved across pages?' });
  const saved = exportState();
  resetMock();
  assert.ok(!(await mockHandle('GET', '/api/issues', null, { user: officer })).some((i) => i.message === 'Saved across pages?'));
  importState(saved);
  assert.ok((await mockHandle('GET', '/api/issues', null, { user: officer })).some((i) => i.message === 'Saved across pages?'));
});

test('a course and room added in Records can be scheduled straight away', async () => {
  resetMock();
  const c = await mockHandle('POST', '/api/courses', { code: 'CMP 499', title: 'Final Year Seminar', creditUnits: 1, sessionType: 'theory', level: 400, programmeCodes: ['CMP'], theoryHours: 1, practicalHours: 0, semester: 1, isGeneral: false }, { user: officer });
  const r = await mockHandle('POST', '/api/rooms', { name: 'New Hall', capacity: 120, type: 'hall', isExternal: false, departmentId: null }, { user: officer });
  const saved = await mockHandle('POST', '/api/versions/v3/entries', { courseId: c.id, lecturerId: 'l27', roomId: r.id, groupIds: ['cmp-400'], day: 6, start: 480, end: 540, kind: 'theory' }, { user: officer });
  const { sessions } = await mockHandle('GET', '/api/versions/v3');
  const s = sessions.find((x) => x.id === saved.id);
  assert.equal(s.course.code, 'CMP 499');
  assert.equal(s.room.name, 'New Hall');
});

test('a refused or broken save leaves the draft exactly as it was', async () => {
  resetMock();
  const before = (await mockHandle('GET', '/api/versions/v3')).sessions.length;
  await assert.rejects(mockHandle('POST', '/api/versions/v3/entries', { courseId: 'c-nope', lecturerId: null, roomId: 'r01', groupIds: ['cmp-100'], day: 6, start: 480, end: 540, kind: 'theory' }, { user: officer }), (e) => e.status === 400);
  assert.equal((await mockHandle('GET', '/api/versions/v3')).sessions.length, before);
});

test('a session may not run past the end of the teaching day', async () => {
  resetMock();
  await assert.rejects(mockHandle('POST', '/api/versions/v3/entries', { courseId: 'c-cmp101', lecturerId: 'l18', roomId: 'r01', groupIds: ['cmp-100'], day: 6, start: 1050, end: 1290, kind: 'theory' }, { user: officer }), (e) => e.status === 400 && /end of the teaching day/.test(e.message));
});

test('an FCET course in a borrowed room is checked for room clashes too', async () => {
  resetMock();
  // GST 111 is in the University Main Auditorium (x01) on Monday 08:00 to 10:00.
  await mockHandle('POST', '/api/versions/v3/entries', { courseId: 'c-cmp101', lecturerId: 'l18', roomId: 'x01', groupIds: ['cmp-400'], day: 1, start: 480, end: 540, kind: 'theory' }, { user: officer })
    .then(() => assert.fail('should be refused'), (e) => assert.match(e.message, /Room clash: University Main Auditorium/));
});

test('publishing replaces the old version and emails affected lecturers; revising creates a draft copy', async () => {
  resetMock();
  const { applyScenario } = await import('../public/js/mock/mock-server.js');
  applyScenario('review');
  await mockHandle('POST', '/api/versions/v2/approve', { comments: '' }, { user: { id: 'u-dap', name: 'Prof. Saidat Oyeleke', role: 'committee' } });
  const pub = await mockHandle('POST', '/api/versions/v2/publish', {}, { user: officer });
  assert.ok(pub.notified > 0);
  const list = await mockHandle('GET', '/api/versions');
  assert.equal(list.find((v) => v.id === 'v1').status, 'superseded');
  const rev = await mockHandle('POST', '/api/versions/v2/revise', {}, { user: officer });
  assert.equal(typeof rev.no, 'number');
  assert.equal((await mockHandle('GET', `/api/versions/${rev.id}`)).version.status, 'draft');
});

test('roles are enforced: a lecturer cannot read the issues inbox or edit records', async () => {
  resetMock();
  const lecturer = { id: 'u-l02', name: 'Dr. Aminat Yusuf', role: 'lecturer', lecturerId: 'l02' };
  await assert.rejects(mockHandle('GET', '/api/issues', null, { user: lecturer }), (e) => e.status === 403);
  await assert.rejects(mockHandle('POST', '/api/rooms', { name: 'X' }, { user: lecturer }), (e) => e.status === 403);
  await assert.rejects(mockHandle('GET', '/api/issues'), (e) => e.status === 401);
});

test('public meta tells pages the official email domain, and groups carry their level', async () => {
  resetMock();
  const meta = await mockHandle('GET', '/api/public/meta');
  assert.equal(meta.settings.emailDomain, 'alhikmah.edu.ng');
  const { sessions } = await mockHandle('GET', '/api/public/timetable?programme=SEN&level=300');
  assert.ok(sessions.every((s) => s.groups.every((g) => typeof g.level === 'number')));
});
