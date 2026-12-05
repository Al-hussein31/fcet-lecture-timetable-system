/**
 * admin-lecturers.js
 *
 * What it does: the faculty's lecturer list. This list is also the "approved staff ID list":
 * a lecturer can only register an account if their staff ID is here (NFR-16). The table shows
 * each lecturer's allocated courses and whether they have an active account yet.
 *
 * Used by: admin/lecturers.html (officer, admin)
 * Implements: FR-05 (lecturer profiles with unique staff ID), FR-06 (allocations), NFR-16.
 */
import { api } from '../api.js';
import { renderLayout, pageHeader } from '../layout.js';
import { h, badge, confirmBox, setContent } from '../ui.js';
import { createTable } from '../table.js';
import { openRecordForm } from '../record-form.js';

const user = await api.requireUser('officer', 'admin');
renderLayout({ area: 'staff', active: 'lecturers', user });
const main = document.getElementById('main');

let lecturers = await api.get('/api/lecturers');
const departments = await api.get('/api/departments');
const host = h('div');
setContent(main, pageHeader('Lecturers', { sub: 'Only staff IDs on this list can register for a lecturer account.' }), host);

const fields = [
  { key: 'title', label: 'Title', type: 'select', options: ['Prof.', 'Dr.', 'Mr.', 'Mrs.', 'Ms.'].map((t) => [t, t]), required: true, half: true },
  { key: 'staffId', label: 'Staff ID', required: true, hint: 'For example AUI/FCET/0131. Must be unique.', half: true },
  { key: 'name', label: 'Full name with title', required: true },
  { key: 'email', label: 'Official email', type: 'email', required: true },
  { key: 'departmentId', label: 'Department', type: 'select', options: departments.map((d) => [d.id, d.name]), required: true, half: true },
  { key: 'specialisation', label: 'Specialisation', half: true },
];

/** Reload the list after a change. */
async function reload() { lecturers = await api.get('/api/lecturers'); table.setRows(lecturers); }

const table = createTable(host, {
  columns: [
    { key: 'staffId', label: 'Staff ID', render: (r) => h('span', { class: 'mono' }, r.staffId) },
    { key: 'name', label: 'Name', render: (r) => h('span', {}, r.name, r.onSabbatical ? h('span', { class: 'tag', style: 'margin-left: 8px' }, 'On sabbatical') : null) },
    { key: 'departmentId', label: 'Department', render: (r) => departments.find((d) => d.id === r.departmentId)?.name },
    { key: 'courses', label: 'Courses', render: (r) => (r.courses.length ? h('span', { class: 'mono text-sm' }, r.courses.join(', ')) : h('span', { class: 'muted' }, 'None')), sortValue: (r) => r.courses.length },
    { key: 'account', label: 'Account', render: (r) => badge(r.account) },
  ],
  rows: lecturers, searchKeys: ['name', 'staffId', 'email', 'specialisation'], searchLabel: 'Search by name or staff ID', addLabel: 'Add lecturer',
  onAdd: () => openRecordForm({ title: 'Add lecturer', fields, values: { title: 'Dr.' }, onSave: async (d) => {
    if (lecturers.some((l) => l.staffId.toUpperCase() === d.staffId.toUpperCase())) throw new Error('This staff ID is already on the list.');
    await api.post('/api/lecturers', { ...d, staffId: d.staffId.toUpperCase(), onSabbatical: false }); await reload();
  } }),
  onEdit: (r) => openRecordForm({ title: `Edit ${r.name}`, fields, values: r, onSave: async (d) => { await api.put(`/api/lecturers/${r.id}`, d); await reload(); } }),
  onDeactivate: async (r) => { if (await confirmBox(`Deactivate ${r.name}? They will no longer be offered when allocating courses.`, { confirmLabel: 'Deactivate', danger: true })) { await api.del(`/api/lecturers/${r.id}`); await reload(); } },
});
