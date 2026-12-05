/**
 * index.js (the Worker)
 *
 * What it does: the front door of the server. Cloudflare sends every request for /api/... here
 * (all other addresses are the static pages in public/, served by Cloudflare directly).
 * For each request it:
 *   1. blocks cross-site form posts: anything that changes data must be sent as JSON
 *   2. works out who is signed in from the session cookie
 *   3. finds the route in the table below and checks the person's role (FR-30)
 *   4. runs the route and sends its answer as JSON, or a plain-English error
 *
 * It also runs the every-minute reminder job (scheduled), see src/cron.js. After a request
 * that writes emails (registration, publishing) it delivers them in the background.
 *
 * The route table is the whole API at a glance; docs/api-contract.md describes each one.
 * Roles: null = anyone (public), 'any' = anyone signed in, or a list of roles.
 *
 * Implements: FR-30 (role-based access on every call), NFR-05, NFR-14, NFR-16.
 */
import { HttpError, fail, json } from './lib/respond.js';
import { readUser } from './lib/sessions.js';
import { loadState } from './lib/store.js';
import * as pub from './routes/public.js';
import * as auth from './routes/auth.js';
import * as versions from './routes/versions.js';
import * as entries from './routes/entries.js';
import { dashboard } from './routes/dashboard.js';
import * as records from './routes/records.js';
import * as me from './routes/me.js';
import * as issues from './routes/issues.js';
import * as admin from './routes/admin.js';
import * as notifications from './routes/notifications.js';
import { runJob } from './cron.js';

const STAFF = ['officer', 'admin', 'hod', 'committee'];
const EDITORS = ['officer', 'admin'];

/** [method, path pattern, roles, handler]. ":name" parts of a pattern become ctx.params.name. */
const ROUTES = [
  ['GET', '/api/public/meta', null, pub.meta],
  ['GET', '/api/public/timetable', null, pub.timetable],
  ['GET', '/api/public/board', null, pub.board],
  ['POST', '/api/public/issues', null, pub.studentIssue],

  ['POST', '/api/auth/login', null, auth.login],
  ['POST', '/api/auth/logout', null, auth.logout],
  ['GET', '/api/auth/me', null, auth.me],
  ['GET', '/api/auth/demo-accounts', null, auth.demoAccounts],
  ['POST', '/api/auth/register', null, auth.register],
  ['POST', '/api/auth/verify', null, auth.verify],

  ['GET', '/api/me/timetable', ['lecturer'], me.timetable],
  ['GET', '/api/me/notifications', ['lecturer'], me.notifications],
  ['GET', '/api/me/issues', ['lecturer'], me.issues],
  ['POST', '/api/me/issues', ['lecturer'], me.report],

  ['GET', '/api/dashboard', ['officer', 'admin', 'hod'], dashboard],

  ['GET', '/api/versions', STAFF, versions.list],
  ['GET', '/api/versions/compare', STAFF, versions.compare],
  ['GET', '/api/versions/:id', STAFF, versions.get],
  ['GET', '/api/versions/:id/check', STAFF, versions.check],
  ['POST', '/api/versions/:id/entries', EDITORS, entries.add],
  ['PUT', '/api/versions/:id/entries/:entryId', EDITORS, entries.edit],
  ['DELETE', '/api/versions/:id/entries/:entryId', EDITORS, entries.remove],
  ['POST', '/api/versions/:id/submit', EDITORS, versions.submit],
  ['POST', '/api/versions/:id/approve', ['committee'], versions.approve],
  ['POST', '/api/versions/:id/reject', ['committee'], versions.reject],
  ['POST', '/api/versions/:id/publish', EDITORS, versions.publish],
  ['POST', '/api/versions/:id/revise', EDITORS, versions.revise],

  ['PUT', '/api/rooms/:id/department', ['hod', 'officer', 'admin'], records.assignRoom],
  ...['departments', 'programmes', 'courses', 'lecturers', 'groups', 'rooms', 'allocations'].flatMap((kind) => [
    ['GET', `/api/${kind}`, STAFF, records.list],
    ['POST', `/api/${kind}`, EDITORS, records.add],
    ['PUT', `/api/${kind}/:id`, EDITORS, records.edit],
    ['DELETE', `/api/${kind}/:id`, EDITORS, records.deactivate],
  ]),

  ['GET', '/api/notifications', EDITORS, notifications.list],
  ['GET', '/api/issues', EDITORS, issues.list],
  ['POST', '/api/issues', EDITORS, issues.record],
  ['PUT', '/api/issues/:id', EDITORS, issues.update],
  ['GET', '/api/settings', 'any', admin.getSettings],
  ['PUT', '/api/settings', ['admin'], admin.putSettings],
  ['GET', '/api/users', ['admin'], admin.listUsers],
  ['PUT', '/api/users/:id', ['admin'], admin.putUser],
  ['GET', '/api/audit', ['admin', 'officer'], admin.audit],
];

/**
 * Find the route for a method and path.
 * @param {string} method
 * @param {string} path without a trailing slash
 * @returns {{route: any[], params: object}|null}
 */
function match(method, path) {
  const parts = path.split('/');
  for (const route of ROUTES) {
    if (route[0] !== method) continue;
    const pattern = route[1].split('/');
    if (pattern.length !== parts.length) continue;
    const params = {};
    const same = pattern.every((p, i) => {
      if (p.startsWith(':')) { params[p.slice(1)] = decodeURIComponent(parts[i]); return true; }
      return p === parts[i];
    });
    if (same) return { route, params };
  }
  return null;
}

/**
 * Handle one API request.
 * @param {Request} request
 * @param {object} env bindings: DB, ASSETS, secrets
 * @param {ExecutionContext} execCtx lets work finish after the answer is sent (emails)
 * @returns {Promise<Response>}
 */
async function handleApi(request, env, execCtx) {
  const url = new URL(request.url);
  const method = request.method;

  // 1. Anything that changes data must be JSON. A form on another website cannot send JSON
  //    to us without the browser asking our permission first, so this stops forged requests.
  if (method !== 'GET' && method !== 'HEAD') {
    const type = request.headers.get('Content-Type') || '';
    if (!type.toLowerCase().startsWith('application/json')) throw fail(403, 'Request blocked.');
  }

  const found = match(method, url.pathname.replace(/\/+$/, ''));
  if (!found) throw fail(404, 'Not found.');
  const [, , roles, handler] = found.route;

  // 2 and 3. Who is this, and may they do it? (Hiding a button is never the only protection.)
  const user = await readUser(env.DB, request);
  if (roles) {
    if (!user) throw fail(401, 'Please sign in.');
    if (roles !== 'any' && !roles.includes(user.role)) throw fail(403, 'Your role cannot do this.');
  }

  let body = {};
  if (method === 'POST' || method === 'PUT') {
    const text = await request.text();
    if (text) {
      try { body = JSON.parse(text); } catch { throw fail(400, 'The request was not valid JSON.'); }
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw fail(400, 'The request was not valid JSON.');
  }

  // Records are loaded at most once per request, and only by routes that need them.
  let statePromise = null;
  const ctx = {
    request, env, db: env.DB, user, params: found.params, body,
    query: Object.fromEntries(url.searchParams),
    state: () => (statePromise ||= loadState(env.DB)),
    waitUntil: (p) => execCtx?.waitUntil?.(p),
  };

  // 4. Run it. A route returns plain data (sent as JSON) or a full Response (to set a cookie).
  const result = await handler(ctx);
  return result instanceof Response ? result : json(result);
}

export default {
  /** Every web request. */
  async fetch(request, env, execCtx) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    try {
      return await handleApi(request, env, execCtx);
    } catch (err) {
      if (err instanceof HttpError) return json({ error: err.message }, err.status);
      console.error('Unexpected error', request.method, url.pathname, err);
      return json({ error: 'Something went wrong on the server.' }, 500);
    }
  },

  /** Every minute (Cron Trigger): lecture reminders, then email delivery. */
  async scheduled(event, env, execCtx) {
    execCtx.waitUntil(runJob(env, new Date(event.scheduledTime)));
  },
};
