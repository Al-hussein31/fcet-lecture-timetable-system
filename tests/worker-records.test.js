/**
 * worker-records.test.js
 *
 * What it checks: the records the officer maintains (departments, programmes, courses,
 * lecturers, groups, rooms, allocations), the lecturer's own pages, the issues inbox,
 * settings, user accounts and the audit log, all on the real Worker.
 *
 * Implements: FR-01 to FR-10, FR-24, FR-25, FR-29, FR-30, NFR-07, NFR-08, NFR-11.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, call, signIn, AS } from './helpers/worker.js';
import { mockHandle, resetMock } from '../public/js/mock/mock-server.js';

async function setup() {
  const env = makeEnv();
  return { env, officer: await signIn(env, ...AS.officer) };
}

test('adding a room named Dr. O\'Neil\'s Lab reads back exactly, and it can be scheduled', async () => {
  const { env, officer } = await setup();
  const r = await call(env, 'POST', '/api/rooms', { name: "Dr. O'Neil's \"Quiet\" Lab", capacity: '40', type: 'lab', facilities: '20 PCs', isExternal: 'false', departmentId: '' }, officer);
  assert.equal(r.status, 200, r.data?.error);
  const room = (await call(env, 'GET', '/api/rooms', undefined, officer)).data.find((x) => x.id === r.data.id);
  assert.deepEqual([room.name, room.capacity, room.type, room.isExternal, room.departmentId, room.active], ["Dr. O'Neil's \"Quiet\" Lab", 40, 'lab', false, null, true]);
  const add = await call(env, 'POST', '/api/versions/v3/entries', { courseId: 'c-cmp101', lecturerId: 'l18', roomId: room.id, groupIds: ['cmp-400'], day: 6, start: 480, end: 540, kind: 'theory' }, officer);
  assert.equal(add.status, 200, add.data?.error);
});

test('a new course with programme codes appears with no lecturers and counts in coverage', async () => {
  const { env, officer } = await setup();
  const r = await call(env, 'POST', '/api/courses', { code: 'SEN 499', title: 'Final Year Seminar', creditUnits: 1, sessionType: 'theory', level: 400, semester: 1, theoryHours: 1, practicalHours: 0, maxStudents: '', isGeneral: false, programmeCodes: ['SEN', 'CMP'], programme: 'SEN' }, officer);
  assert.equal(r.status, 200, r.data?.error);
  const c = (await call(env, 'GET', '/api/courses', undefined, officer)).data.find((x) => x.code === 'SEN 499');
  assert.deepEqual([c.programmeCodes, c.lecturers, c.maxStudents], [['SEN', 'CMP'], [], null]);
  const check = (await call(env, 'GET', '/api/versions/v3/check', undefined, officer)).data;
  assert.ok(check.coverage.some((x) => x.course.code === 'SEN 499'));
  assert.equal((await call(env, 'POST', '/api/courses', { code: 'SEN 499', title: 'Again', creditUnits: 1, sessionType: 'theory', level: 400, semester: 1, theoryHours: 1, practicalHours: 0, programmeCodes: ['SEN'] }, officer)).status, 409);
});

test('deleting a course deactivates it and it drops out of coverage', async () => {
  const { env, officer } = await setup();
  const before = (await call(env, 'GET', '/api/versions/v3/check', undefined, officer)).data.coverage[0].course;
  assert.equal((await call(env, 'DELETE', `/api/courses/${before.id}`, undefined, officer)).status, 200);
  const course = (await call(env, 'GET', '/api/courses', undefined, officer)).data.find((x) => x.id === before.id);
  assert.equal(course.active, false);
  const after = (await call(env, 'GET', '/api/versions/v3/check', undefined, officer)).data.coverage;
  assert.ok(!after.some((x) => x.course.id === before.id));
});

test('records reject bad input with 400 and unknown ids with 404', async () => {
  const { env, officer } = await setup();
  assert.equal((await call(env, 'POST', '/api/rooms', { name: '', capacity: 40, type: 'lab' }, officer)).status, 400);
  assert.equal((await call(env, 'POST', '/api/rooms', { name: 'X', capacity: -5, type: 'lab' }, officer)).status, 400);
  assert.equal((await call(env, 'POST', '/api/rooms', { name: 'X', capacity: 40, type: 'garden' }, officer)).status, 400);
  assert.equal((await call(env, 'POST', '/api/programmes', { code: 'DSC', name: 'Data Science', departmentId: 'd-nope' }, officer)).status, 400);
  assert.equal((await call(env, 'PUT', '/api/rooms/r-nope', { name: 'X', capacity: 40, type: 'lab' }, officer)).status, 404);
  const pop = await call(env, 'PUT', '/api/groups/sen-300', { population: 95 }, officer);
  assert.equal(pop.status, 200, pop.data?.error);
  assert.equal((await call(env, 'GET', '/api/groups', undefined, officer)).data.find((g) => g.id === 'sen-300').population, 95);
});

test('lecturers list shows courses and account status; staff IDs are stored in capitals', async () => {
  const { env, officer } = await setup();
  const list = (await call(env, 'GET', '/api/lecturers', undefined, officer)).data;
  const aminat = list.find((l) => l.id === 'l02');
  assert.equal(aminat.account, 'active');
  assert.ok(aminat.courses.includes('CMP 301'));
  assert.equal(list.find((l) => l.id === 'l19').account, 'pending');
  const r = await call(env, 'POST', '/api/lecturers', { staffId: 'aui/fcet/0199', title: 'Mr.', name: 'Mr. Tunde Bakare', email: 'tunde.bakare@alhikmah.edu.ng', departmentId: 'd-cs', specialisation: 'Networks', onSabbatical: false }, officer);
  assert.equal(r.status, 200, r.data?.error);
  assert.equal((await call(env, 'GET', '/api/lecturers', undefined, officer)).data.find((l) => l.id === r.data.id).staffId, 'AUI/FCET/0199');
});

test('HOD of Computer Science can assign rooms to their own department only', async () => {
  const { env } = await setup();
  const hod = await signIn(env, ...AS.hod);
  assert.equal((await call(env, 'PUT', '/api/rooms/r02/department', { departmentId: 'd-cs' }, hod)).status, 200);
  const other = (await env.DB.prepare("SELECT id FROM departments WHERE id <> 'd-cs'").first('id'));
  const r = await call(env, 'PUT', '/api/rooms/r03/department', { departmentId: other }, hod);
  assert.equal(r.status, 403);
  assert.equal(r.data.error, 'You can only assign rooms to your own department.');
  // A room given to the other department cannot be taken back by this HOD either.
  await env.DB.prepare('UPDATE rooms SET department_id = ? WHERE id = ?').bind(other, 'r04').run();
  assert.equal((await call(env, 'PUT', '/api/rooms/r04/department', { departmentId: null }, hod)).status, 403);
  // An HOD cannot edit room details.
  assert.equal((await call(env, 'PUT', '/api/rooms/r02', { name: 'X', capacity: 1, type: 'hall' }, hod)).status, 403);
});

test('lecturer sees only their own sessions, emails and issues', async () => {
  const { env } = await setup();
  const lecturer = await signIn(env, ...AS.lecturer);   // Dr. Aminat Yusuf, l02
  const t = (await call(env, 'GET', '/api/me/timetable', undefined, lecturer)).data;
  assert.equal(t.lecturer.name, 'Dr. Aminat Yusuf');
  assert.equal(t.lecturer.department, 'Computer Science');
  assert.ok(t.sessions.length > 0 && t.sessions.every((s) => s.lecturer.id === 'l02'));
  assert.ok(t.courses.some((c) => c.code === 'CMP 301'));
  const mail = (await call(env, 'GET', '/api/me/notifications', undefined, lecturer)).data;
  assert.ok(mail.length > 0 && mail.every((n) => n.recipient === 'aminat.yusuf@alhikmah.edu.ng'));
  const r = await call(env, 'POST', '/api/me/issues', { entryId: t.sessions[0].id, message: 'Projector in this room is broken.' }, lecturer);
  assert.equal(r.status, 200, r.data?.error);
  const mine = (await call(env, 'GET', '/api/me/issues', undefined, lecturer)).data;
  assert.ok(mine.some((i) => i.id === r.data.id && i.source === 'lecturer' && i.courseCode === t.sessions[0].course.code));
  assert.ok(mine.every((i) => i.userId === 'u-l02'));
});

test('an issue with an unknown entryId is stored with courseCode null', async () => {
  const { env, officer } = await setup();
  const lecturer = await signIn(env, ...AS.lecturer);
  const r = await call(env, 'POST', '/api/me/issues', { entryId: 'e-gone', message: 'My Tuesday class is missing.' }, lecturer);
  assert.equal(r.status, 200, r.data?.error);
  const issue = (await call(env, 'GET', '/api/issues', undefined, officer)).data.find((i) => i.id === r.data.id);
  assert.equal(issue.courseCode, null);
  const s = await call(env, 'POST', '/api/public/issues', { programmeId: 'p-sen', level: 200, entryId: 'e-gone', message: 'Missing class' });
  assert.equal(s.status, 200);
});

test('a report from an old timetable remains open after the timetable has been replaced', async () => {
  const { env, officer } = await setup();
  const lecturer = await signIn(env, ...AS.lecturer);
  const old = (await call(env, 'GET', '/api/me/timetable', undefined, lecturer)).data.sessions[0];
  await env.DB.exec(`UPDATE timetable_versions SET status = 'superseded' WHERE id = 'v1';
    UPDATE timetable_versions SET status = 'published' WHERE id = 'v2';`);
  const report = { entryId: old.id, message: 'The previous timetable had a venue problem.' };
  const staff = await call(env, 'POST', '/api/me/issues', report, lecturer);
  const student = await call(env, 'POST', '/api/public/issues', { ...report, programmeId: 'p-sen', level: 200 });
  assert.deepEqual([staff.status, student.status], [200, 200]);
  const { data: issues } = await call(env, 'GET', '/api/issues', undefined, officer);
  for (const result of [staff, student]) {
    const issue = issues.find((i) => i.id === result.data.id);
    assert.deepEqual([issue.status, issue.entryId, issue.courseCode], ['open', null, null]);
  }
});

test('enabling Saturday makes it a teaching day in both the server and design preview', async () => {
  const env = makeEnv();
  const admin = await signIn(env, ...AS.admin);
  resetMock();
  const changes = { teachingDays: [1, 2, 3, 4, 5], saturdayEnabled: true };
  assert.equal((await call(env, 'PUT', '/api/settings', changes, admin)).status, 200);
  await mockHandle('PUT', '/api/settings', changes, { user: { id: 'u-admin', role: 'admin' } });
  const real = (await call(env, 'GET', '/api/public/meta')).data.settings;
  const mock = (await mockHandle('GET', '/api/public/meta')).settings;
  assert.deepEqual([real.teachingDays, mock.teachingDays], [[1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 6]]);
  assert.equal((await call(env, 'PUT', '/api/settings', { teachingDays: [] }, admin)).status, 200);
  assert.deepEqual((await call(env, 'GET', '/api/public/meta')).data.settings.teachingDays, [6]);
});

test('the officer records an issue for a course rep and answers it', async () => {
  const { env, officer } = await setup();
  const r = await call(env, 'POST', '/api/issues', { reporterName: 'SEN 300L course rep', programme: 'SEN', level: 300, courseCode: 'SEN 301', message: 'Two lectures at once on Wednesday.' }, officer);
  assert.equal(r.status, 200, r.data?.error);
  assert.equal((await call(env, 'PUT', `/api/issues/${r.data.id}`, { status: 'resolved', response: 'Moved SEN 301 to Thursday.' }, officer)).status, 200);
  const i = (await call(env, 'GET', '/api/issues', undefined, officer)).data.find((x) => x.id === r.data.id);
  assert.deepEqual([i.source, i.status, i.response, i.programme, i.level], ['staff_recorded', 'resolved', 'Moved SEN 301 to Thursday.', 'SEN', 300]);
  assert.equal((await call(env, 'PUT', `/api/issues/${r.data.id}`, { status: 'lost' }, officer)).status, 400);
});

test('settings: anyone signed in reads them, only the admin saves them, and saving is audited', async () => {
  const { env, officer } = await setup();
  const s = (await call(env, 'GET', '/api/settings', undefined, officer)).data;
  assert.equal(s.dayStart, 480);
  assert.equal(s.demoAccountList, undefined);
  assert.equal((await call(env, 'PUT', '/api/settings', { dayStart: 450 }, officer)).status, 403);
  const admin = await signIn(env, ...AS.admin);
  assert.equal((await call(env, 'PUT', '/api/settings', { dayStart: 450, emailMode: 'outbox' }, admin)).status, 200);
  assert.equal((await call(env, 'GET', '/api/public/meta')).data.settings.dayStart, 450);
  assert.equal((await call(env, 'PUT', '/api/settings', { dayStart: 1200 }, admin)).status, 400);       // after dayEnd
  assert.equal((await call(env, 'PUT', '/api/settings', { emailMode: 'shout' }, admin)).status, 400);
  assert.equal((await call(env, 'PUT', '/api/settings', { favouriteColour: 'green' }, admin)).status, 400);
  const audit = (await call(env, 'GET', '/api/audit', undefined, admin)).data;
  assert.equal(audit[0].action, 'settings.edit');
  assert.equal(audit[0].userName, 'System Administrator');
});

test('users list has no password fields; a disabled user cannot sign in and their sessions stop working', async () => {
  const { env } = await setup();
  const admin = await signIn(env, ...AS.admin);
  const users = (await call(env, 'GET', '/api/users', undefined, admin)).data;
  for (const u of users) for (const k of ['password', 'password_hash', 'passwordHash', 'salt', 'verify_token_hash', 'verifyTokenHash']) assert.equal(u[k], undefined, k);
  const lecturer = await signIn(env, ...AS.lecturer);
  assert.equal((await call(env, 'PUT', '/api/users/u-l02', { status: 'disabled' }, admin)).status, 200);
  assert.equal((await call(env, 'GET', '/api/me/timetable', undefined, lecturer)).status, 401);
  const again = await call(env, 'POST', '/api/auth/login', { username: AS.lecturer[0], password: AS.lecturer[1] });
  assert.equal(again.status, 403);
  assert.equal((await call(env, 'PUT', '/api/users/u-admin', { status: 'disabled' }, admin)).status, 400);
  assert.equal((await call(env, 'PUT', '/api/users/u-l02', { role: 'emperor' }, admin)).status, 400);
});
