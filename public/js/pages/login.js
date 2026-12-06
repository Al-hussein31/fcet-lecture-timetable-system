/**
 * login.js
 *
 * What it does: the sign-in page for staff and lecturers.
 *   - Lecturers sign in with their staff ID; other staff with their username.
 *   - A wrong ID or password gives one message that never says which part was wrong, so the
 *     page cannot be used to find out which staff IDs exist.
 *   - After sign-in, each role goes to its own starting page (or back to the page they wanted).
 *   - A "Demo accounts" panel (switchable off in Settings) lets graders try every role.
 *
 * Students do not sign in; the page points them to the public timetable.
 *
 * Used by: login.html
 * Implements: FR-24 (lecturer sign-in with staff ID and password), FR-30 (roles), NFR-05 (incl. no open redirect).
 */
import { api } from '../api.js';
import { renderLayout } from '../layout.js';
import { h, icon, setContent } from '../ui.js';
import { safeNext } from '../shared/urls.js';

renderLayout({ area: 'public', active: null, hideSignIn: true });
const main = document.getElementById('main');

/** Where each role starts after signing in. */
const HOME = { lecturer: '/lecturer/my-timetable.html', committee: '/admin/review.html', officer: '/admin/dashboard.html', admin: '/admin/dashboard.html', hod: '/admin/dashboard.html' };

const next = new URLSearchParams(location.search).get('next');
const denied = new URLSearchParams(location.search).get('denied');   // role that could not open the page
const error = h('div', { class: 'note note-danger', role: 'alert', hidden: true });
const deniedNote = denied ? h('div', { class: 'note note-warn', role: 'status' }, icon('warn'), h('p', {}, `Your account (${denied}) cannot open that page. Sign in with an account that can.`)) : null;
const username = h('input', { id: 'username', name: 'username', class: 'input', autocomplete: 'username', required: true, autofocus: true });
const password = h('input', { id: 'password', name: 'password', type: 'password', class: 'input', autocomplete: 'current-password', required: true });
const showPw = h('button', { type: 'button', class: 'btn btn-ghost btn-sm pw-toggle', 'aria-pressed': 'false', onclick: () => {
  const show = password.type === 'password';
  password.type = show ? 'text' : 'password';
  showPw.textContent = show ? 'Hide' : 'Show';
  showPw.setAttribute('aria-pressed', String(show));
} }, 'Show');
const submit = h('button', { type: 'submit', class: 'btn btn-primary btn-lg auth-submit' }, 'Sign in');

const form = h('form', { class: 'auth-form', novalidate: true, onsubmit: signIn },
  deniedNote,
  error,
  h('div', { class: 'field' }, h('label', { for: 'username' }, 'Staff ID or username'), username, h('span', { class: 'hint' }, 'Lecturers use the staff ID on their staff card, for example AUI/FCET/0102.')),
  h('div', { class: 'field' }, h('label', { for: 'password' }, 'Password'), h('div', { class: 'pw-wrap' }, password, showPw)),
  submit,
  h('p', { class: 'auth-alt' }, 'New lecturer? ', h('a', { href: '/register.html' }, 'Create your account')));

const demoHost = h('section', { class: 'demo-accounts', 'aria-labelledby': 'demo-title' });

setContent(main, h('div', { class: 'auth' },
  h('aside', { class: 'auth-side' },
    h('img', { src: '/img/crest.png', alt: 'Al-Hikmah University crest', class: 'auth-crest', width: '160', height: '144' }),
    h('h1', { class: 'auth-title' }, 'Lecture Timetable'),
    h('p', { class: 'auth-lede' }, 'Faculty of Computing Engineering and Technology, Al-Hikmah University, Ilorin.'),
    h('ul', { class: 'auth-points' },
      h('li', {}, 'Timetable officers build and check the timetable.'),
      h('li', {}, 'The Timetable Committee approves it.'),
      h('li', {}, 'Lecturers see their own teaching week and get email reminders.')),
    h('a', { class: 'auth-student', href: '/index.html' }, icon('info'), 'Students do not need an account. View the timetable.')),
  h('div', { class: 'auth-main' },
    h('h2', {}, 'Sign in'),
    form,
    demoHost)));

/** Fill the demo accounts panel, if demo accounts are switched on. */
const demos = await api.get('/api/auth/demo-accounts');
if (demos.length) {
  demoHost.append(
    h('h3', { id: 'demo-title' }, 'Demo accounts'),
    h('p', { class: 'muted text-sm' }, 'For graders and the project demo. Each one opens a different part of the system.'),
    h('ul', { class: 'demo-list' }, demos.map((d) => h('li', {},
      h('span', { class: 'demo-who' }, h('strong', {}, d.label), h('span', { class: 'mono text-xs muted' }, d.username)),
      h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onclick: () => { username.value = d.username; password.value = d.password; submit.focus(); } }, 'Use')))));
}

/**
 * Send the sign-in request and go to the right page.
 * @param {SubmitEvent} e
 */
async function signIn(e) {
  e.preventDefault();
  error.hidden = true;
  if (!username.value.trim() || !password.value) {
    setContent(error, icon('warn'), h('p', {}, 'Enter your staff ID or username and your password.'));
    error.hidden = false;
    return;
  }
  submit.disabled = true;
  submit.textContent = 'Signing in';
  try {
    const { user } = await api.post('/api/auth/login', { username: username.value.trim(), password: password.value });
    location.href = safeNext(next) ?? HOME[user.role];   // only pages on this site (no open redirect)
  } catch (err) {
    setContent(error, icon('warn'), h('p', {}, err.message));
    error.hidden = false;
    submit.disabled = false;
    submit.textContent = 'Sign in';
    password.select();
  }
}
