/**
 * admin-groups.js
 *
 * What it does: the student groups (one per programme and level) and how many students each
 * has. These numbers decide which rooms are big enough (business rule 8).
 *
 * Used by: admin/groups.html (officer, admin)
 * Implements: FR-07 (student groups with population), FR-14, NFR-07.
 */
import { api } from '../api.js';
import { renderLayout, pageHeader } from '../layout.js';
import { h, setContent } from '../ui.js';
import { createTable } from '../table.js';
import { openRecordForm } from '../record-form.js';

const user = await api.requireUser('officer', 'admin');
renderLayout({ area: 'staff', active: 'groups', user });
const main = document.getElementById('main');

let groups = await api.get('/api/groups');
const host = h('div');
const total = () => groups.reduce((n, g) => n + g.population, 0);
const summary = h('p', { class: 'page-sub' });
setContent(main, h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Student groups'), summary)), host);

/** Refresh the summary line. */
const drawSummary = () => { summary.textContent = `${groups.length} groups, ${total().toLocaleString('en-NG')} students in total. Group sizes decide which rooms fit.`; };
drawSummary();

const table = createTable(host, {
  columns: [
    { key: 'label', label: 'Group', render: (r) => h('span', { class: `chip prog-${r.programme.toLowerCase()}` }, r.label) },
    { key: 'programme', label: 'Programme' },
    { key: 'level', label: 'Level', className: 'num' },
    { key: 'population', label: 'Students', className: 'num' },
    { key: 'size', label: 'Size', render: (r) => h('div', { class: 'bar', style: 'width: 160px', role: 'img', 'aria-label': `${r.population} students` }, h('span', { style: `width: ${Math.round((r.population / 180) * 100)}%` })), sortValue: (r) => r.population },
  ],
  rows: groups, searchKeys: ['label', 'programme'], searchLabel: 'Search groups',
  onEdit: (r) => openRecordForm({
    title: `Edit ${r.label}`, fields: [{ key: 'population', label: 'Number of students', type: 'number', min: 1, required: true, hint: 'The largest number expected in a lecture.' }], values: r,
    onSave: async (d) => { await api.put(`/api/groups/${r.id}`, d); groups = await api.get('/api/groups'); table.setRows(groups); drawSummary(); },
  }),
});
