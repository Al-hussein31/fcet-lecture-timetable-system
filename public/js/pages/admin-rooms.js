/**
 * admin-rooms.js
 *
 * What it does: the lecture halls and labs, with capacity, type and facilities.
 *   - Officers and admins add and edit rooms (FR-08).
 *   - The Dean or HOD assigns rooms to departments (FR-09). An HOD sees an "Assign" control for
 *     each room and can give it to their own department or share it with everyone.
 *   - Rooms belonging to other faculties can be recorded as "external" when space runs out
 *     (business rule 13).
 *
 * Used by: admin/rooms.html (officer, admin, HOD)
 * Implements: FR-08, FR-09, business rules 8, 9, 13.
 */
import { api } from '../api.js';
import { renderLayout, pageHeader } from '../layout.js';
import { h, toast, confirmBox, setContent } from '../ui.js';
import { createTable } from '../table.js';
import { openRecordForm } from '../record-form.js';

const user = await api.requireUser('officer', 'admin', 'hod');
renderLayout({ area: 'staff', active: 'rooms', user });
const main = document.getElementById('main');
const isHod = user.role === 'hod';

let rooms = await api.get('/api/rooms');
const departments = await api.get('/api/departments');
const deptName = (id) => departments.find((d) => d.id === id)?.name;
const host = h('div');
setContent(main, 
  pageHeader('Rooms', { sub: isHod ? `Assign rooms to ${deptName(user.departmentId)}, or share them with every department.` : 'Capacities are sample values until confirmed by the faculty.' }),
  host);

const fields = [
  { key: 'name', label: 'Room name', required: true },
  { key: 'capacity', label: 'Seats', type: 'number', min: 1, required: true, half: true },
  { key: 'type', label: 'Type', type: 'select', options: [['hall', 'Lecture hall'], ['lab', 'Laboratory']], required: true, half: true },
  { key: 'facilities', label: 'Facilities', hint: 'For example: projector, 80 PCs, PA system' },
  { key: 'departmentId', label: 'Department', type: 'select', options: [['', 'Shared by all departments'], ...departments.map((d) => [d.id, d.name])] },
  { key: 'isExternal', label: 'Belongs to', type: 'select', options: [['false', 'This faculty'], ['true', 'Another faculty (borrowed space)']] },
];

/** Reload after a change. */
async function reload() { rooms = await api.get('/api/rooms'); table.setRows(rooms); }
const toRecord = (d) => ({ ...d, departmentId: d.departmentId || null, isExternal: d.isExternal === 'true' });

/** The HOD's assign control: own department or shared. */
function assignControl(r) {
  if (r.isExternal) return null;
  const select = h('select', { class: 'select select-sm', 'aria-label': `Department for ${r.name}`, onchange: async (e) => {
    await api.put(`/api/rooms/${r.id}/department`, { departmentId: e.target.value || null });
    toast(e.target.value ? `${r.name} assigned to ${deptName(e.target.value)}` : `${r.name} is now shared`);
    await reload();
  } }, h('option', { value: '' }, 'Shared'), h('option', { value: user.departmentId, selected: r.departmentId === user.departmentId }, deptName(user.departmentId)));
  // An HOD cannot take a room another department already holds.
  if (r.departmentId && r.departmentId !== user.departmentId) return h('span', { class: 'muted text-sm' }, `Held by ${deptName(r.departmentId)}`);
  return select;
}

const table = createTable(host, {
  columns: [
    { key: 'name', label: 'Room', render: (r) => h('span', {}, r.name, r.isExternal ? h('span', { class: 'tag', style: 'margin-left: 8px' }, 'Other faculty') : null) },
    { key: 'type', label: 'Type', render: (r) => (r.type === 'lab' ? 'Laboratory' : 'Lecture hall') },
    { key: 'capacity', label: 'Seats', className: 'num' },
    { key: 'facilities', label: 'Facilities', render: (r) => h('span', { class: 'text-sm muted' }, r.facilities) },
    { key: 'departmentId', label: 'Department', render: (r) => (isHod ? assignControl(r) : deptName(r.departmentId) || h('span', { class: 'muted' }, 'Shared')), sortValue: (r) => deptName(r.departmentId) || '' },
  ],
  rows: rooms, searchKeys: ['name', 'facilities'], searchLabel: 'Search rooms',
  addLabel: 'Add room',
  onAdd: isHod ? null : () => openRecordForm({ title: 'Add room', fields, values: { type: 'hall', isExternal: 'false' }, onSave: async (d) => { await api.post('/api/rooms', toRecord(d)); await reload(); } }),
  onEdit: isHod ? null : (r) => openRecordForm({ title: `Edit ${r.name}`, fields, values: { ...r, isExternal: String(r.isExternal), departmentId: r.departmentId ?? '' }, onSave: async (d) => { await api.put(`/api/rooms/${r.id}`, toRecord(d)); await reload(); } }),
  onDeactivate: isHod ? null : async (r) => { if (await confirmBox(`Deactivate ${r.name}? It will no longer be offered in the room picker.`, { confirmLabel: 'Deactivate', danger: true })) { await api.del(`/api/rooms/${r.id}`); await reload(); } },
});
