/**
 * admin-review.js
 *
 * What it does: the Timetable Committee's review screen. A committee member sees the submitted
 * version read-only, with a summary of what the system checked (clashes, warnings, courses not
 * fully scheduled), browses it by programme and level, and then approves it or rejects it.
 * Rejecting requires comments so the officer knows what to change (FR-20).
 *
 * If nothing is waiting, it says so and shows the latest decisions.
 *
 * Used by: admin/review.html (committee)
 * Implements: FR-20 (approve or reject with comments), FR-21 (only approved can be published), NFR-11.
 */
import { api } from '../api.js';
import { renderLayout, pageHeader } from '../layout.js';
import { h, icon, badge, modal, toast, formatDateTime, plural, emptyState, setContent } from '../ui.js';
import { renderWeekGrid } from '../week-grid.js';
import { DAY_NAMES, formatRange } from '../shared/time.js';

const user = await api.requireUser('committee');
renderLayout({ area: 'staff', active: 'review', user });
const main = document.getElementById('main');

const [versions, meta] = await Promise.all([api.get('/api/versions'), api.get('/api/public/meta')]);
const wanted = new URLSearchParams(location.search).get('v');
const v = versions.find((x) => x.id === wanted && x.status === 'submitted') || versions.find((x) => x.status === 'submitted');

if (!v) {
  const decided = versions.flatMap((x) => x.decisions.map((d) => ({ ...d, no: x.no }))).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5);
  setContent(main, pageHeader('Committee review', { sub: 'Timetables submitted by the timetable officer appear here for approval.' }));
  const box = h('div');
  emptyState(box, 'Nothing is waiting for review. You will see the next submitted version here.');
  main.append(box, h('section', { class: 'card', style: 'margin-top: 24px' }, h('h2', {}, 'Recent decisions'),
    h('ol', { class: 'timeline' }, decided.map((d) => h('li', { class: d.decision === 'rejected' ? 'is-danger' : 'is-ok' },
      h('div', {}, h('div', { class: 't-what' }, `Version ${d.no} ${d.decision} by ${d.byName}`), h('div', { class: 't-when' }, formatDateTime(d.at)), d.comments ? h('div', { class: 't-detail' }, d.comments) : null))))));
} else {
  const [{ sessions }, check] = await Promise.all([api.get(`/api/versions/${v.id}`), api.get(`/api/versions/${v.id}/check`)]);
  let view = { programme: 'CMP', level: 100 };
  const gridHost = h('div');
  const picker = h('div', { class: 'row rv-picker' });

  /** Programme and level buttons for browsing the submitted timetable. */
  function drawPicker() {
    setContent(picker, 
      h('div', { class: 'segmented', role: 'group', 'aria-label': 'Programme' }, meta.programmes.map((p) => h('button', { type: 'button', 'aria-pressed': String(view.programme === p.code), onclick: () => { view.programme = p.code; drawPicker(); drawGrid(); } }, p.code))),
      h('div', { class: 'segmented', role: 'group', 'aria-label': 'Level' }, meta.levels.map((lv) => h('button', { type: 'button', 'aria-pressed': String(view.level === lv), onclick: () => { view.level = lv; drawPicker(); drawGrid(); } }, `${lv}L`))));
  }

  /** Draw the selected group's week. */
  function drawGrid() {
    renderWeekGrid(gridHost, sessions.filter((s) => s.groups.some((g) => g.programme === view.programme && g.level === view.level)), {
      days: meta.settings.teachingDays, dayStart: meta.settings.dayStart, dayEnd: meta.settings.dayEnd, step: meta.settings.step, blocked: meta.settings.blocked,
      warnIds: new Set(check.warnings.flatMap((w) => w.entryIds)),
      onSessionClick: showSession,
    });
  }

  /** Read-only details of one session (so truncated titles can be read on touch screens too). */
  function showSession(s) {
    const notes = check.warnings.filter((w) => w.entryIds.includes(s.id));
    modal({
      title: `${s.course.code} ${s.course.title}`,
      body: h('div', { class: 'stack' },
        notes.map((w) => h('div', { class: 'note note-warn' }, icon('warn'), h('p', {}, w.message))),
        h('dl', { class: 'dl-grid' },
          h('dt', {}, 'When'), h('dd', {}, `${DAY_NAMES[s.day]}, ${formatRange(s.start, s.end)}`),
          h('dt', {}, 'Room'), h('dd', {}, `${s.room.name} (seats ${s.room.capacity})`),
          h('dt', {}, 'Lecturer'), h('dd', {}, s.lecturer.name),
          h('dt', {}, 'Groups'), h('dd', {}, s.groups.map((g) => g.label).join(', ')))),
      actions: [{ label: 'Close', kind: 'secondary' }],
    });
  }

  /** Approve or reject, after confirming. */
  function decide(decision) {
    const comments = h('textarea', { id: 'rv-comments', class: 'textarea', placeholder: decision === 'reject' ? 'What must change before you can approve it?' : 'Optional' });
    const error = h('p', { class: 'field-error', hidden: true });
    modal({
      title: decision === 'approve' ? `Approve version ${v.no}` : `Reject version ${v.no}`,
      body: h('div', {},
        h('p', {}, decision === 'approve' ? 'After approval the timetable officer can publish it to students and lecturers.' : 'The officer will see your comments and can submit a corrected version.'),
        h('div', { class: 'field' }, h('label', { for: 'rv-comments' }, decision === 'reject' ? 'Comments for the officer (required)' : 'Comments'), comments), error),
      actions: [
        { label: 'Cancel', kind: 'ghost' },
        { label: decision === 'approve' ? 'Approve version' : 'Reject version', kind: decision === 'approve' ? 'primary' : 'danger', onClick: async () => {
          try {
            await api.post(`/api/versions/${v.id}/${decision}`, { comments: comments.value });
          } catch (err) { error.hidden = false; setContent(error, icon('warn'), err.message); return false; }
          toast(decision === 'approve' ? `Version ${v.no} approved` : `Version ${v.no} rejected. The officer has your comments.`);
          setTimeout(() => location.reload(), 900);
          return true;
        } },
      ],
    });
  }

  setContent(main, 
    pageHeader(`Review version ${v.no}`, {
      sub: h('span', { class: 'row' }, badge(v.status), `Submitted by ${v.createdByName} on ${formatDateTime(v.submittedAt)}.`),
      actions: [
        h('button', { type: 'button', class: 'btn btn-danger', onclick: () => decide('reject') }, 'Reject'),
        h('button', { type: 'button', class: 'btn btn-primary', onclick: () => decide('approve') }, 'Approve'),
      ],
    }),
    h('div', { class: 'stats rv-stats' },
      h('div', { class: `stat ${check.hard.length ? 'is-danger' : 'is-ok'}` }, h('span', { class: 'stat-label' }, 'Clashes'), h('span', { class: 'stat-value' }, check.hard.length), h('span', { class: 'stat-foot' }, 'Checked by the system')),
      h('div', { class: `stat ${check.warnings.length ? 'is-warn' : 'is-ok'}` }, h('span', { class: 'stat-label' }, 'Warnings'), h('span', { class: 'stat-value' }, check.warnings.length), h('span', { class: 'stat-foot' }, 'Room size, room type, blocked times')),
      h('div', { class: `stat ${check.coverage.length ? 'is-warn' : 'is-ok'}` }, h('span', { class: 'stat-label' }, 'Unscheduled courses'), h('span', { class: 'stat-value' }, check.coverage.length), h('span', { class: 'stat-foot' }, check.coverage.map((c) => c.course.code).join(', ') || 'Every course covered'))),
    check.warnings.length ? h('details', { class: 'card rv-warnings' }, h('summary', {}, `Show the ${plural(check.warnings.length, 'warning')}`), h('ul', {}, check.warnings.map((w) => h('li', {}, w.message)))) : null,
    h('section', { class: 'rv-browse' }, h('h2', {}, 'Browse the timetable'), picker, gridHost));
  drawPicker();
  drawGrid();
}
