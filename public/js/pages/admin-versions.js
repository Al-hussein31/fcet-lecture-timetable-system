/**
 * admin-versions.js
 *
 * What it does: lists every timetable version and moves it through the approval workflow:
 *
 *   draft --submit--> submitted --approve--> approved --publish--> published
 *                         |                                          |
 *                         +--reject (with comments)--> rejected      +--> superseded (when a newer one is published)
 *   published / rejected --create revision--> new draft
 *
 * For the selected version it shows its history (created, submitted, decisions with comments,
 * published) and lets the officer compare it with any other version: lectures added, removed
 * or moved. Buttons only appear when the action is allowed, and each disabled button says why.
 *
 * Used by: admin/versions.html (officer, admin, committee, HOD; actions depend on role)
 * Implements: FR-19, FR-20, FR-21, FR-22, FR-27, FR-28 (publish notifies affected lecturers), NFR-11.
 */
import { api } from '../api.js';
import { renderLayout, pageHeader } from '../layout.js';
import { h, icon, badge, toast, confirmBox, formatDateTime, plural, setContent, statusLabel } from '../ui.js';
import { DAY_SHORT, formatRange } from '../shared/time.js';

const user = await api.requireUser('officer', 'admin', 'committee', 'hod');
renderLayout({ area: 'staff', active: 'versions', user });
const main = document.getElementById('main');
const isOfficer = user.role === 'officer' || user.role === 'admin';

let versions = await api.get('/api/versions');
// The version in the address if it exists, otherwise the newest one.
const wantedV = new URLSearchParams(location.search).get('v');
let selectedId = versions.some((v) => v.id === wantedV) ? wantedV : versions[0]?.id;
/** A version's number from its id, using the list (ids are never parsed). */
const noOf = (id) => versions.find((v) => v.id === id)?.no ?? '?';

const listHost = h('div', { class: 'ver-list' });
const detailHost = h('div', { class: 'ver-detail' });
setContent(main, 
  pageHeader('Versions', { sub: 'Every timetable version for this term, newest first. Only an approved version can be published.' }),
  h('div', { class: 'ver-layout' }, listHost, detailHost));

/** The list of versions on the left. */
function drawList() {
  setContent(listHost, h('ul', { class: 'list-plain' }, versions.map((v) => h('li', {},
    h('button', { type: 'button', class: `ver-item${v.id === selectedId ? ' is-selected' : ''}`, 'aria-current': v.id === selectedId ? 'true' : null, onclick: () => { selectedId = v.id; history.replaceState(null, '', `?v=${v.id}`); draw(); } },
      h('span', { class: 'ver-no' }, `Version ${v.no}`), badge(v.status),
      h('span', { class: 'ver-meta muted text-sm' }, `${v.entryCount} sessions. ${formatDateTime(v.createdAt).split(',')[0]}`))))));
}

/** Build the history timeline of one version. */
function history(v) {
  const items = [h('li', {}, h('div', {}, h('div', { class: 't-what' }, `Created by ${v.createdByName}`), h('div', { class: 't-when' }, formatDateTime(v.createdAt)), v.basedOnId ? h('div', { class: 't-detail' }, `Copied from version ${noOf(v.basedOnId)}. ${v.note}`) : h('div', { class: 't-detail' }, v.note)))];
  if (v.submittedAt) items.push(h('li', {}, h('div', {}, h('div', { class: 't-what' }, 'Submitted to the Timetable Committee'), h('div', { class: 't-when' }, formatDateTime(v.submittedAt)))));
  for (const d of v.decisions) {
    items.push(h('li', { class: d.decision === 'rejected' ? 'is-danger' : 'is-ok' }, h('div', {},
      h('div', { class: 't-what' }, `${d.decision === 'approved' ? 'Approved' : 'Rejected'} by ${d.byName}`), h('div', { class: 't-when' }, formatDateTime(d.at)),
      d.comments ? h('blockquote', { class: 'ver-comment' }, d.comments) : null)));
  }
  if (v.publishedAt) items.push(h('li', { class: 'is-ok' }, h('div', {}, h('div', { class: 't-what' }, 'Published for students and lecturers'), h('div', { class: 't-when' }, formatDateTime(v.publishedAt)))));
  return h('ol', { class: 'timeline' }, items);
}

/** Run a workflow action, then reload. */
async function act(label, path, body, success) {
  try {
    const r = await api.post(path, body);
    toast(typeof success === 'function' ? success(r) : success);
    versions = await api.get('/api/versions');
    if (r.id) selectedId = r.id;
    draw();
  } catch (err) { toast(err.message, 'error'); }
}

/** The action buttons allowed for this version and this user. */
async function actions(v) {
  const out = [];
  if (isOfficer && v.status === 'draft') {
    const check = await api.get(`/api/versions/${v.id}/check`);
    out.push(h('a', { class: 'btn btn-secondary', href: `/admin/timetable.html?version=${v.id}` }, 'Open in editor'));
    out.push(h('button', { type: 'button', class: 'btn btn-primary', disabled: check.hard.length > 0, title: check.hard.length ? 'Fix the clashes first' : null, onclick: async () => {
      if (await confirmBox(`Send version ${v.no} to the Timetable Committee? You cannot edit it while they review it.${check.coverage.length ? ` ${plural(check.coverage.length, 'course')} still not fully scheduled.` : ''}`, { title: 'Submit for approval', confirmLabel: 'Submit' })) {
        await act('submit', `/api/versions/${v.id}/submit`, {}, `Version ${v.no} sent to the committee`);
      }
    } }, 'Submit for approval'));
    if (check.hard.length) out.push(h('p', { class: 'field-error ver-why' }, icon('warn'), `${plural(check.hard.length, 'clash', 'clashes')} must be fixed before submitting.`));
  }
  if (user.role === 'committee' && v.status === 'submitted') out.push(h('a', { class: 'btn btn-primary', href: `/admin/review.html?v=${v.id}` }, 'Review this version'));
  if (isOfficer && v.status === 'approved') {
    out.push(h('button', { type: 'button', class: 'btn btn-primary', onclick: async () => {
      if (await confirmBox(`Publish version ${v.no}? Students see it straight away and every lecturer whose lectures changed is emailed.`, { title: `Publish version ${v.no}`, confirmLabel: 'Publish' })) {
        await act('publish', `/api/versions/${v.id}/publish`, {}, (r) => `Published. ${plural(r.notified, 'lecturer')} emailed.`);
      }
    } }, 'Publish'));
  }
  if (isOfficer && ['published', 'rejected', 'superseded'].includes(v.status)) {
    out.push(h('button', { type: 'button', class: 'btn btn-secondary', onclick: () => act('revise', `/api/versions/${v.id}/revise`, {}, (r) => `Version ${r.no} created as a draft`) }, 'Create revision'));
  }
  if (!['draft'].includes(v.status)) out.push(h('a', { class: 'btn btn-ghost', href: `/admin/timetable.html?version=${v.id}` }, 'View timetable'));
  return out;
}

/** The comparison panel: pick another version and list the differences. */
function compareBox(v) {
  const others = versions.filter((x) => x.id !== v.id);
  const result = h('div', { class: 'ver-diff' });
  const def = v.basedOnId || others.find((x) => x.status === 'published')?.id || others[0]?.id;
  const select = h('select', { class: 'select', 'aria-label': 'Compare with', onchange: () => run(select.value) },
    others.map((x) => h('option', { value: x.id, selected: x.id === def }, `Version ${x.no}: ${statusLabel(x.status)}`)));
  const slot = (s) => `${DAY_SHORT[s.day]} ${formatRange(s.start, s.end)}, ${s.room.name}, ${s.lecturer.name} (${s.groups.map((g) => g.label).join(', ')})`;
  const line = (s, extra) => h('li', {}, h('span', { class: 'mono' }, s.course.code), ` ${slot(s)}`, extra ?? '');

  /** Load and draw the differences between `otherId` and this version. */
  async function run(otherId) {
    const d = await api.get(`/api/versions/compare?a=${otherId}&b=${v.id}`);
    const total = d.added.length + d.removed.length + d.moved.length;
    // replaceChildren would print "null" for an empty section, so empty ones are filtered out.
    setContent(result, ...[
      h('p', { class: 'muted text-sm' }, total ? `${plural(total, 'change')} from version ${noOf(otherId)} to version ${v.no}.` : `No differences from version ${noOf(otherId)}.`),
      d.moved.length ? h('div', { class: 'diff-group diff-moved' }, h('h4', {}, `Changed (${d.moved.length})`), h('ul', {}, d.moved.map((m) => line(m.to, h('span', { class: 'muted' }, `, was ${slot(m.from)}`))))) : null,
      d.added.length ? h('div', { class: 'diff-group diff-added' }, h('h4', {}, `Added (${d.added.length})`), h('ul', {}, d.added.map((s) => line(s)))) : null,
      d.removed.length ? h('div', { class: 'diff-group diff-removed' }, h('h4', {}, icon('warn'), ` Removed (${d.removed.length})`), h('ul', {}, d.removed.map((s) => line(s)))) : null,
    ].filter(Boolean));
  }
  if (def) run(def);
  return h('section', { class: 'card', 'aria-labelledby': 'cmp-title' }, h('div', { class: 'card-head' }, h('h3', { id: 'cmp-title' }, 'Compare with'), select), result);
}

/** Draw the selected version's details. */
async function draw() {
  drawList();
  const v = versions.find((x) => x.id === selectedId);
  if (!v) {
    setContent(detailHost, h('p', { class: 'empty' }, 'No timetable versions yet.'));
    return;
  }
  const buttons = await actions(v);
  setContent(detailHost, 
    h('section', { class: 'card' },
      h('div', { class: 'card-head' }, h('h2', {}, `Version ${v.no}`), badge(v.status)),
      h('div', { class: 'row ver-actions' }, buttons),
      h('h3', { class: 'ver-sub' }, 'History'),
      history(v)),
    versions.length > 1 ? compareBox(v) : null);
}

await draw();
