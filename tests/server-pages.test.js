/**
 * Runs page modules against real Worker responses using a minimal DOM for render assertions.
 * Implements FR-23 and FR-25 empty timetable states.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { api } from '../public/js/api.js';
import { makeEnv, call, signIn, AS } from './helpers/worker.js';

class Element extends EventTarget {
  children = [];
  dataset = {};
  text = '';
  style = { setProperty() {} };

  setAttribute() {}
  removeAttribute() {}
  after() {}
  prepend(...nodes) { this.children.unshift(...nodes); }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  set textContent(text) { this.text = text; }
  get textContent() { return this.text + this.children.map((node) => node.textContent ?? node).join(''); }
}

test('server pages render before a timetable is published', async (t) => {
  const env = makeEnv();
  await env.DB.prepare("UPDATE timetable_versions SET status = 'superseded' WHERE status = 'published'").run();
  const main = new Element();
  Object.assign(globalThis, {
    Node: Element,
    window: { matchMedia: () => new EventTarget() },
    location: { search: '' },
    history: { replaceState() {} },
    document: Object.assign(new EventTarget(), {
      body: new Element(), getElementById: () => main,
      createElement: () => new Element(), createTextNode: (text) => text,
    }),
  });
  Object.defineProperty(globalThis, 'localStorage', { value: { getItem: () => null, setItem() {} } });

  const pages = [
    ['public-timetable', null, /No timetable has been published/],
    ['my-timetable', 'lecturer', /No timetable has been published/],
    ['admin-dashboard', 'officer', /No timetable has been published/],
  ];
  let cookie;
  t.mock.method(api, 'user', async () => (await call(env, 'GET', '/api/auth/me', undefined, cookie)).data.user);
  t.mock.method(globalThis, 'fetch', async (path) => {
    const { status, data } = await call(env, 'GET', path, undefined, cookie);
    return Response.json(data, { status });
  });
  for (const [page, role, expected] of pages) {
    await t.test(page, async () => {
      cookie = role ? await signIn(env, ...AS[role]) : undefined;
      main.replaceChildren();
      await import(`../public/js/pages/${page}.js`);
      assert.match(main.textContent, expected);
    });
  }

  await env.DB.exec(`DELETE FROM approvals;
    UPDATE timetable_versions SET based_on_id = NULL;
    DELETE FROM timetable_versions;`);
  globalThis.location.hash = '';
  for (const page of ['admin-versions', 'admin-timetable']) {
    await t.test(`${page} with no versions`, async () => {
      main.replaceChildren();
      await import(`../public/js/pages/${page}.js`);
      assert.match(main.textContent, /No timetable versions yet/);
    });
  }
});

test('an expired session redirects once while incorrect sign-in stays on the sign-in page', async (t) => {
  const env = makeEnv();
  const cookie = await signIn(env, ...AS.officer);
  const navigations = [];
  globalThis.location = {
    pathname: '/admin/dashboard.html', search: '?tab=rooms',
    set href(url) { navigations.push(url); },
  };
  t.mock.method(globalThis, 'fetch', async (path, init) => {
    const body = init.body ? JSON.parse(init.body) : undefined;
    const { status, data } = await call(env, init.method, path, body, cookie);
    return Response.json(data, { status });
  });

  const { api: staffPage } = await import('../public/js/api.js?staff-page');
  assert.equal((await staffPage.user()).role, 'officer');
  await env.DB.prepare("UPDATE sessions SET expires_at = '2000-01-01T00:00:00.000Z'").run();
  const responses = await Promise.allSettled([staffPage.get('/api/dashboard'), staffPage.get('/api/issues')]);
  assert.ok(responses.every((r) => r.status === 'rejected' && r.reason.status === 401));
  assert.deepEqual(navigations, ['/login.html?next=%2Fadmin%2Fdashboard.html%3Ftab%3Drooms']);

  globalThis.location.pathname = '/login.html';
  const { api: loginPage } = await import('../public/js/api.js?login-page');
  await assert.rejects(loginPage.post('/api/auth/login', { username: AS.officer[0], password: 'Incorrect' }), { status: 401 });
  assert.equal(navigations.length, 1);
});
