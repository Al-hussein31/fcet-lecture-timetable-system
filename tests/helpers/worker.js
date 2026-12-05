/**
 * worker.js (test helper)
 *
 * What it does: runs the real Worker (src/index.js) inside Node for tests. Each test gets a
 * fresh in-memory database loaded with db/schema.sql and db/seed.sql (see fake-d1.js), and
 * sends requests exactly like a browser would, cookies included.
 *
 * Used by: tests/worker-*.test.js and tests/email-cron.test.js
 */
import { readFileSync } from 'node:fs';
import worker from '../../src/index.js';
import { createFakeD1 } from './fake-d1.js';

const schema = readFileSync(new URL('../../db/schema.sql', import.meta.url), 'utf8');
const seed = readFileSync(new URL('../../db/seed.sql', import.meta.url), 'utf8');

/**
 * A fresh environment (the "env" Cloudflare passes to the Worker).
 * @param {object} [extra] extra bindings or secrets, for example { RESEND_API_KEY: 'x' }
 * @returns {object}
 */
export function makeEnv(extra = {}) {
  return {
    DB: createFakeD1(schema, seed),
    ASSETS: { fetch: async () => new Response('static file', { status: 200 }) },
    EMAIL_FROM: 'FCET Timetable <onboarding@resend.dev>',
    ...extra,
  };
}

/**
 * Send one request to the Worker.
 * @param {object} env from makeEnv()
 * @param {string} method
 * @param {string} path
 * @param {object} [body]
 * @param {string} [cookie] "lts_session=..."
 * @param {object} [headers] extra headers; set 'Content-Type' to override the JSON default
 * @returns {Promise<{status:number, data:any, cookie:string|null, setCookie:string|null}>}
 */
export async function call(env, method, path, body, cookie, headers = {}) {
  const h = new Headers(headers);
  if (method !== 'GET' && !h.has('Content-Type')) h.set('Content-Type', 'application/json');
  if (cookie) h.set('Cookie', cookie);
  const req = new Request(`https://lts.test${path}`, { method, headers: h, body: body === undefined || method === 'GET' ? undefined : JSON.stringify(body) });
  const pending = [];
  const res = await worker.fetch(req, env, { waitUntil: (p) => pending.push(p) });
  await Promise.all(pending);                 // let background work (emails) finish before checking
  const setCookie = res.headers.get('Set-Cookie');
  const data = await res.json().catch(() => null);
  return { status: res.status, data, setCookie, cookie: setCookie ? setCookie.split(';')[0] : null };
}

/**
 * Sign in and return the session cookie.
 * @param {object} env
 * @param {string} username
 * @param {string} password
 * @returns {Promise<string>} "lts_session=..."
 */
export async function signIn(env, username, password) {
  const r = await call(env, 'POST', '/api/auth/login', { username, password });
  if (r.status !== 200) throw new Error(`sign in failed for ${username}: ${r.status} ${r.data?.error}`);
  return r.cookie;
}

/** The demo accounts, for readable tests. */
export const AS = {
  officer: ['subdean', 'Officer#2026'],
  committee: ['dap', 'Committee#2026'],
  hod: ['hod.csc', 'Hod#2026'],
  lecturer: ['AUI/FCET/0102', 'Lecturer#2026'],
  admin: ['admin', 'Admin#2026'],
};
