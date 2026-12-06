/**
 * profile.js
 *
 * What it does: shows the signed-in lecturer's profile: staff ID, name, official email,
 * department, specialisation and the courses allocated to them this term.
 * Changes to these details are made by the timetable officer (Records > Lecturers), so the
 * page explains how to ask for a correction instead of offering an edit form.
 *
 * Used by: lecturer/profile.html
 * Implements: FR-25 (profile shows staff ID, name, email and allocated courses).
 */
import { api } from '../api.js';
import { renderLayout, pageHeader } from '../layout.js';
import { h, icon, setContent } from '../ui.js';

const user = await api.requireUser('lecturer');
renderLayout({ area: 'lecturer', active: 'profile', user });
const main = document.getElementById('main');
const { lecturer, courses } = await api.get('/api/me/timetable');

setContent(main, 
  pageHeader('Profile', { sub: 'Your details as the faculty holds them.' }),
  h('div', { class: 'cols-2' },
    h('section', { class: 'card', 'aria-labelledby': 'details-title' },
      h('h2', { id: 'details-title' }, 'Your details'),
      h('dl', { class: 'dl-grid' },
        h('dt', {}, 'Staff ID'), h('dd', { class: 'mono' }, lecturer.staffId),
        h('dt', {}, 'Name'), h('dd', {}, lecturer.name),
        h('dt', {}, 'Official email'), h('dd', {}, lecturer.email),
        h('dt', {}, 'Department'), h('dd', {}, lecturer.department),
        h('dt', {}, 'Specialisation'), h('dd', {}, lecturer.specialisation)),
      h('div', { class: 'note note-crest', style: 'margin-top: 16px' }, icon('mail'),
        h('p', {}, 'Timetable changes and lecture reminders (30 and 10 minutes before) are sent to this email address.'))),
    h('section', { class: 'card', 'aria-labelledby': 'alloc-title' },
      h('h2', { id: 'alloc-title' }, 'Allocated courses'),
      courses.length
        ? h('ul', { class: 'course-list' }, courses.map((c) => h('li', {}, h('span', { class: 'mono course-code' }, c.code), h('span', {}, c.title), h('span', { class: 'muted text-sm' }, `${c.creditUnits} units`))))
        : h('p', { class: 'muted' }, 'No courses allocated to you this term.'),
      h('p', { class: 'muted text-sm', style: 'margin-top: 16px' }, 'Something wrong here? ', h('a', { href: '/lecturer/issues.html' }, 'Report it to the timetable officer'), '.'))));
