/**
 * api.js
 *
 * What it does: the ONE door through which every page talks to the server.
 * Pages never call fetch() directly; they call api.get('/api/...'), api.post(...), and so on.
 *
 * Why: during the design phase there is no server yet, so MODE is 'mock' and requests are
 * answered by js/mock/mock-server.js from sample data. In Plan 2 we change MODE to 'server'
 * and the same calls go to the real Cloudflare Worker. No page needs to change.
 *
 * It also remembers who is signed in (in sessionStorage for the mock; the real server uses a
 * secure cookie) and lets a reviewer switch role with "?as=officer" on any page in mock mode.
 *
 * Used by: every page script in js/pages/.
 * Implements: FR-24, FR-30 (sign in and roles, client side), NFR-05.
 */

/** 'mock' during the design phase; Plan 2 changes this to 'server'. */
const MODE = 'mock';

/** Where the signed-in user is remembered in mock mode. */
const USER_KEY = 'lts.user';

/** Lazily loaded mock server (only downloaded in mock mode). */
let mockModule = null;
/** Where the mock's data is kept between pages of the same browser tab. */
const MOCK_KEY = 'lts.mock.state';

/**
 * Load the mock server the first time it is needed (mock mode only), restoring the saved state
 * for this tab, or applying a demo scenario from "?scenario=".
 * @returns {Promise<object>} the mock-server module
 */
async function mock() {
  if (!mockModule) {
    mockModule = await import('./mock/mock-server.js');
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
    let saved = null;
    // "?reset" or "?scenario=..." starts again from the sample data instead of the saved state.
    try {
      if (q.has('reset')) sessionStorage.removeItem(MOCK_KEY);
      saved = q.has('reset') || q.has('scenario') ? null : sessionStorage.getItem(MOCK_KEY);
    } catch { /* storage blocked */ }
    if (saved) mockModule.importState(saved);
    // Design review helper: "?scenario=review" puts a version in front of the committee.
    if (q.get('scenario')) {
      mockModule.applyScenario(q.get('scenario'));
      saveMock();
      // Remove it from the address so a reload keeps the changes made since.
      q.delete('scenario');
      history.replaceState(null, '', `${location.pathname}${q.toString() ? `?${q}` : ''}${location.hash}`);
    }
  }
  return mockModule;
}

/** Keep the mock's data for the next page ("?reset" in any address starts again from the samples). */
function saveMock() {
  try { sessionStorage.setItem(MOCK_KEY, mockModule.exportState()); } catch { /* storage blocked: changes last for this page only */ }
}

/** Read the signed-in user, or null. Storage can be blocked (private windows), so guard it. */
function readUser() {
  try { return JSON.parse(sessionStorage.getItem(USER_KEY)) || null; } catch { return null; }
}

/** Remember (or forget, with null) the signed-in user. */
function writeUser(user) {
  try {
    if (user) sessionStorage.setItem(USER_KEY, JSON.stringify(user));
    else sessionStorage.removeItem(USER_KEY);
  } catch { /* storage blocked: the user simply is not remembered */ }
}

/**
 * Design review helper (mock mode only): "?as=officer" signs in as the demo user for that role,
 * so every screen can be opened directly without typing a password.
 */
async function applyRoleSwitch() {
  if (MODE !== 'mock' || typeof location === 'undefined') return;
  const role = new URLSearchParams(location.search).get('as');
  if (!role) return;
  const { users } = await import('./mock/sample-data.js');
  const u = users.find((x) => x.role === role && x.status === 'active');
  if (u) writeUser({ id: u.id, name: u.displayName, role: u.role, lecturerId: u.lecturerId, departmentId: u.departmentId });
}
const ready = applyRoleSwitch();

/** A short pause in mock mode so loading states can be seen and designed. */
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Send one request.
 * @param {'GET'|'POST'|'PUT'|'DELETE'} method
 * @param {string} path for example "/api/versions/v3/check"
 * @param {object} [body]
 * @returns {Promise<any>} JSON result; rejects with {status, message}
 */
async function request(method, path, body) {
  await ready;
  if (MODE === 'mock') {
    await pause(120);
    try {
      const result = await (await mock()).mockHandle(method, path, body ?? null, { user: readUser() });
      if (path === '/api/auth/login') writeUser(result.user);
      if (path === '/api/auth/logout') writeUser(null);
      if (method !== 'GET') saveMock();
      return result;
    } catch (err) {
      throw { status: err.status || 500, message: err.message || 'Something went wrong.' };
    }
  }

  // Real server (Plan 2): JSON over HTTPS with the session cookie.
  const res = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw { status: res.status, message: data.error || 'Something went wrong.' };
  if (path === '/api/auth/login') writeUser(data.user);
  if (path === '/api/auth/logout') writeUser(null);
  return data;
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body = {}) => request('POST', path, body),
  put: (path, body = {}) => request('PUT', path, body),
  del: (path) => request('DELETE', path),

  /** The signed-in user right now, or null. */
  async user() { await ready; return readUser(); },

  /** Sign out and go to the login page. */
  async logout() { await request('POST', '/api/auth/logout'); location.href = '/login.html'; },

  /**
   * Make sure someone with one of these roles is signed in; otherwise send them to login.
   * (The server checks roles on every call too; this only avoids showing an empty page.)
   * @param {...string} roles
   * @returns {Promise<object>} the user
   */
  async requireUser(...roles) {
    const u = await this.user();
    if (!u || (roles.length && !roles.includes(u.role))) {
      // Signed in with the wrong role: say so on the login page instead of looping back to it.
      const denied = u ? `&denied=${encodeURIComponent(u.role)}` : '';
      location.href = `/login.html?next=${encodeURIComponent(location.pathname + location.search)}${denied}`;
      return new Promise(() => {}); // stop the page script while the browser navigates away
    }
    return u;
  },
};
