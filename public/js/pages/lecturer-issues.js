/**
 * lecturer-issues.js
 *
 * What it does: lets a lecturer report a timetable problem (optionally about one of their own
 * sessions), see their earlier reports with the officer's reply, and see the emails the system
 * has sent them (timetable published or changed, lecture reminders).
 *
 * Used by: lecturer/issues.html
 * Implements: FR-29 (report timetable issues), FR-26 to FR-28 (visible record of emails sent).
 */
import { api } from '../api.js';
import { renderLayout, pageHeader } from '../layout.js';
import { h, icon, badge, toast, formatDateTime, emptyState } from '../ui.js';
import { DAY_SHORT, formatRange } from '../shared/time.js';

const user = await api.requireUser('lecturer');
renderLayout({ area: 'lecturer', active: 'issues', user });
const main = document.getElementById('main');
const { sessions } = await api.get('/api/me/timetable');

const reportsHost = h('div');
const emailsHost = h('div');
const error = h('p', { class: 'field-error', hidden: true });
const session = h('select', { id: 'li-session', name: 'entryId', class: 'select' },
  h('option', { value: '' }, 'Not about one lecture'),
  [...sessions].sort((a, b) => a.day - b.day || a.start - b.start).map((s) => h('option', { value: s.id }, `${s.course.code}, ${DAY_SHORT[s.day]} ${formatRange(s.start, s.end)}, ${s.room.name}`)));
const message = h('textarea', { id: 'li-msg', name: 'message', class: 'textarea', required: true, placeholder: 'For example: CMP 301 needs a room with a projector, or I cannot teach on Friday afternoons this term.' });

const form = h('form', { class: 'card', novalidate: true, onsubmit: async (e) => {
  e.preventDefault();
  error.hidden = true;
  if (!message.value.trim()) { error.hidden = false; error.replaceChildren(icon('warn'), 'Describe the problem before sending.'); message.focus(); return; }
  try {
    await api.post('/api/me/issues', { entryId: session.value || null, message: message.value.trim() });
    toast('Report sent to the timetable officer');
    form.reset();
    await drawReports();
  } catch (err) { error.hidden = false; error.replaceChildren(icon('warn'), err.message); }
} },
h('h2', {}, 'Report a problem'),
h('div', { class: 'field' }, h('label', { for: 'li-session' }, 'Which lecture?'), session),
h('div', { class: 'field' }, h('label', { for: 'li-msg' }, 'What is wrong?'), message),
error,
h('div', { class: 'form-actions' }, h('button', { type: 'submit', class: 'btn btn-primary' }, 'Send report')));

main.replaceChildren(
  pageHeader('Report an issue', { sub: 'Tell the timetable officer about a clash, a wrong room or a missing course. You will see the reply here.' }),
  h('div', { class: 'cols-2' },
    form,
    h('section', { class: 'card', 'aria-labelledby': 'mine-title' }, h('h2', { id: 'mine-title' }, 'Your reports'), reportsHost)),
  h('section', { class: 'card', style: 'margin-top: 24px', 'aria-labelledby': 'mail-title' },
    h('h2', { id: 'mail-title' }, 'Emails sent to you'), emailsHost));

/** List this lecturer's reports with status and reply. */
async function drawReports() {
  const list = await api.get('/api/me/issues');
  if (!list.length) { emptyState(reportsHost, 'You have not reported anything yet.'); return; }
  reportsHost.replaceChildren(h('ul', { class: 'list-plain report-list' }, list.map((i) => h('li', {},
    h('div', { class: 'row' }, badge(i.status), i.courseCode ? h('span', { class: 'mono text-sm' }, i.courseCode) : null, h('span', { class: 'muted text-xs' }, formatDateTime(i.createdAt))),
    h('p', {}, i.message),
    i.response ? h('div', { class: 'note note-ok' }, icon('check'), h('p', {}, h('strong', {}, 'Reply: '), i.response)) : null))));
}

/** List the emails the system has sent this lecturer. */
async function drawEmails() {
  const list = await api.get('/api/me/notifications');
  if (!list.length) { emptyState(emailsHost, 'No emails yet. You will get one when a timetable is published.'); return; }
  emailsHost.replaceChildren(h('ul', { class: 'list-plain mail-list' }, list.map((n) => h('li', {},
    h('span', { class: 'mail-icon', html: icon('mail').innerHTML }),
    h('div', { class: 'mail-text' }, h('strong', {}, n.subject), h('span', { class: 'muted text-sm truncate' }, n.body)),
    h('div', { class: 'mail-meta' }, badge(n.status), h('span', { class: 'muted text-xs' }, formatDateTime(n.sentAt || n.scheduledFor)))))));
}

await Promise.all([drawReports(), drawEmails()]);
