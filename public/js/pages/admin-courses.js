/**
 * admin-courses.js
 *
 * What it does: the course list for the term, with each course's credit units, whether it is
 * theory, practical or mixed, its weekly hours and the lecturers allocated to it.
 * General courses run by other faculties are marked, with the times those faculties fixed.
 * Adding a course suggests its weekly hours from the credit-unit guideline (analysis 8.1),
 * which the officer can change for a single course (FR-13).
 *
 * Used by: admin/courses.html (officer, admin)
 * Implements: FR-03, FR-04, FR-06 (allocations shown), FR-13, FR-14, NFR-09.
 */
import { api } from '../api.js';
import { renderLayout, pageHeader } from '../layout.js';
import { h, confirmBox, setContent } from '../ui.js';
import { createTable } from '../table.js';
import { openRecordForm } from '../record-form.js';

const user = await api.requireUser('officer', 'admin');
renderLayout({ area: 'staff', active: 'courses', user });
const main = document.getElementById('main');

let courses = await api.get('/api/courses');
const programmes = await api.get('/api/programmes');
const host = h('div');
setContent(main, 
  pageHeader('Courses', { sub: 'First semester courses. Hours follow the credit-unit guideline unless changed for a course.' }),
  host);

const TYPE_LABEL = { theory: 'Theory', practical: 'Practical', mixed: 'Theory and practical' };
const fields = [
  { key: 'code', label: 'Course code', required: true, hint: 'For example CMP 301', half: true },
  { key: 'creditUnits', label: 'Credit units', type: 'number', min: 1, required: true, half: true },
  { key: 'title', label: 'Title', required: true },
  { key: 'sessionType', label: 'Type', type: 'select', options: Object.entries(TYPE_LABEL), required: true, half: true },
  { key: 'level', label: 'Level', type: 'select', options: [100, 200, 300, 400].map((l) => [l, `${l} level`]), required: true, half: true },
  { key: 'programme', label: 'Main programme', type: 'select', options: programmes.map((p) => [p.code, `${p.name} (${p.code})`]), required: true },
  { key: 'theoryHours', label: 'Lecture hours a week', type: 'number', min: 0, required: true, hint: 'Guideline: 1 hour per credit unit; mixed courses 2 h lecture + 1 h practical for 3 units. Change it if this course is taught differently.', half: true },
  { key: 'practicalHours', label: 'Practical hours a week', type: 'number', min: 0, required: true, half: true },
  { key: 'maxStudents', label: 'Maximum students', type: 'number', min: 1, hint: 'Only if different from the total of its student groups.' },
];

/**
 * Turn form data into a course record. The form edits the main programme only; any other
 * programmes sharing the course (for example SEN on CMP 201) are kept.
 */
const toRecord = (d, old = null) => ({
  ...d, level: Number(d.level), semester: 1, isGeneral: false,
  programmeCodes: [d.programme, ...(old?.programmeCodes || []).filter((p) => p !== d.programme)],
});

const table = createTable(host, {
  columns: [
    { key: 'code', label: 'Code', render: (r) => h('span', { class: 'mono' }, r.code) },
    { key: 'title', label: 'Title', render: (r) => h('span', {}, r.title, r.isGeneral ? h('span', { class: 'tag', style: 'margin-left: 8px' }, 'Other faculty') : null) },
    { key: 'programmeCodes', label: 'Programmes', render: (r) => r.programmeCodes.map((p) => h('span', { class: `chip prog-${p.toLowerCase()}`, style: 'margin-right: 4px' }, p)), sortValue: (r) => r.programmeCodes.join() },
    { key: 'level', label: 'Level', className: 'num' },
    { key: 'creditUnits', label: 'Units', className: 'num' },
    { key: 'sessionType', label: 'Type', render: (r) => TYPE_LABEL[r.sessionType] },
    { key: 'hours', label: 'Hours a week', render: (r) => `${r.theoryHours} + ${r.practicalHours}`, sortValue: (r) => r.theoryHours + r.practicalHours },
    { key: 'lecturers', label: 'Lecturer', render: (r) => (r.isGeneral ? h('span', { class: 'muted' }, 'Other faculty') : r.lecturers.join(', ') || h('span', { class: 'field-error' }, 'Not allocated')), sortValue: (r) => r.lecturers.join() },
  ],
  rows: courses, searchKeys: ['code', 'title'], searchLabel: 'Search by code or title', addLabel: 'Add course',
  onAdd: () => openRecordForm({ title: 'Add course', fields, values: { creditUnits: 2, theoryHours: 2, practicalHours: 0, sessionType: 'theory', level: 100 },
    onSave: async (d) => { await api.post('/api/courses', toRecord(d)); courses = await api.get('/api/courses'); table.setRows(courses); } }),
  onEdit: (r) => openRecordForm({ title: `Edit ${r.code}`, fields, values: { ...r, programme: r.programmeCodes[0] },
    onSave: async (d) => { await api.put(`/api/courses/${r.id}`, toRecord(d, r)); courses = await api.get('/api/courses'); table.setRows(courses); } }),
  onDeactivate: async (r) => { if (await confirmBox(`Deactivate ${r.code}? It will no longer count as a course to schedule.`, { confirmLabel: 'Deactivate', danger: true })) { await api.del(`/api/courses/${r.id}`); courses = await api.get('/api/courses'); table.setRows(courses); } },
});
