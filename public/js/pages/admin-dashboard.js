/**
 * admin-dashboard.js
 *
 * What it does: the timetable officer's first screen. In one glance:
 *   - which version is being worked on and its status, and which one students currently see
 *   - how many clashes and warnings it has, and how complete it is (coverage)
 *   - which courses are still unscheduled, how busy each room is
 *   - what happened recently, and how many reports are waiting
 * Every number links to the screen where it can be fixed.
 *
 * Used by: admin/dashboard.html (officer, admin, HOD)
 * Implements: FR-11, FR-15 to FR-18 (summary of checks), FR-29 (open issues), NFR-11 (recent activity).
 */
import { api } from '../api.js';
import { renderLayout, pageHeader } from '../layout.js';
import { h, icon, badge, formatDateTime, plural, setContent } from '../ui.js';

const user = await api.requireUser('officer', 'admin', 'hod');
renderLayout({ area: 'staff', active: 'dashboard', user });
const main = document.getElementById('main');
const d = await api.get('/api/dashboard');
const editorLink = d.current ? `/admin/timetable.html?version=${d.current.id}` : '/admin/versions.html';
const publication = d.published ? `Students currently see version ${d.published.no}, published ${formatDateTime(d.published.publishedAt)}.`
  : 'No timetable has been published yet.';

/** One stat tile that links to where the problem is fixed. */
const stat = (label, value, foot, kind, href) => h('a', { class: `stat stat-link${kind ? ` is-${kind}` : ''}`, href },
  h('span', { class: 'stat-label' }, label), h('span', { class: 'stat-value' }, value), h('span', { class: 'stat-foot' }, foot));

const sortedRooms = [...d.roomUsage].sort((a, b) => b.percent - a.percent);

setContent(main, 
  pageHeader('Dashboard', {
    sub: [d.term ? `${d.term.name}.` : null, publication].filter(Boolean).join(' '),
    actions: d.current ? [h('a', { class: 'btn btn-primary', href: editorLink }, `Open version ${d.current.no}`)] : [],
  }),

  d.current ? h('section', { class: 'dash-current card' },
    h('div', { class: 'dash-current-main' },
      h('div', { class: 'row' }, h('h2', {}, `Version ${d.current.no}`), badge(d.current.status)),
      h('p', { class: 'muted' }, d.current.note, ` Started by ${d.current.createdByName} on ${formatDateTime(d.current.createdAt)}.`)),
    d.counts.hard
      ? h('div', { class: 'note note-danger' }, icon('warn'), h('p', {}, h('strong', {}, `${plural(d.counts.hard, 'clash', 'clashes')} to fix. `), 'A version with clashes cannot be sent to the committee.'))
      : h('div', { class: 'note note-ok' }, icon('check'), h('p', {}, 'No clashes. This version can be submitted for approval.')))
    : h('p', { class: 'empty' }, 'There are no timetable versions for the current term.'),

  h('div', { class: 'stats dash-stats' },
    stat('Clashes', d.counts.hard, 'Room, lecturer or student group double-booked', d.counts.hard ? 'danger' : 'ok', `${editorLink}#clashes`),
    stat('Warnings', d.counts.warnings, 'Room size, room type, blocked times', d.counts.warnings ? 'warn' : 'ok', `${editorLink}#warnings`),
    stat('Coverage', `${d.coveragePercent}%`, `${plural(d.counts.unscheduled, 'course')} not fully scheduled`, d.counts.unscheduled ? 'warn' : 'ok', `${editorLink}#unscheduled`),
    stat('Open reports', d.openIssues, 'From lecturers, students and course reps', d.openIssues ? 'warn' : null, '/admin/issues.html')),

  h('div', { class: 'cols-3 dash-cols' },
    h('section', { class: 'card', 'aria-labelledby': 'cov-title' },
      h('div', { class: 'card-head' }, h('h2', { id: 'cov-title' }, 'Not yet scheduled'), d.current ? h('a', { href: `${editorLink}#unscheduled`, class: 'text-sm' }, 'Open in editor') : null),
      d.coverage.length
        ? h('ul', { class: 'list-plain dash-list' }, d.coverage.map((c) => h('li', {},
          h('span', { class: 'mono' }, c.course.code), h('span', { class: 'truncate' }, c.course.title),
          h('span', { class: 'muted text-sm' }, `${c.scheduledMinutes / 60} of ${c.requiredMinutes / 60} h`))))
        : h('p', { class: 'muted' }, 'Every course is fully scheduled.')),
    h('section', { class: 'card', 'aria-labelledby': 'rooms-title' },
      h('div', { class: 'card-head' }, h('h2', { id: 'rooms-title' }, 'Room use'), h('span', { class: 'muted text-sm' }, 'Share of teaching hours')),
      h('ul', { class: 'list-plain room-use' }, sortedRooms.map((r) => h('li', {},
        h('span', { class: 'truncate' }, r.room.name), h('div', { class: 'bar', role: 'img', 'aria-label': `${r.percent}% used` }, h('span', { style: `width: ${Math.min(100, r.percent)}%` })), h('span', { class: 'num text-sm' }, `${r.percent}%`))))),
    h('section', { class: 'card', 'aria-labelledby': 'act-title' },
      h('div', { class: 'card-head' }, h('h2', { id: 'act-title' }, 'Recent activity'), user.role !== 'hod' ? h('a', { href: '/admin/audit.html', class: 'text-sm' }, 'Full log') : null),
      h('ol', { class: 'timeline' }, d.recent.map((a) => h('li', { class: /reject/.test(a.action) ? 'is-danger' : /publish|approve/.test(a.action) ? 'is-ok' : null },
        h('div', {}, h('div', { class: 't-what' }, `${a.target}: ${a.details}`), h('div', { class: 't-when' }, `${a.userName}, ${formatDateTime(a.at)}`))))))));
