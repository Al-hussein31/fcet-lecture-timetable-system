/**
 * email-cron.test.js
 *
 * What it checks: the every-minute reminder job (src/cron.js) and email delivery
 * (src/lib/email.js). Reminders go out exactly 30 and 10 minutes before each published
 * lecture, Lagos time, never twice, only within the term. Delivery respects the email mode:
 * outbox (nothing leaves), redirect (everything to one demo inbox) or live, and retries a
 * failed send up to 3 times. Resend is never really called: fetch is replaced in each test.
 *
 * Implements: FR-26, FR-27, FR-28, NFR-15; spec section 12.
 */
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { makeEnv, call, signIn, AS } from './helpers/worker.js';
import worker from '../src/index.js';
import { runReminders } from '../src/cron.js';
import { deliverPending } from '../src/lib/email.js';
import { loadState } from '../src/lib/store.js';
import { lagosNow } from '../public/js/shared/time.js';

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

/** Replace fetch with a fake Resend that answers with `status` and records every call. */
function fakeResend(status = 200) {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), headers: init.headers, body: JSON.parse(init.body) });
    return new Response(JSON.stringify(status === 200 ? { id: 'em_1' } : { message: 'boom' }), { status });
  };
  return calls;
}

const count = (env, sql, ...args) => env.DB.prepare(sql).bind(...args).first('n');

/** Lecturer sessions that start at a given Lagos day and minute in the published version. */
const startingAt = (env, day, minute) => count(env, "SELECT COUNT(*) n FROM timetable_entries WHERE version_id = 'v1' AND day = ? AND start_min = ? AND lecturer_id IS NOT NULL", day, minute);

test('lagosNow at 2026-12-06T23:30Z is Monday 00:30 on 7 December', () => {
  assert.deepEqual(lagosNow(new Date('2026-12-06T23:30:00Z')), { day: 1, minutes: 30, isoDate: '2026-12-07' });
});

test('reminders at 06:30Z on Monday 7 Dec queue one reminder_30 per lecturer teaching at 08:00', async () => {
  const env = makeEnv();
  const expected = await startingAt(env, 1, 480);
  assert.ok(expected > 0);
  const r = await runReminders(env, new Date('2026-12-07T06:30:00Z'));      // 07:30 in Lagos
  assert.equal(r.queued, expected);
  const row = await env.DB.prepare("SELECT * FROM notifications WHERE kind = 'reminder_30' ORDER BY rowid DESC LIMIT 1").first();
  assert.equal(row.for_date, '2026-12-07');
  assert.match(row.subject, /starts at 08:00/);
  assert.match(row.body, /Monday, 08:00 to/);
  assert.match(row.body, /Groups: /);
  // And the 10-minute reminder for the 08:00 lectures fires at 07:50 Lagos time.
  assert.equal((await runReminders(env, new Date('2026-12-07T06:50:00Z'))).queued, expected);
});

test('running the same minute twice queues nothing new', async () => {
  const env = makeEnv();
  const when = new Date('2026-12-07T06:30:00Z');
  await runReminders(env, when);
  assert.equal((await runReminders(env, when)).queued, 0);
});

test('no reminders outside the term, or when nothing is published', async () => {
  const env = makeEnv();
  assert.equal((await runReminders(env, new Date('2027-02-01T06:30:00Z'))).queued, 0);   // a Monday after the term
  await env.DB.prepare("UPDATE timetable_versions SET status = 'superseded' WHERE id = 'v1'").run();
  assert.equal((await runReminders(env, new Date('2026-12-07T06:30:00Z'))).queued, 0);
});

test('Lagos day boundary uses Monday lectures at Sunday 23:30 UTC', async () => {
  const env = makeEnv();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO timetable_entries (id, version_id, course_id, lecturer_id, room_id, day, start_min, end_min, kind) VALUES ('e-night', 'v1', 'c-cmp101', 'l02', 'r01', 1, 60, 120, 'theory')"),
    env.DB.prepare("INSERT INTO entry_groups (entry_id, group_id) VALUES ('e-night', 'cmp-100')"),
  ]);
  const r = await runReminders(env, new Date('2026-12-06T23:30:00Z'));      // 00:30 Monday in Lagos
  assert.equal(r.queued, 1);
  assert.equal(await env.DB.prepare("SELECT for_date FROM notifications WHERE entry_id = 'e-night'").first('for_date'), '2026-12-07');
});

test('without a key, delivery marks rows outbox and calls no fetch', async () => {
  const env = makeEnv();
  const calls = fakeResend();
  await runReminders(env, new Date('2026-12-07T06:30:00Z'));
  const r = await deliverPending(env.DB, env, (await loadState(env.DB)).settings);
  assert.equal(calls.length, 0);
  assert.equal(r.sent, 0);
  assert.equal(await count(env, "SELECT COUNT(*) n FROM notifications WHERE status = 'queued'"), 0);
  assert.ok(await count(env, "SELECT COUNT(*) n FROM notifications WHERE status = 'outbox' AND sent_at IS NOT NULL") > 0);
});

test('redirect mode sends everything to DEMO_INBOX with the real recipient in the subject', async () => {
  const env = makeEnv({ RESEND_API_KEY: 'test-key', DEMO_INBOX: 'demo@example.com' });
  await env.DB.prepare('DELETE FROM notifications').run();      // only this test's emails
  const calls = fakeResend();
  await runReminders(env, new Date('2026-12-07T06:30:00Z'));
  const r = await deliverPending(env.DB, env, (await loadState(env.DB)).settings);
  assert.ok(r.sent > 0);
  assert.equal(calls[0].url, 'https://api.resend.com/emails');
  assert.equal(calls[0].headers.Authorization, 'Bearer test-key');
  assert.deepEqual(calls[0].body.to, ['demo@example.com']);
  assert.match(calls[0].body.subject, /^\[for: [^\]]+@alhikmah\.edu\.ng\] Reminder: /);
  assert.equal(calls[0].body.from, 'FCET Timetable <onboarding@resend.dev>');
  assert.equal(await count(env, "SELECT COUNT(*) n FROM notifications WHERE status = 'sent' AND kind = 'reminder_30'"), r.sent);
});

test('live mode sends to the real recipient', async () => {
  const env = makeEnv({ RESEND_API_KEY: 'test-key', DEMO_INBOX: 'demo@example.com' });
  await env.DB.prepare("UPDATE settings SET value = '\"live\"' WHERE key = 'emailMode'").run();
  await env.DB.prepare('DELETE FROM notifications').run();      // only this test's emails
  const calls = fakeResend();
  await runReminders(env, new Date('2026-12-07T06:30:00Z'));
  await deliverPending(env.DB, env, (await loadState(env.DB)).settings);
  assert.match(calls[0].body.to[0], /@alhikmah\.edu\.ng$/);
  assert.doesNotMatch(calls[0].body.subject, /^\[for:/);
});

test('a 500 from Resend marks failed and is retried until 3 attempts', async () => {
  const env = makeEnv({ RESEND_API_KEY: 'test-key', DEMO_INBOX: 'demo@example.com' });
  await env.DB.prepare("DELETE FROM notifications").run();
  await runReminders(env, new Date('2026-12-07T06:30:00Z'));
  const calls = fakeResend(500);
  const settings = (await loadState(env.DB)).settings;
  for (let i = 0; i < 4; i++) await deliverPending(env.DB, env, settings);
  const rows = (await env.DB.prepare('SELECT id, status, attempts, error FROM notifications').all()).results;
  assert.ok(rows.every((x) => x.status === 'failed' && x.attempts === 3 && /500/.test(x.error)));
  assert.equal(calls.length, rows.length * 3);
  for (const row of rows) {
    assert.equal(calls.filter((c) => c.headers['Idempotency-Key'] === `notification/${row.id}`).length, 3);
  }
});

test('the scheduled job queues and delivers in one run', async () => {
  const env = makeEnv();
  const pending = [];
  await worker.scheduled({ scheduledTime: Date.parse('2026-12-07T06:30:00Z'), cron: '* * * * *' }, env, { waitUntil: (p) => pending.push(p) });
  await Promise.all(pending);
  assert.ok(await count(env, "SELECT COUNT(*) n FROM notifications WHERE kind = 'reminder_30' AND status = 'outbox'") > 0);
});

test('registering sends the activation email straight away when a key is set', async () => {
  const env = makeEnv({ RESEND_API_KEY: 'test-key', DEMO_INBOX: 'demo@example.com' });
  await env.DB.prepare('DELETE FROM notifications').run();      // only this test's emails
  const calls = fakeResend();
  const l = await env.DB.prepare('SELECT * FROM lecturers WHERE id NOT IN (SELECT lecturer_id FROM users WHERE lecturer_id IS NOT NULL) AND on_sabbatical = 0 LIMIT 1').first();
  assert.equal((await call(env, 'POST', '/api/auth/register', { staffId: l.staff_id, email: l.email, password: 'Lecturer#2026' })).status, 200);
  assert.equal(calls.length, 1);
  assert.match(calls[0].body.text, /verify\.html\?token=/);
});

test('outbox page data says when the email key is missing', async () => {
  const env = makeEnv();
  const officer = await signIn(env, ...AS.officer);
  const r = (await call(env, 'GET', '/api/notifications', undefined, officer)).data;
  assert.equal(r.mode, 'outbox');
  assert.equal(r.keyMissing, true);
  assert.ok(r.items.length > 0 && r.items[0].subject);
  const withKey = makeEnv({ RESEND_API_KEY: 'k', DEMO_INBOX: 'demo@example.com' });
  const o2 = await signIn(withKey, ...AS.officer);
  const r2 = (await call(withKey, 'GET', '/api/notifications', undefined, o2)).data;
  assert.deepEqual([r2.mode, r2.keyMissing], ['redirect', false]);
});
