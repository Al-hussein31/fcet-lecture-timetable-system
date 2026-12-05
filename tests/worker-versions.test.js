/**
 * worker-versions.test.js
 *
 * What it checks: timetable versions on the real Worker. Reading and checking versions, adding,
 * moving and removing sessions with the clash rules enforced by the server, and the whole
 * approval workflow: submit, approve or reject, publish (with change emails), revise.
 *
 * Implements: FR-11 to FR-22, FR-27, FR-28, FR-30; spec sections 9 and 11; decision 1
 * (hard clashes block saving outright).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, call, signIn, AS } from './helpers/worker.js';

/** A fresh environment plus a signed-in cookie for each role used here. */
async function setup() {
  const env = makeEnv();
  return { env, officer: await signIn(env, ...AS.officer), committee: await signIn(env, ...AS.committee) };
}

/** Put version 2 back in front of the committee (the design's "review" scenario). */
async function v2Submitted(env) {
  await env.DB.batch([
    env.DB.prepare("UPDATE timetable_versions SET status = 'submitted' WHERE id = 'v2'"),
    env.DB.prepare("DELETE FROM approvals WHERE version_id = 'v2'"),
  ]);
}

const entryRow = (env, id) => env.DB.prepare('SELECT * FROM timetable_entries WHERE id = ?').bind(id).first();

test('versions list is newest first with readable names and counts', async () => {
  const { env, officer } = await setup();
  const { status, data } = await call(env, 'GET', '/api/versions', undefined, officer);
  assert.equal(status, 200);
  assert.deepEqual(data.map((v) => v.no), [3, 2, 1]);
  assert.equal(data[2].createdByName, 'Dr. Rasheed Adebisi');
  assert.equal(data[2].entryCount, 104);
  assert.equal(data[2].decisions[0].byName, 'Prof. Saidat Oyeleke');
});

test('a lecturer calling GET /api/versions gets 403, and an unknown version is 404', async () => {
  const { env, officer } = await setup();
  const lecturer = await signIn(env, ...AS.lecturer);
  assert.equal((await call(env, 'GET', '/api/versions', undefined, lecturer)).status, 403);
  const r = await call(env, 'GET', '/api/versions/v99', undefined, officer);
  assert.equal(r.status, 404);
  assert.equal(r.data.error, 'Version not found.');
});

test('checking version 3 finds 3 hard clashes and 2 unscheduled courses', async () => {
  const { env, officer } = await setup();
  const r = (await call(env, 'GET', '/api/versions/v3/check', undefined, officer)).data;
  assert.equal(r.hard.length, 3);
  assert.deepEqual(r.hard.map((h) => h.type).sort(), ['group', 'lecturer', 'room']);
  assert.equal(r.coverage.filter((c) => c.scheduledMinutes === 0).length, 2);
  assert.ok(r.warnings.some((w) => w.type === 'capacity'));
  assert.ok(r.warnings.some((w) => w.type === 'roomType'));
});

test('comparing version 1 with version 2 finds the 4 moved lectures', async () => {
  const { env, officer } = await setup();
  const r = (await call(env, 'GET', '/api/versions/compare?a=v1&b=v2', undefined, officer)).data;
  assert.deepEqual([r.moved.length, r.added.length, r.removed.length], [4, 0, 0]);
});

test('dashboard counts match the check of the newest version', async () => {
  const { env, officer } = await setup();
  const d = (await call(env, 'GET', '/api/dashboard', undefined, officer)).data;
  const c = (await call(env, 'GET', '/api/versions/v3/check', undefined, officer)).data;
  assert.equal(d.current.id, 'v3');
  assert.deepEqual(d.counts, { hard: c.hard.length, warnings: c.warnings.length, unscheduled: c.coverage.length });
  assert.equal(d.published.no, 1);
  assert.ok(d.coveragePercent > 0 && d.coveragePercent <= 100);
  assert.ok(d.roomUsage.length > 0);
  assert.ok(d.recent.length > 0 && d.recent[0].userName);
  assert.equal(typeof d.openIssues, 'number');
});

test('adding a free session saves it with its groups and records it in the audit log', async () => {
  const { env, officer } = await setup();
  const body = { courseId: 'c-cmp101', lecturerId: 'l18', roomId: 'r01', groupIds: ['cmp-100'], day: 6, start: 480, end: 540, kind: 'theory' };
  const r = await call(env, 'POST', '/api/versions/v3/entries', body, officer);
  assert.equal(r.status, 200, r.data?.error);
  const row = await entryRow(env, r.data.id);
  assert.deepEqual([row.day, row.start_min, row.end_min, row.room_id, row.version_id], [6, 480, 540, 'r01', 'v3']);
  assert.equal(await env.DB.prepare('SELECT group_id FROM entry_groups WHERE entry_id = ?').bind(r.data.id).first('group_id'), 'cmp-100');
  assert.equal(await env.DB.prepare("SELECT COUNT(*) n FROM audit_log WHERE action = 'entry.add'").first('n'), 1);
});

test('a concurrent timetable change forces a draft save to be checked again', async (t) => {
  const { env, officer } = await setup();
  const batch = env.DB.batch;
  t.mock.method(env.DB, 'batch', (statements) => {
    if (statements.some((s) => s.sql.includes('INSERT INTO timetable_entries'))) {
      env.DB.raw.exec(`INSERT INTO timetable_entries (id, version_id, course_id, room_id, day, start_min, end_min, kind)
        VALUES ('concurrent-entry', 'v3', 'c-cmp101', 'r01', 6, 480, 540, 'theory');`);
    }
    return batch(statements);
  });
  const body = { courseId: 'c-cmp101', lecturerId: 'l18', roomId: 'r01', groupIds: ['cmp-100'], day: 6, start: 480, end: 540, kind: 'theory' };
  assert.equal((await call(env, 'POST', '/api/versions/v3/entries', body, officer)).status, 409);
  assert.equal(await env.DB.prepare("SELECT COUNT(*) AS n FROM timetable_entries WHERE version_id = 'v3' AND room_id = 'r01' AND day = 6 AND start_min = 480").first('n'), 1);
  assert.equal(await env.DB.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'entry.add'").first('n'), 0);
});

test('an FCET course in a borrowed room is checked for room clashes too', async () => {
  const { env, officer } = await setup();
  const before = await env.DB.prepare("SELECT COUNT(*) n FROM timetable_entries WHERE version_id = 'v3'").first('n');
  const r = await call(env, 'POST', '/api/versions/v3/entries', { courseId: 'c-cmp101', lecturerId: 'l18', roomId: 'x01', groupIds: ['cmp-400'], day: 1, start: 480, end: 540, kind: 'theory' }, officer);
  assert.equal(r.status, 409);
  assert.match(r.data.error, /Room clash: University Main Auditorium/);
  assert.equal(await env.DB.prepare("SELECT COUNT(*) n FROM timetable_entries WHERE version_id = 'v3'").first('n'), before);
});

test('a clashing move returns 409 naming both courses and leaves the draft unchanged', async () => {
  const { env, officer } = await setup();
  const { sessions } = (await call(env, 'GET', '/api/versions/v3', undefined, officer)).data;
  const free = sessions.filter((s) => !s.isFixed);
  const a = free[0];
  const b = free.find((s) => s.day !== a.day && s.course.id !== a.course.id);
  const before = await entryRow(env, a.id);
  const r = await call(env, 'PUT', `/api/versions/v3/entries/${a.id}`, {
    courseId: a.course.id, lecturerId: a.lecturer.id, roomId: b.room.id, groupIds: a.groups.map((g) => g.id),
    day: b.day, start: b.start, end: b.end, kind: a.kind,
  }, officer);
  assert.equal(r.status, 409);
  assert.match(r.data.error, new RegExp(a.course.code));
  assert.match(r.data.error, new RegExp(b.course.code));
  assert.deepEqual(await entryRow(env, a.id), before);
});

test('bad input is 400 and changes nothing', async () => {
  const { env, officer } = await setup();
  const base = { courseId: 'c-cmp101', lecturerId: 'l18', roomId: 'r01', groupIds: ['cmp-100'], day: 6, start: 480, end: 540, kind: 'theory' };
  const cases = [
    [{ courseId: 'c-nope' }, 'Choose a course from the list.'],
    [{ roomId: 'r-nope' }, 'Choose a room from the list.'],
    [{ groupIds: [] }, 'Choose at least one student group.'],
    [{ lecturerId: 'l-nope' }, 'Choose a lecturer from the list.'],
    [{ end: 480 }, 'End time must be after start time.'],
    [{ start: 1050, end: 1290 }, /end of the teaching day/],
    [{ day: 9 }, 'Choose a day from Monday to Sunday.'],
    [{ kind: 'seminar' }, 'Choose theory or practical.'],
  ];
  for (const [change, message] of cases) {
    const r = await call(env, 'POST', '/api/versions/v3/entries', { ...base, ...change }, officer);
    assert.equal(r.status, 400, JSON.stringify(change));
    if (message instanceof RegExp) assert.match(r.data.error, message); else assert.equal(r.data.error, message);
  }
  assert.equal(await env.DB.prepare("SELECT COUNT(*) n FROM timetable_entries WHERE version_id = 'v3'").first('n'), 102);
});

test('editing a non-draft version is 409 with the exact message', async () => {
  const { env, officer } = await setup();
  const r = await call(env, 'DELETE', '/api/versions/v1/entries/e1001', undefined, officer);
  assert.equal(r.status, 409);
  assert.equal(r.data.error, 'Version 1 is published. Only drafts can be edited. Create a revision to make changes.');
});

test('deleting a session from a draft removes it and its group links', async () => {
  const { env, officer } = await setup();
  const id = (await env.DB.prepare("SELECT id FROM timetable_entries WHERE version_id = 'v3' AND is_fixed = 0 LIMIT 1").first('id'));
  assert.equal((await call(env, 'DELETE', `/api/versions/v3/entries/${id}`, undefined, officer)).status, 200);
  assert.equal(await entryRow(env, id), null);
  assert.equal(await env.DB.prepare('SELECT COUNT(*) n FROM entry_groups WHERE entry_id = ?').bind(id).first('n'), 0);
  assert.equal((await call(env, 'DELETE', '/api/versions/v3/entries/e-nope', undefined, officer)).status, 404);
});

test('a draft keeps general lectures fixed by another faculty', async () => {
  const { env, officer } = await setup();
  const path = '/api/versions/v3/entries/e3001';
  const before = await entryRow(env, 'e3001');
  const moved = await call(env, 'PUT', path, {
    courseId: before.course_id, roomId: before.room_id, groupIds: ['cmp-100'],
    day: 6, start: 480, end: 600, kind: before.kind,
  }, officer);
  assert.equal(moved.status, 409);
  assert.equal((await call(env, 'DELETE', path, undefined, officer)).status, 409);
  assert.deepEqual(await entryRow(env, 'e3001'), before);
});

test('submitting a draft that still has hard clashes is refused with 409', async () => {
  const { env, officer } = await setup();
  const r = await call(env, 'POST', '/api/versions/v3/submit', {}, officer);
  assert.equal(r.status, 409);
  assert.equal(r.data.error, 'Fix the 3 clashes before submitting.');
});

test('the committee approves or rejects a submitted version; only the committee may', async () => {
  const { env, officer, committee } = await setup();
  await v2Submitted(env);
  assert.equal((await call(env, 'POST', '/api/versions/v2/approve', {}, officer)).status, 403);
  const noComments = await call(env, 'POST', '/api/versions/v2/reject', { comments: '  ' }, committee);
  assert.equal(noComments.status, 400);
  assert.equal(noComments.data.error, 'Add comments so the officer knows what to change.');
  assert.equal((await call(env, 'POST', '/api/versions/v2/approve', { comments: 'Fine.' }, committee)).status, 200);
  const v2 = (await call(env, 'GET', '/api/versions/v2', undefined, officer)).data.version;
  assert.equal(v2.status, 'approved');
  assert.equal(v2.decisions.at(-1).byName, 'Prof. Saidat Oyeleke');
  assert.equal(v2.decisions.at(-1).comments, 'Fine.');
  // A decided version cannot be decided again.
  assert.equal((await call(env, 'POST', '/api/versions/v2/reject', { comments: 'No' }, committee)).status, 409);
});

test('a committee decision that arrives second is refused without another approval or audit', async (t) => {
  const { env, committee } = await setup();
  await v2Submitted(env);
  const batch = env.DB.batch;
  t.mock.method(env.DB, 'batch', (statements) => {
    if (statements.some((s) => s.sql.includes('INSERT INTO approvals'))) {
      env.DB.raw.exec("UPDATE timetable_versions SET status = 'rejected' WHERE id = 'v2'");
    }
    return batch(statements);
  });
  assert.equal((await call(env, 'POST', '/api/versions/v2/approve', {}, committee)).status, 409);
  assert.equal(await env.DB.prepare("SELECT COUNT(*) AS n FROM approvals WHERE version_id = 'v2'").first('n'), 0);
  assert.equal(await env.DB.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'version.approve' AND target = 'Version 2'").first('n'), 0);
});

test('only an approved version can be published', async () => {
  const { env, officer } = await setup();
  const r = await call(env, 'POST', '/api/versions/v3/publish', {}, officer);
  assert.equal(r.status, 409);
  assert.equal(r.data.error, 'Only an approved version can be published (FR-21).');
});

test('publish supersedes the old version and queues one changed email per affected lecturer', async () => {
  const { env, officer, committee } = await setup();
  await v2Submitted(env);
  await call(env, 'POST', '/api/versions/v2/approve', {}, committee);
  const r = await call(env, 'POST', '/api/versions/v2/publish', {}, officer);
  assert.equal(r.status, 200, r.data?.error);
  assert.ok(r.data.notified > 0);
  const rows = (await env.DB.prepare("SELECT lecturer_id, subject, body FROM notifications WHERE kind = 'changed' AND version_id = 'v2'").all()).results;
  assert.equal(rows.length, r.data.notified);
  assert.equal(new Set(rows.map((x) => x.lecturer_id)).size, rows.length);
  assert.match(rows[0].subject, /Timetable updated: version 2/);
  assert.match(rows[0].body, /(Mon|Tue|Wed|Thu|Fri|Sat)/);   // the email lists what changed
  const list = (await call(env, 'GET', '/api/versions', undefined, officer)).data;
  assert.equal(list.find((v) => v.id === 'v1').status, 'superseded');
  assert.equal(list.find((v) => v.id === 'v2').status, 'published');
  assert.equal((await call(env, 'GET', '/api/public/meta')).data.version.no, 2);
});

test('publishing a non-current term leaves the current publication in place', async () => {
  const { env, officer } = await setup();
  await env.DB.exec(`INSERT INTO terms (id, name, semester, start_date, end_date, is_current)
    VALUES ('other-term', 'Other term', 2, '2027-02-01', '2027-06-01', 0);
    UPDATE timetable_versions SET term_id = 'other-term', status = 'approved' WHERE id = 'v2';`);
  const response = await call(env, 'POST', '/api/versions/v2/publish', {}, officer);
  assert.equal(response.status, 200);
  assert.equal((await call(env, 'GET', '/api/public/meta')).data.version?.no, 1);
  const notice = await env.DB.prepare("SELECT kind, subject FROM notifications WHERE version_id = 'v2' ORDER BY rowid DESC").first();
  assert.deepEqual(notice, { kind: 'published', subject: 'Timetable published: Other term (version 2)' });
});

test('publication rolls back when notification queueing fails', async (t) => {
  const { env, officer, committee } = await setup();
  await v2Submitted(env);
  await call(env, 'POST', '/api/versions/v2/approve', {}, committee);
  await env.DB.exec(`CREATE TRIGGER reject_notice BEFORE INSERT ON notifications
    BEGIN SELECT RAISE(ABORT, 'Notification storage unavailable'); END`);
  t.mock.method(console, 'error', () => {});
  assert.equal((await call(env, 'POST', '/api/versions/v2/publish', {}, officer)).status, 500);
  const { results } = await env.DB.prepare("SELECT status FROM timetable_versions WHERE id IN ('v1', 'v2') ORDER BY id").all();
  assert.deepEqual(results.map((v) => v.status), ['published', 'approved']);
  assert.equal(await env.DB.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'version.publish' AND target = 'Version 2'").first('n'), 0);
});

test('publication refuses a stale comparison after another version is published', async (t) => {
  const { env, officer } = await setup();
  await env.DB.prepare("UPDATE timetable_versions SET status = 'approved' WHERE id = 'v2'").run();
  const batch = env.DB.batch;
  t.mock.method(env.DB, 'batch', (statements) => {
    if (statements.some((s) => s.sql.includes("SET status = 'published'"))) {
      env.DB.raw.exec(`UPDATE timetable_versions SET status = 'superseded' WHERE id = 'v1';
        UPDATE timetable_versions SET status = 'published' WHERE id = 'v3';`);
    }
    return batch(statements);
  });
  assert.equal((await call(env, 'POST', '/api/versions/v2/publish', {}, officer)).status, 409);
  const { results } = await env.DB.prepare("SELECT id FROM timetable_versions WHERE status = 'published'").all();
  assert.deepEqual(results, [{ id: 'v3' }]);
  assert.equal(await env.DB.prepare("SELECT COUNT(*) AS n FROM notifications WHERE kind = 'changed' AND version_id = 'v2'").first('n'), 0);
});

test('revise copies every entry and its groups into a new draft', async () => {
  const { env, officer } = await setup();
  const r = await call(env, 'POST', '/api/versions/v1/revise', {}, officer);
  assert.equal(r.status, 200, r.data?.error);
  assert.deepEqual([r.data.id, r.data.no], ['v4', 4]);
  const n = (sql) => env.DB.prepare(sql).first('n');
  assert.equal(await n("SELECT COUNT(*) n FROM timetable_entries WHERE version_id = 'v4'"), 104);
  assert.equal(await n("SELECT COUNT(*) n FROM entry_groups eg JOIN timetable_entries e ON e.id = eg.entry_id WHERE e.version_id = 'v4'"),
    await n("SELECT COUNT(*) n FROM entry_groups eg JOIN timetable_entries e ON e.id = eg.entry_id WHERE e.version_id = 'v1'"));
  const v4 = (await call(env, 'GET', '/api/versions/v4', undefined, officer)).data.version;
  assert.equal(v4.status, 'draft');
  assert.equal(v4.basedOnId, 'v1');
  // Revising a draft is refused.
  assert.equal((await call(env, 'POST', '/api/versions/v3/revise', {}, officer)).status, 409);
});
