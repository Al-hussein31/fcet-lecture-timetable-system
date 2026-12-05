/**
 * admin-structure.js
 *
 * What it does: the faculty's departments and the programmes under each one
 * (Computer Science: CMP, SEN, CYB; Data Science and Technology: INS).
 * Records are deactivated, never deleted, so old timetables keep making sense.
 *
 * Used by: admin/structure.html (officer, admin)
 * Implements: FR-01 (departments), FR-02 (programmes), NFR-08 (data changes without code changes).
 */
import { api } from '../api.js';
import { renderLayout, pageHeader } from '../layout.js';
import { h, confirmBox, setContent } from '../ui.js';
import { createTable } from '../table.js';
import { openRecordForm } from '../record-form.js';

const user = await api.requireUser('officer', 'admin');
renderLayout({ area: 'staff', active: 'structure', user });
const main = document.getElementById('main');

let [departments, programmes] = await Promise.all([api.get('/api/departments'), api.get('/api/programmes')]);
const deptHost = h('div'); const progHost = h('div');
setContent(main, 
  pageHeader('Departments and programmes', { sub: 'The faculty structure from the System Analysis (Appendix D).' }),
  h('section', { class: 'stack', 'aria-labelledby': 'd-title' }, h('h2', { id: 'd-title' }, 'Departments'), deptHost),
  h('section', { class: 'stack', style: 'margin-top: 40px', 'aria-labelledby': 'p-title' }, h('h2', { id: 'p-title' }, 'Programmes'), progHost));

const deptName = (id) => departments.find((d) => d.id === id)?.name ?? '';
const deptFields = [{ key: 'name', label: 'Department name', required: true }, { key: 'code', label: 'Short code', required: true, hint: 'For example CSC' }];
const progFields = () => [
  { key: 'name', label: 'Programme name', required: true },
  { key: 'code', label: 'Code', required: true, hint: 'Three letters, used in course codes, for example SEN', half: true },
  { key: 'departmentId', label: 'Department', type: 'select', options: departments.map((d) => [d.id, d.name]), required: true, half: true },
];

/** Reload both lists after a change. */
async function reload() {
  [departments, programmes] = await Promise.all([api.get('/api/departments'), api.get('/api/programmes')]);
  deptTable.setRows(departments); progTable.setRows(programmes);
}

const deptTable = createTable(deptHost, {
  columns: [
    { key: 'code', label: 'Code', render: (r) => h('span', { class: 'mono' }, r.code) },
    { key: 'name', label: 'Name' },
    { key: 'programmes', label: 'Programmes', render: (r) => programmes.filter((p) => p.departmentId === r.id).map((p) => p.code).join(', ') },
  ],
  rows: departments, searchKeys: ['name', 'code'], searchLabel: 'Search departments', addLabel: 'Add department',
  onAdd: () => openRecordForm({ title: 'Add department', fields: deptFields, onSave: async (d) => { await api.post('/api/departments', d); await reload(); } }),
  onEdit: (r) => openRecordForm({ title: `Edit ${r.name}`, fields: deptFields, values: r, onSave: async (d) => { await api.put(`/api/departments/${r.id}`, d); await reload(); } }),
  onDeactivate: async (r) => { if (await confirmBox(`Deactivate ${r.name}? It stays in old timetables but cannot be used in new ones.`, { confirmLabel: 'Deactivate', danger: true })) { await api.del(`/api/departments/${r.id}`); await reload(); } },
});

const progTable = createTable(progHost, {
  columns: [
    { key: 'code', label: 'Code', render: (r) => h('span', { class: `chip prog-${r.code.toLowerCase()}` }, r.code) },
    { key: 'name', label: 'Programme' },
    { key: 'departmentId', label: 'Department', render: (r) => deptName(r.departmentId), sortValue: (r) => deptName(r.departmentId) },
  ],
  rows: programmes, searchKeys: ['name', 'code'], searchLabel: 'Search programmes', addLabel: 'Add programme',
  onAdd: () => openRecordForm({ title: 'Add programme', fields: progFields(), onSave: async (d) => { await api.post('/api/programmes', d); await reload(); } }),
  onEdit: (r) => openRecordForm({ title: `Edit ${r.name}`, fields: progFields(), values: r, onSave: async (d) => { await api.put(`/api/programmes/${r.id}`, d); await reload(); } }),
  onDeactivate: async (r) => { if (await confirmBox(`Deactivate ${r.name}?`, { confirmLabel: 'Deactivate', danger: true })) { await api.del(`/api/programmes/${r.id}`); await reload(); } },
});
