/**
 * admin-issues.js
 *
 * What it does: the timetable officer's inbox of problem reports, from three sources:
 *   - lecturers (signed in, so their name is known)
 *   - students (from the public timetable, no sign-in, so marked "unverified")
 *   - recorded by staff on someone's behalf, for example a course rep who came in person
 * The officer filters by source and status, replies, and marks each report in review,
 * resolved or dismissed. "Record an issue" logs a complaint received in person (FR-29 "record").
 *
 * Used by: admin/issues.html (officer, admin)
 * Implements: FR-29 (report or record timetable issues for review), NFR-11.
 */
import { api } from '../api.js';
import { renderLayout, pageHeader } from '../layout.js';
import { h, icon, badge, modal, toast, formatDateTime, emptyState, setContent } from '../ui.js';
import { openRecordForm } from '../record-form.js';

const user = await api.requireUser('officer', 'admin');
renderLayout({ area: 'staff', active: 'issues', user });
const main = document.getElementById('main');
const programmes = await api.get('/api/programmes');

const SOURCE = { lecturer: 'Lecturer', student: 'Student (unverified)', staff_recorded: 'Recorded by staff' };
let issues = await api.get('/api/issues');
let filter = { source: 'all', status: 'active' };

const filters = h('div', { class: 'row iss-filters' });
const listHost = h('div');
setContent(main, 
  pageHeader('Issues', {
    sub: 'Problems reported by lecturers, students and course reps.',
    actions: [h('button', { type: 'button', class: 'btn btn-primary', onclick: recordIssue }, icon('plus'), 'Record an issue')],
  }),
  filters, listHost);

/** Source and status filter buttons, with counts. */
function drawFilters() {
  const seg = (label, key, options) => h('div', { class: 'segmented', role: 'group', 'aria-label': label },
    options.map(([v, text]) => h('button', { type: 'button', 'aria-pressed': String(filter[key] === v), onclick: () => { filter[key] = v; drawFilters(); drawList(); } }, text)));
  const n = (src) => issues.filter((i) => src === 'all' || i.source === src).length;
  setContent(filters, 
    seg('Source', 'source', [['all', `All (${n('all')})`], ['lecturer', `Lecturers (${n('lecturer')})`], ['student', `Students (${n('student')})`], ['staff_recorded', `Recorded (${n('staff_recorded')})`]]),
    seg('Status', 'status', [['active', 'Needs action'], ['done', 'Closed'], ['every', 'Everything']]));
}

/** The filtered list of reports. */
function drawList() {
  const list = issues.filter((i) => (filter.source === 'all' || i.source === filter.source)
    && (filter.status === 'every' || (filter.status === 'active' ? ['open', 'in_review'].includes(i.status) : ['resolved', 'dismissed'].includes(i.status))));
  if (!list.length) { emptyState(listHost, filter.status === 'active' ? 'Nothing needs action. New reports will appear here.' : 'No reports match these filters.'); return; }
  setContent(listHost, h('ul', { class: 'list-plain iss-list' }, list.map((i) => h('li', { class: 'card iss-item' },
    h('div', { class: 'iss-head' },
      badge(i.status),
      h('span', { class: `tag${i.source === 'student' ? ' tag-warn' : ''}` }, SOURCE[i.source]),
      i.courseCode ? h('span', { class: 'mono text-sm' }, i.courseCode) : null,
      h('span', { class: 'muted text-sm iss-when' }, formatDateTime(i.createdAt))),
    h('p', { class: 'iss-msg' }, i.message),
    h('p', { class: 'muted text-sm' }, [i.reporterName || 'No name given', i.programme ? `${i.programme}${i.level ? ` ${i.level}L` : ''}` : null].filter(Boolean).join(', ')),
    i.response ? h('div', { class: 'note note-ok' }, icon('check'), h('p', {}, h('strong', {}, 'Reply: '), i.response)) : null,
    h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onclick: () => respond(i) }, i.response ? 'Update reply' : 'Reply and update status'))))));
}

/** Reply to a report and change its status. */
function respond(i) {
  const status = h('select', { id: 'is-status', class: 'select' }, [['open', 'Open'], ['in_review', 'In review'], ['resolved', 'Resolved'], ['dismissed', 'Dismissed']].map(([v, t]) => h('option', { value: v, selected: i.status === v }, t)));
  const reply = h('textarea', { id: 'is-reply', class: 'textarea', placeholder: 'What you did or will do. Lecturers see this reply on their Issues page.' }, i.response ?? '');
  modal({
    title: 'Reply to report',
    body: h('div', {}, h('blockquote', { class: 'ver-comment' }, i.message),
      h('div', { class: 'field' }, h('label', { for: 'is-status' }, 'Status'), status),
      h('div', { class: 'field' }, h('label', { for: 'is-reply' }, 'Reply'), reply),
      i.source === 'student' ? h('p', { class: 'hint' }, 'Students do not sign in, so they will not see the reply. Tell their course rep if needed.') : null),
    actions: [{ label: 'Cancel', kind: 'ghost' }, { label: 'Save', kind: 'primary', onClick: async () => {
      await api.put(`/api/issues/${i.id}`, { status: status.value, response: reply.value.trim() || null });
      toast('Report updated');
      issues = await api.get('/api/issues'); drawFilters(); drawList();
    } }],
  });
}

/** Record a complaint received in person, for example from a course rep. */
function recordIssue() {
  openRecordForm({
    title: 'Record an issue',
    saveLabel: 'Record issue',
    fields: [
      { key: 'reporterName', label: 'Reported by', required: true, hint: 'For example: SEN 200L course rep, in person' },
      { key: 'programme', label: 'Programme', type: 'select', options: [['', 'Not specific'], ...programmes.map((p) => [p.code, p.name])], half: true },
      { key: 'level', label: 'Level', type: 'select', options: [['', 'Not specific'], ...[100, 200, 300, 400].map((l) => [l, `${l} level`])], half: true },
      { key: 'courseCode', label: 'Course code', hint: 'If the problem is about one course' },
      { key: 'message', label: 'What is wrong?', type: 'textarea', required: true },
    ],
    onSave: async (d) => { await api.post('/api/issues', d); issues = await api.get('/api/issues'); filter = { source: 'all', status: 'active' }; drawFilters(); drawList(); },
  });
}

drawFilters();
drawList();
