/**
 * register.js
 *
 * What it does: lets a lecturer create their own account.
 *   1. The lecturer enters their staff ID, official university email and a password.
 *   2. The page checks the simple rules straight away (email domain, password length, both
 *      passwords match) so mistakes are fixed before sending.
 *   3. The server checks the staff ID is on the faculty's list and not already registered.
 *   4. The account starts as "waiting for email": an activation link is emailed, and only
 *      after clicking it can the lecturer see personal timetable data (NFR-16).
 *
 * Used by: register.html
 * Implements: FR-24 (registration with staff ID, official email and own password), NFR-16.
 */
import { api } from '../api.js';
import { renderLayout } from '../layout.js';
import { h, icon, setContent } from '../ui.js';

renderLayout({ area: 'public', active: null });
const main = document.getElementById('main');
// The official email domain comes from Settings, so the page and the server always agree.
const DOMAIN = (await api.get('/api/public/meta')).settings.emailDomain;

/**
 * One labelled field with a place for its own error message.
 * @returns {{wrap:HTMLElement, input:HTMLInputElement, setError:(msg:string|null)=>void}}
 */
function field(id, label, attrs, hint) {
  const input = h('input', { id, name: id, class: 'input', ...attrs });
  const err = h('span', { class: 'field-error', id: `${id}-err`, hidden: true });
  const wrap = h('div', { class: 'field' }, h('label', { for: id }, label), input, hint ? h('span', { class: 'hint' }, hint) : null, err);
  return {
    wrap, input,
    setError(msg) {
      wrap.classList.toggle('has-error', !!msg);
      err.hidden = !msg;
      setContent(err, ...(msg ? [icon('warn'), msg] : []));
      if (msg) input.setAttribute('aria-describedby', `${id}-err`); else input.removeAttribute('aria-describedby');
    },
  };
}

const staffId = field('staffId', 'Staff ID', { autocomplete: 'username', required: true, placeholder: 'AUI/FCET/0119' }, 'Exactly as on your staff card.');
const email = field('email', 'Official university email', { type: 'email', autocomplete: 'email', required: true, placeholder: `firstname.lastname@${DOMAIN}` }, 'Timetable changes and lecture reminders go here.');
const pw = field('password', 'Create a password', { type: 'password', autocomplete: 'new-password', required: true }, 'At least 8 characters.');
const pw2 = field('password2', 'Type the password again', { type: 'password', autocomplete: 'new-password', required: true });
const formError = h('div', { class: 'note note-danger', role: 'alert', hidden: true });
const submit = h('button', { type: 'submit', class: 'btn btn-primary btn-lg auth-submit' }, 'Create account');

/** Check the rules the browser can check. Returns true when everything is fine. */
function validate() {
  const e = email.input.value.trim().toLowerCase();
  staffId.setError(staffId.input.value.trim() ? null : 'Enter your staff ID.');
  email.setError(!e ? 'Enter your university email.' : !e.endsWith(`@${DOMAIN}`) ? `Use your university email, ending @${DOMAIN}.` : null);
  pw.setError(pw.input.value.length >= 8 ? null : 'Use at least 8 characters.');
  pw2.setError(!pw2.input.value ? 'Type the password again.' : pw2.input.value !== pw.input.value ? 'The two passwords do not match.' : null);
  return !document.querySelector('.field.has-error');
}

const form = h('form', { class: 'auth-form', novalidate: true, onsubmit: async (e) => {
  e.preventDefault();
  formError.hidden = true;
  if (!validate()) { document.querySelector('.field.has-error input')?.focus(); return; }
  submit.disabled = true;
  try {
    await api.post('/api/auth/register', { staffId: staffId.input.value.trim(), email: email.input.value.trim(), password: pw.input.value });
    showSuccess(email.input.value.trim());
  } catch (err) {
    setContent(formError, icon('warn'), h('p', {}, err.message));
    formError.hidden = false;
    submit.disabled = false;
  }
} }, formError, staffId.wrap, email.wrap, h('div', { class: 'form-row' }, pw.wrap, pw2.wrap), submit,
h('p', { class: 'auth-alt' }, 'Already registered? ', h('a', { href: '/login.html' }, 'Sign in')));

setContent(main, h('div', { class: 'auth auth-narrow' },
  h('div', { class: 'auth-main' },
    h('h1', {}, 'Create your lecturer account'),
    h('p', { class: 'muted' }, 'You can register if the timetable officer has added your staff ID to the faculty list. Students do not need an account.'),
    form)));

/** Replace the form with the "check your email" message. */
function showSuccess(address) {
  setContent(main, h('div', { class: 'auth auth-narrow' },
    h('div', { class: 'auth-main auth-done' },
      h('span', { class: 'auth-done-icon', html: '<svg viewBox="0 0 16 16" width="28" height="28" aria-hidden="true"><path fill="currentColor" d="M1.5 3h13a.5.5 0 0 1 .5.5v9a.5.5 0 0 1-.5.5h-13a.5.5 0 0 1-.5-.5v-9a.5.5 0 0 1 .5-.5Zm.9 1.5L8 8.6l5.6-4.1H2.4Zm11.1 1.3L8 10.4 2.5 5.8v5.7h11V5.8Z"/></svg>' }),
      h('h1', {}, 'Check your university email'),
      h('p', {}, 'We sent an activation link to ', h('strong', {}, address), '. Click it to activate your account. The link expires in 24 hours.'),
      api.mode === 'mock'
        ? h('p', { class: 'muted text-sm' }, 'Design preview: the activation email appears in the staff Outbox. ', h('a', { href: `/verify.html?token=demo-${encodeURIComponent(staffId.input.value.trim().toUpperCase())}` }, 'Open the activation link'))
        : h('p', { class: 'muted text-sm' }, 'No email after a few minutes? Check your spam folder, or ask the timetable officer: every email the system sends is also recorded in the staff Outbox.'))));
}
