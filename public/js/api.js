/**
 * api.js
 *
 * What it does: the ONE door through which every page talks to the server.
 * Pages never call fetch() directly; they call api.get('/api/...'), api.post(...), and so on.
 *
 * Two modes:
 *   'server' (normal): requests go to the Cloudflare Worker (src/index.js) as JSON, and the
 *            signed-in person is known from a secure HttpOnly cookie the page cannot read.
 *   'mock'   (design reviews, Figma captures, the static preview): requests are answered in the
 *            browser by js/mock/mock-server.js from the sample data. Turned on for the tab by
 *            adding ?mock (or the review helpers ?as=, ?scenario=, ?reset) to any address;
 *            ?server turns it off again. No page needs to know which mode is in use.
 *
 * In mock mode a reviewer can switch role with "?as=officer". That only changes the pretend
 * data in this browser tab; the real server always checks the cookie and the role itself.
 *
 * Used by: every page script in js/pages/.
 * Implements: FR-24, FR-30 (sign in and roles, client side), NFR-05.
 */

/** Where the chosen mode is remembered for this browser tab. */
const MODE_KEY = 'lts.mode';

/**
 * Decide the mode once per page load, from the address or what this tab chose before.
 * @returns {'mock'|'server'}
 */
function pickMode() {
  if (typeof location === 'undefined') return 'server';
  const q = new URLSearchParams(location.search);
  try {
    if (q.has('server')) sessionStorage.removeItem(MODE_KEY);
    else if (['mock', 'as', 'scenario', 'reset'].some((k) => q.has(k))) sessionStorage.setItem(MODE_KEY, 'mock');
    return sessionStorage.getItem(MODE_KEY) === 'mock' ? 'mock' : 'server';
  } catch {
    return q.has('mock') ? 'mock' : 'server';   // storage blocked: only this page is in mock mode
  }
}
const MODE = pickMode();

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

/** Server mode: the answer to "who is signed in", asked once per page. */
let currentUser = null;
let goingToLogin = false;

/** Return to this page after sign-in. Concurrent API responses share one navigation. */
function goToLogin(user) {
  if (goingToLogin || typeof location === 'undefined' || /^\/login(?:\.html)?\/?$/.test(location.pathname)) return;
  goingToLogin = true;
  const denied = user ? `&denied=${encodeURIComponent(user.role)}` : '';
  location.href = `/login.html?next=${encodeURIComponent(location.pathname + location.search)}${denied}`;
}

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

  // Real server: JSON over HTTPS with the session cookie. Every write is sent as JSON, which the
  // server insists on (a form on another website cannot do that, so forged requests fail).
  let res;
  try {
    res = await fetch(path, {
      method,
      headers: method === 'GET' ? {} : { 'Content-Type': 'application/json' },
      body: body && method !== 'GET' ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
    });
  } catch {
    throw { status: 0, message: 'Could not reach the server. Check your internet connection and try again.' };
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/api/auth/')) {
      currentUser = null;
      goToLogin();
    }
    throw { status: res.status, message: data.error || 'Something went wrong.' };
  }
  if (path === '/api/auth/login' || path === '/api/auth/logout') currentUser = null;   // ask again next time
  return data;
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body = {}) => request('POST', path, body),
  put: (path, body = {}) => request('PUT', path, body),
  del: (path) => request('DELETE', path),

  /** 'server' or 'mock' (pages use it only to word design-preview hints). */
  mode: MODE,

  /**
   * The signed-in user right now, or null. In server mode the server is asked once per page
   * (the cookie is HttpOnly, so the page cannot read it itself).
   */
  async user() {
    await ready;
    if (MODE === 'mock') return readUser();
    currentUser ||= request('GET', '/api/auth/me').then((r) => r.user).catch(() => null);
    return currentUser;
  },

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
      goToLogin(u);
      return new Promise(() => {}); // stop the page script while the browser navigates away
    }
    return u;
  },
};
