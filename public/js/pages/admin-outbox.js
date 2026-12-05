/**
 * admin-outbox.js
 *
 * What it does: every email the system has sent or is about to send:
 *   - "Timetable published" and "Timetable updated" emails to affected lecturers (FR-27, FR-28)
 *   - lecture reminders 30 and 10 minutes before each lecture (FR-26)
 *   - account activation links (NFR-16)
 * Each row shows the recipient, when it was due, and whether it was sent, queued or failed.
 * A banner explains the email mode, so nobody wonders why a real lecturer got no email:
 *   redirect = really sent, but all to one demo inbox; outbox = recorded only, nothing sent.
 *
 * Used by: admin/outbox.html (officer, admin)
 * Implements: FR-26, FR-27, FR-28, NFR-15 (delivery status visible, failures retried).
 */
import { api } from '../api.js';
import { renderLayout, pageHeader } from '../layout.js';
import { h, icon, badge, modal, formatDateTime, setContent } from '../ui.js';
import { createTable } from '../table.js';

const user = await api.requireUser('officer', 'admin');
renderLayout({ area: 'staff', active: 'outbox', user });
const main = document.getElementById('main');
const { mode, items, keyMissing } = await api.get('/api/notifications');

const KIND = { reminder_30: 'Reminder, 30 min', reminder_10: 'Reminder, 10 min', published: 'Timetable published', changed: 'Timetable updated', verify: 'Account activation' };
const MODE_NOTE = {
  redirect: ['note-info', 'Redirect mode: emails are really sent, but every one goes to the demo inbox, with the intended lecturer named in the subject. Real lecturers receive nothing.'],
  outbox: ['note-warn', 'Outbox mode: emails are recorded here but nothing is sent. Add the email service key to send them.'],
  live: ['note-ok', 'Live mode: emails go to each lecturer\'s official address.'],
};

const host = h('div');
const failed = items.filter((n) => n.status === 'failed').length;
setContent(main, 
  pageHeader('Outbox', { sub: 'Every email the system sends: reminders, timetable changes and account activation.' }),
  h('div', { class: `note ${MODE_NOTE[mode][0]}`, style: 'margin-bottom: 16px' }, icon('mail'),
    h('p', {}, MODE_NOTE[mode][1], keyMissing ? ' No email service key is set on the server yet, so the system cannot send email whatever the setting says.' : '')),
  failed ? h('div', { class: 'note note-danger', style: 'margin-bottom: 16px' }, icon('warn'), h('p', {}, `${failed} email${failed > 1 ? 's' : ''} failed. The system retries each one up to 3 times.`)) : null,
  host);

/** Show one email as the lecturer would receive it. */
function preview(n) {
  modal({
    title: n.subject,
    body: h('div', { class: 'stack' },
      h('dl', { class: 'dl-grid' }, h('dt', {}, 'To'), h('dd', {}, n.recipient), h('dt', {}, 'Type'), h('dd', {}, KIND[n.kind]), h('dt', {}, 'Due'), h('dd', {}, formatDateTime(n.scheduledFor)), h('dt', {}, 'Status'), h('dd', {}, badge(n.status))),
      h('div', { class: 'mail-preview' }, h('p', {}, n.body), h('p', { class: 'muted text-sm' }, 'FCET Lecture Timetable, Al-Hikmah University')),
      n.error ? h('div', { class: 'note note-danger' }, icon('warn'), h('p', {}, n.error)) : null),
    actions: [{ label: 'Close', kind: 'secondary' }],
  });
}

createTable(host, {
  columns: [
    { key: 'scheduledFor', label: 'Due', render: (r) => h('span', { class: 'mono text-sm' }, formatDateTime(r.scheduledFor)) },
    { key: 'kind', label: 'Type', render: (r) => KIND[r.kind] },
    { key: 'subject', label: 'Subject', render: (r) => h('button', { type: 'button', class: 'link-button', onclick: () => preview(r) }, r.subject) },
    { key: 'recipient', label: 'To', render: (r) => h('span', { class: 'text-sm' }, r.recipient) },
    { key: 'status', label: 'Status', render: (r) => badge(r.status) },
  ],
  rows: items, searchKeys: ['subject', 'recipient', 'kind'], searchLabel: 'Search emails', empty: 'No emails yet. They appear when a timetable is published.',
});
