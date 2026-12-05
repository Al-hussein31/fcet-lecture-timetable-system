/**
 * worker-public-auth.test.js
 *
 * What it checks: the real Worker's public routes (timetable, board, student reports) and
 * everything about signing in: cookies, roles, registration and the activation link.
 * The public cases are the same ones the design-phase mock passed, so pages behave the same.
 *
 * Implements: FR-23, FR-24, FR-25, FR-29, FR-30, NFR-05, NFR-16; spec section 7.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, call, signIn, AS } from './helpers/worker.js';
import { sha256 } from '../src/lib/passwords.js';
import * as auth from '../src/routes/auth.js';

test('public timetable filtered by programme and level returns only that group, as Sessions', async () => {
  const env = makeEnv();
  const { status, data } = await call(env, 'GET', '/api/public/timetable?programme=CMP&level=300');
  assert.equal(status, 200);
  assert.ok(data.sessions.length > 0);
  for (const s of data.sessions) {
    assert.ok(s.groups.some((g) => g.label === 'CMP 300L'));
    assert.equal(s.versionId, 'v1');
    assert.ok(s.course.code && s.room.name && s.lecturer.name);
    assert.equal(typeof s.isFixed, 'boolean');
  }
});

test('a lecturer on sabbatical has an empty public timetable', async () => {
  const { data } = await call(makeEnv(), 'GET', '/api/public/timetable?lecturer=l28');
  assert.deepEqual(data.sessions, []);
});

test('public meta tells pages the term, published version, email domain and settings', async () => {
  const { data } = await call(makeEnv(), 'GET', '/api/public/meta');
  assert.equal(data.term.name, '2026/2027 First Semester');
  assert.equal(data.version.no, 1);
  assert.equal(data.settings.emailDomain, 'alhikmah.edu.ng');
  assert.deepEqual(data.levels, [100, 200, 300, 400]);
  assert.equal(data.programmes.find((p) => p.code === 'INS').department, 'Data Science and Technology');
});

test('board returns all published sessions and only the faculty rooms', async () => {
  const { data } = await call(makeEnv(), 'GET', '/api/public/board');
  assert.equal(data.sessions.length, 104);
  assert.ok(data.rooms.every((r) => !r.isExternal));
});

test('public routes work with no published version', async () => {
  const env = makeEnv();
  await env.DB.prepare("UPDATE timetable_versions SET status = 'draft'").run();
  const meta = await call(env, 'GET', '/api/public/meta');
  assert.equal(meta.status, 200);
  assert.equal(meta.data.version, null);
  assert.deepEqual((await call(env, 'GET', '/api/public/timetable?programme=CMP&level=100')).data.sessions, []);
  assert.deepEqual((await call(env, 'GET', '/api/public/board')).data.sessions, []);
});

test('a student report with an empty message is rejected with 400', async () => {
  const r = await call(makeEnv(), 'POST', '/api/public/issues', { programmeId: 'p-cmp', level: 300, message: '   ' });
  assert.equal(r.status, 400);
  assert.equal(r.data.error, 'Please describe the problem.');
});

test('a valid student report is stored as an unverified student issue with a hashed IP', async () => {
  const env = makeEnv();
  const r = await call(env, 'POST', '/api/public/issues', { programmeId: 'p-cyb', level: 300, message: 'CYB 305 is missing on Thursday.' }, null, { 'CF-Connecting-IP': '102.89.1.2' });
  assert.equal(r.status, 200);
  const row = await env.DB.prepare('SELECT * FROM issues WHERE id = ?').bind(r.data.id).first();
  assert.equal(row.source, 'student');
  assert.equal(row.reporter_programme, 'CYB');
  assert.equal(row.ip_hash, await sha256('102.89.1.2'));
});

test('the sixth student report from one IP within an hour is 429', async () => {
  const env = makeEnv();
  const send = () => call(env, 'POST', '/api/public/issues', { programmeId: 'p-cmp', level: 100, message: 'Clash on Monday' }, null, { 'CF-Connecting-IP': '41.58.0.9' });
  for (let i = 0; i < 5; i++) assert.equal((await send()).status, 200);
  const sixth = await send();
  assert.equal(sixth.status, 429);
  assert.equal(sixth.data.error, 'Too many reports from this connection. Try again later.');
  // Someone else on another connection is not affected.
  const other = await call(env, 'POST', '/api/public/issues', { programmeId: 'p-cmp', level: 100, message: 'Hi' }, null, { 'CF-Connecting-IP': '41.58.0.10' });
  assert.equal(other.status, 200);
});

test('login with a wrong password says so without saying which part was wrong', async () => {
  const env = makeEnv();
  const bad = await call(env, 'POST', '/api/auth/login', { username: 'subdean', password: 'nope' });
  assert.equal(bad.status, 401);
  assert.equal(bad.data.error, 'Staff ID or password is not correct.');
  const unknown = await call(env, 'POST', '/api/auth/login', { username: 'nobody', password: 'nope' });
  assert.equal(unknown.data.error, 'Staff ID or password is not correct.');
});

test('login sets an HttpOnly Secure SameSite=Lax cookie and stores only its hash', async () => {
  const env = makeEnv();
  const r = await call(env, 'POST', '/api/auth/login', { username: 'SUBDEAN', password: 'Officer#2026' });
  assert.equal(r.status, 200);
  assert.equal(r.data.user.role, 'officer');
  assert.equal(r.data.user.name, 'Dr. Rasheed Adebisi');
  assert.match(r.setCookie, /^lts_session=[0-9a-f]{64};/);
  for (const part of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/']) assert.ok(r.setCookie.includes(part), part);
  const token = r.cookie.split('=')[1];
  const { results } = await env.DB.prepare('SELECT token_hash FROM sessions').all();
  assert.equal(results.length, 1);
  assert.notEqual(results[0].token_hash, token);
  assert.equal(results[0].token_hash, await sha256(token));
  const me = await call(env, 'GET', '/api/auth/me', undefined, r.cookie);
  assert.equal(me.data.user.role, 'officer');
});

test('a pending account cannot sign in', async () => {
  const r = await call(makeEnv(), 'POST', '/api/auth/login', { username: 'AUI/FCET/0119', password: 'Lecturer#2026' });
  assert.equal(r.status, 403);
  assert.match(r.data.error, /waiting for email confirmation/);
});

test('me with no cookie, a forged cookie, or an expired session returns user null', async () => {
  const env = makeEnv();
  assert.deepEqual((await call(env, 'GET', '/api/auth/me')).data, { user: null });
  assert.deepEqual((await call(env, 'GET', '/api/auth/me', undefined, 'lts_session=' + 'ab'.repeat(32))).data, { user: null });
  const cookie = await signIn(env, ...AS.officer);
  await env.DB.prepare("UPDATE sessions SET expires_at = '2000-01-01T00:00:00.000Z'").run();
  assert.deepEqual((await call(env, 'GET', '/api/auth/me', undefined, cookie)).data, { user: null });
  assert.equal((await call(env, 'GET', '/api/dashboard', undefined, cookie)).status, 401);
});

test('roles are enforced: no cookie is 401, a lecturer is 403 on staff routes', async () => {
  const env = makeEnv();
  assert.equal((await call(env, 'GET', '/api/issues')).status, 401);
  const lecturer = await signIn(env, ...AS.lecturer);
  const r = await call(env, 'GET', '/api/issues', undefined, lecturer);
  assert.equal(r.status, 403);
  assert.equal(r.data.error, 'Your role cannot do this.');
});

test('POST without a JSON content type is 403 Request blocked', async () => {
  const r = await call(makeEnv(), 'POST', '/api/auth/login', { username: 'subdean', password: 'Officer#2026' }, null, { 'Content-Type': 'application/x-www-form-urlencoded' });
  assert.equal(r.status, 403);
  assert.equal(r.data.error, 'Request blocked.');
});

test('an unknown API path is 404 and static pages are passed to the assets', async () => {
  const env = makeEnv();
  const r = await call(env, 'GET', '/api/nothing-here');
  assert.equal(r.status, 404);
  assert.equal(r.data.error, 'Not found.');
  const res = await (await import('../src/index.js')).default.fetch(new Request('https://lts.test/index.html'), env, { waitUntil() {} });
  assert.equal(await res.text(), 'static file');
});

test('demo accounts panel follows the setting', async () => {
  const env = makeEnv();
  const on = await call(env, 'GET', '/api/auth/demo-accounts');
  assert.equal(on.data.length, 5);
  await env.DB.prepare("UPDATE settings SET value = 'false' WHERE key = 'demoAccounts'").run();
  assert.deepEqual((await call(env, 'GET', '/api/auth/demo-accounts')).data, []);
});

/** Register Hafsat-style: a lecturer on the staff list who has no account yet. */
async function lecturerWithoutAccount(env) {
  return env.DB.prepare('SELECT * FROM lecturers WHERE id NOT IN (SELECT lecturer_id FROM users WHERE lecturer_id IS NOT NULL) AND on_sabbatical = 0 LIMIT 1').first();
}

test('the registration email policy requires the approved roster mailbox', () => {
  const listed = ' Staff.Member@alhikmah.edu.ng ';
  assert.equal(auth.registrationEmail('STAFF.MEMBER@alhikmah.edu.ng', listed, 'alhikmah.edu.ng'), 'staff.member@alhikmah.edu.ng');
  assert.throws(() => auth.registrationEmail('different.staff@alhikmah.edu.ng', listed, 'alhikmah.edu.ng'), /on the faculty list/);
});

test('registration delivers to the listed address when the configured domain is uppercase', async () => {
  const env = makeEnv();
  const l = await lecturerWithoutAccount(env);
  await env.DB.prepare("UPDATE settings SET value = ? WHERE key = 'emailDomain'").bind(JSON.stringify('ALHIKMAH.EDU.NG')).run();
  const response = await call(env, 'POST', '/api/auth/register', { staffId: l.staff_id, email: l.email, password: 'ExamplePassword2026' });
  assert.equal(response.status, 200);
  const recipient = await env.DB.prepare("SELECT recipient FROM notifications WHERE kind = 'verify' AND lecturer_id = ?").bind(l.id).first('recipient');
  assert.equal(recipient, l.email);
});

test('register creates a pending user and a verify email whose body holds the activation link', async () => {
  const env = makeEnv();
  const l = await lecturerWithoutAccount(env);
  const r = await call(env, 'POST', '/api/auth/register', { staffId: l.staff_id.toLowerCase(), email: l.email.toUpperCase(), password: 'Lecturer#2026' });
  assert.equal(r.status, 200, r.data?.error);
  const u = await env.DB.prepare('SELECT * FROM users WHERE lecturer_id = ?').bind(l.id).first();
  assert.equal(u.status, 'pending');
  assert.equal(u.email, l.email.toLowerCase());
  const n = await env.DB.prepare("SELECT * FROM notifications WHERE kind = 'verify' AND lecturer_id = ?").bind(l.id).first();
  assert.match(n.body, /https:\/\/lts\.test\/verify\.html\?token=[0-9a-f]{64}/);
});

test('registration rolls back when activation mail queueing fails', async (t) => {
  const env = makeEnv();
  const l = await lecturerWithoutAccount(env);
  await env.DB.exec(`CREATE TRIGGER reject_notice BEFORE INSERT ON notifications
    BEGIN SELECT RAISE(ABORT, 'Notification storage unavailable'); END`);
  t.mock.method(console, 'error', () => {});
  const result = await call(env, 'POST', '/api/auth/register', { staffId: l.staff_id, email: l.email, password: 'ExamplePassword2026' });
  assert.equal(result.status, 500);
  assert.equal(await env.DB.prepare('SELECT id FROM users WHERE lecturer_id = ?').bind(l.id).first('id'), null);
  assert.equal(await env.DB.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'user.register' AND target = ?").bind(l.staff_id).first('n'), 0);
});

test('register refuses unknown staff IDs, other email domains, short passwords and existing accounts', async () => {
  const env = makeEnv();
  const l = await lecturerWithoutAccount(env);
  const err = async (body) => (await call(env, 'POST', '/api/auth/register', body));
  assert.equal((await err({ staffId: 'AUI/FCET/9999', email: 'x@alhikmah.edu.ng', password: 'Lecturer#2026' })).status, 400);
  assert.match((await err({ staffId: l.staff_id, email: 'me@gmail.com', password: 'Lecturer#2026' })).data.error, /@alhikmah\.edu\.ng/);
  assert.equal((await err({ staffId: l.staff_id, email: l.email, password: 'short' })).status, 400);
  assert.equal((await err({ staffId: 'AUI/FCET/0102', email: 'aminat.yusuf@alhikmah.edu.ng', password: 'Lecturer#2026' })).status, 409);
});

test('the activation link works once, and not after 24 hours; registering again gives a new link', async () => {
  const env = makeEnv();
  const l = await lecturerWithoutAccount(env);
  const register = () => call(env, 'POST', '/api/auth/register', { staffId: l.staff_id, email: l.email, password: 'Lecturer#2026' });
  const tokenOf = async () => (await env.DB.prepare("SELECT body FROM notifications WHERE kind = 'verify' AND lecturer_id = ? ORDER BY scheduled_for DESC, rowid DESC").bind(l.id).first('body')).match(/token=([0-9a-f]+)/)[1];

  await register();
  const old = await tokenOf();
  await env.DB.prepare("UPDATE users SET verify_expires_at = '2000-01-01T00:00:00.000Z' WHERE lecturer_id = ?").bind(l.id).run();
  const expired = await call(env, 'POST', '/api/auth/verify', { token: old });
  assert.equal(expired.status, 410);

  assert.equal((await register()).status, 200);          // still pending, so a new link is sent
  const fresh = await tokenOf();
  assert.notEqual(fresh, old);
  const ok = await call(env, 'POST', '/api/auth/verify', { token: fresh });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.name, l.name);
  assert.equal((await call(env, 'POST', '/api/auth/verify', { token: fresh })).status, 400);
  await signIn(env, l.staff_id, 'Lecturer#2026');
});

test('logout deletes the session row and clears the cookie', async () => {
  const env = makeEnv();
  const cookie = await signIn(env, ...AS.admin);
  const r = await call(env, 'POST', '/api/auth/logout', {}, cookie);
  assert.equal(r.status, 200);
  assert.match(r.setCookie, /Max-Age=0/);
  assert.equal(await env.DB.prepare('SELECT COUNT(*) n FROM sessions').first('n'), 0);
});
