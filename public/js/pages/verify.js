/**
 * verify.js
 *
 * What it does: the page a lecturer lands on after clicking the activation link in their email.
 * It sends the link's token to the server, which activates the account if the token is valid
 * and not expired. Then the lecturer can sign in.
 *
 * Used by: verify.html (?token=...)
 * Implements: NFR-16 (verified registration before activation), FR-24.
 */
import { api } from '../api.js';
import { renderLayout } from '../layout.js';
import { h, icon, setContent } from '../ui.js';

renderLayout({ area: 'public', active: null });
const main = document.getElementById('main');
const token = new URLSearchParams(location.search).get('token') || '';

try {
  const r = await api.post('/api/auth/verify', { token });
  setContent(main, h('div', { class: 'auth auth-narrow' }, h('div', { class: 'auth-main auth-done' },
    h('span', { class: 'auth-done-icon is-ok', html: '<svg viewBox="0 0 16 16" width="28" height="28" aria-hidden="true"><path fill="currentColor" d="M6.4 11.2 3.2 8l-1 1 4.2 4.2L14 5.6l-1-1z"/></svg>' }),
    h('h1', {}, 'Your account is active'),
    h('p', {}, `Welcome, ${r.name}. You can now sign in with your staff ID and password to see your teaching timetable.`),
    h('a', { class: 'btn btn-primary btn-lg', href: '/login.html' }, 'Sign in'))));
} catch (err) {
  setContent(main, h('div', { class: 'auth auth-narrow' }, h('div', { class: 'auth-main auth-done' },
    h('span', { class: 'auth-done-icon is-danger', html: '<svg viewBox="0 0 16 16" width="28" height="28" aria-hidden="true"><path fill="currentColor" d="M8 1.5 15 14H1L8 1.5Zm-.75 4.5v4h1.5V6h-1.5Zm0 5.25v1.5h1.5v-1.5h-1.5Z"/></svg>' }),
    h('h1', {}, err.status === 410 ? 'This link has expired' : 'This link does not work'),
    h('p', {}, err.message),
    h('div', { class: 'row' },
      h('a', { class: 'btn btn-primary', href: '/register.html' }, 'Register again'),
      h('a', { class: 'btn btn-ghost', href: '/login.html' }, 'Sign in')),
    h('p', { class: 'muted text-sm' }, icon('info'), ' Still stuck? Ask the timetable officer to check your staff ID.'))));
}
