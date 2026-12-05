/**
 * styleguide.js
 *
 * What it does: builds the design system page. Every swatch and component here uses the real
 * CSS and the real helpers, so the styleguide can never drift from the product.
 *
 * Used by: styleguide.html (and the Figma import).
 * Implements: NFR-01, NFR-08 (one consistent design system).
 */
import { renderLayout, pageHeader } from '../layout.js';
import { h, icon, badge, toast, modal, confirmBox, emptyState } from '../ui.js';
import { createTable } from '../table.js';
import { renderWeekGrid } from '../week-grid.js';
import { toSession } from '../mock/expand.js';
import { entriesByVersion } from '../mock/sample-timetable.js';

renderLayout({ area: 'staff', active: 'dashboard', user: { name: 'Dr. Rasheed Adebisi', role: 'officer' } });
const main = document.getElementById('main');

/** A titled section of the styleguide. */
const section = (title, note, ...content) =>
  h('section', { class: 'sg-section' }, h('h2', {}, title), note ? h('p', { class: 'muted sg-note' }, note) : null, ...content);

/** Read a token's value from the stylesheet. */
const token = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

const swatch = (name, label) => h('figure', { class: 'sg-swatch' },
  h('span', { class: 'sg-chip', style: `background: var(${name})` }),
  h('figcaption', {}, h('strong', {}, label), h('code', {}, name), h('code', {}, token(name))));

const colours = section('Colour', 'Green and navy come from the university. Red appears only for clashes and errors.',
  h('h3', { class: 'sg-sub' }, 'University'),
  h('div', { class: 'sg-swatches' },
    swatch('--c-brand', 'Deep green'), swatch('--c-brand-ink', 'Green, pressed'), swatch('--c-crest-green', 'Crest green'),
    swatch('--c-crest-blue', 'Crest blue'), swatch('--c-navy', 'Navy')),
  h('h3', { class: 'sg-sub' }, 'Surfaces and text'),
  h('div', { class: 'sg-swatches' },
    swatch('--c-paper', 'Paper'), swatch('--c-surface', 'Surface'), swatch('--c-line', 'Line'), swatch('--c-text', 'Text'), swatch('--c-text-muted', 'Muted text')),
  h('h3', { class: 'sg-sub' }, 'Status'),
  h('div', { class: 'sg-swatches' },
    swatch('--c-danger', 'Clash and error'), swatch('--c-warn', 'Warning'), swatch('--c-ok', 'Success'), swatch('--c-info', 'Information')),
  h('h3', { class: 'sg-sub' }, 'Programmes'),
  h('div', { class: 'sg-swatches' },
    swatch('--c-prog-cmp', 'CMP, Computer Science'), swatch('--c-prog-sen', 'SEN, Software Engineering'),
    swatch('--c-prog-cyb', 'CYB, Cyber Security'), swatch('--c-prog-ins', 'INS, Information Systems'), swatch('--c-prog-gen', 'General courses')),
  h('h3', { class: 'sg-sub' }, 'Departure board'),
  h('div', { class: 'sg-swatches' }, swatch('--c-board-bg', 'Board background'), swatch('--c-board-amber', 'Board amber')));

const type = section('Type', 'Instrument Sans for the interface. JetBrains Mono only for course codes, times and the board.',
  h('div', { class: 'sg-type' },
    h('p', { class: 'display' }, 'Lecture timetable'), h('span', { class: 'muted' }, '44 px, bold, display'),
    h('h1', {}, 'Version 3 draft'), h('span', { class: 'muted' }, '32 px, heading 1'),
    h('h2', {}, 'Clashes to fix'), h('span', { class: 'muted' }, '24 px, heading 2'),
    h('h3', {}, 'CMP 300L, Monday'), h('span', { class: 'muted' }, '20 px, heading 3'),
    h('p', {}, 'Body text is 16 px navy on paper, so it reads comfortably on old projectors and phones.'), h('span', { class: 'muted' }, '16 px, body'),
    h('p', { class: 'text-sm' }, 'Secondary text for hints and descriptions.'), h('span', { class: 'muted' }, '14 px, small'),
    h('p', { class: 'mono' }, 'CMP 301   10:00 to 12:00   AUI/FCET/0102'), h('span', { class: 'muted' }, 'Mono, codes and times')));

const buttons = section('Buttons', 'One primary action per screen. Labels say exactly what happens.',
  h('div', { class: 'row' },
    h('button', { class: 'btn btn-primary' }, 'Submit for approval'),
    h('button', { class: 'btn btn-secondary' }, 'Compare versions'),
    h('button', { class: 'btn btn-ghost' }, 'Cancel'),
    h('button', { class: 'btn btn-danger' }, 'Reject version'),
    h('button', { class: 'btn btn-primary', disabled: true }, 'Publish'),
    h('button', { class: 'btn btn-secondary btn-sm' }, 'Edit'),
    h('button', { class: 'btn btn-primary btn-lg' }, 'Sign in'),
    h('button', { class: 'btn btn-secondary' }, icon('print'), 'Print or save as PDF')));

const forms = section('Form fields', null,
  h('div', { class: 'cols-3' },
    h('div', { class: 'field' }, h('label', { for: 'sg1' }, 'Staff ID'), h('input', { id: 'sg1', class: 'input', value: 'AUI/FCET/0102' }), h('span', { class: 'hint' }, 'As printed on your staff card.')),
    h('div', { class: 'field' }, h('label', { for: 'sg2' }, 'Programme'), h('select', { id: 'sg2', class: 'select' }, h('option', {}, 'Software Engineering (SEN)'), h('option', {}, 'Computer Science (CMP)'))),
    h('div', { class: 'field has-error' }, h('label', { for: 'sg3' }, 'Official email'), h('input', { id: 'sg3', class: 'input', value: 'aminat@gmail.com' }), h('span', { class: 'field-error' }, icon('warn'), 'Use your university email, ending @alhikmah.edu.ng.'))),
  h('div', { class: 'field' }, h('label', { for: 'sg4' }, 'What is wrong?'), h('textarea', { id: 'sg4', class: 'textarea', placeholder: 'For example: CYB 305 is missing on Thursday.' })),
  h('div', { class: 'segmented', role: 'group', 'aria-label': 'View by' },
    h('button', { 'aria-pressed': 'true' }, 'Programme'), h('button', { 'aria-pressed': 'false' }, 'Room'), h('button', { 'aria-pressed': 'false' }, 'Lecturer')));

const badges = section('Status badges', 'Every status in the system has one label and one colour.',
  h('div', { class: 'row' }, ...['draft', 'submitted', 'approved', 'rejected', 'published', 'superseded'].map(badge)),
  h('div', { class: 'row', style: 'margin-top:12px' }, ...['sent', 'queued', 'failed', 'pending', 'active', 'open', 'in_review', 'resolved', 'dismissed'].map(badge)),
  h('div', { class: 'row', style: 'margin-top:12px' }, ...['CMP', 'SEN', 'CYB', 'INS'].map((p) => h('span', { class: `chip prog-${p.toLowerCase()}` }, p))));

const notes = section('Notes and cards', null,
  h('div', { class: 'stack' },
    h('div', { class: 'note note-danger' }, icon('warn'), h('p', {}, h('strong', {}, '3 clashes. '), 'Fix them before you can submit this version.')),
    h('div', { class: 'note note-warn' }, icon('warn'), h('p', {}, 'Settings below are sample values, to be confirmed by the faculty.')),
    h('div', { class: 'note note-ok' }, icon('check'), h('p', {}, 'Version 1 was approved by Prof. Saidat Oyeleke on 13 Nov 2026.')),
    h('div', { class: 'note note-crest' }, icon('info'), h('p', {}, 'Students can view this timetable without signing in.')),
    h('div', { class: 'cols-3' },
      h('div', { class: 'card' }, h('h3', {}, 'Card'), h('p', { class: 'muted' }, 'White surface with a hairline border, for grouped content.')),
      h('div', { class: 'card-flat' }, h('h3', {}, 'Flat card'), h('p', { class: 'muted' }, 'Quiet panels inside a card or a page.')),
      h('div', { class: 'card' }, h('h3', {}, 'Details'), h('dl', { class: 'dl-grid' }, h('dt', {}, 'Staff ID'), h('dd', { class: 'mono' }, 'AUI/FCET/0102'), h('dt', {}, 'Department'), h('dd', {}, 'Computer Science'))))));

const stats = section('Stat tiles', 'Only for numbers that need action.',
  h('div', { class: 'stats' },
    h('div', { class: 'stat is-danger' }, h('span', { class: 'stat-label' }, 'Clashes'), h('span', { class: 'stat-value' }, '3'), h('span', { class: 'stat-foot' }, 'Block submission')),
    h('div', { class: 'stat is-warn' }, h('span', { class: 'stat-label' }, 'Warnings'), h('span', { class: 'stat-value' }, '4'), h('span', { class: 'stat-foot' }, 'Check before submitting')),
    h('div', { class: 'stat is-ok' }, h('span', { class: 'stat-label' }, 'Coverage'), h('span', { class: 'stat-value' }, '97%'), h('span', { class: 'stat-foot' }, '2 courses unscheduled')),
    h('div', { class: 'stat' }, h('span', { class: 'stat-label' }, 'Room use'), h('div', { class: 'bar' }, h('span', { style: 'width: 64%' })), h('span', { class: 'stat-foot' }, 'iLab, 64% of teaching hours'))));

const tabs = section('Tabs, timeline and problems', null,
  h('div', { class: 'cols-2' },
    h('div', {},
      h('div', { class: 'tabs', role: 'tablist' },
        h('button', { class: 'tab', role: 'tab', 'aria-selected': 'true' }, 'Clashes', h('span', { class: 'tab-count is-danger' }, '3')),
        h('button', { class: 'tab', role: 'tab', 'aria-selected': 'false' }, 'Warnings', h('span', { class: 'tab-count is-warn' }, '4')),
        h('button', { class: 'tab', role: 'tab', 'aria-selected': 'false' }, 'Unscheduled', h('span', { class: 'tab-count' }, '2'))),
      h('button', { class: 'problem is-danger' }, icon('warn'), h('span', {}, 'Room clash: Lecture Theatre 1 has CMP 205 and CMP 401 at the same time (Wed 11:00 to 13:00).')),
      h('button', { class: 'problem is-warn' }, icon('warn'), h('span', {}, 'Room too small: CMP 201 expects 210 students but Lecture Theatre 1 seats 200.'))),
    h('ol', { class: 'timeline' },
      h('li', { class: 'is-ok' }, h('div', {}, h('div', { class: 't-what' }, 'Published'), h('div', { class: 't-when' }, '14 Nov 2026, 10:05'), h('div', { class: 't-detail' }, '27 lecturers notified by email.'))),
      h('li', {}, h('div', {}, h('div', { class: 't-what' }, 'Approved by Prof. Saidat Oyeleke'), h('div', { class: 't-when' }, '13 Nov 2026, 11:20'))),
      h('li', { class: 'is-danger' }, h('div', {}, h('div', { class: 't-what' }, 'Rejected'), h('div', { class: 't-when' }, '26 Nov 2026, 10:30'), h('div', { class: 't-detail' }, 'Saturday is not a teaching day.'))))));

const tableHost = h('div');
const tableSection = section('Records table', 'Search, sort and row actions come from one component.', tableHost);

const sessions = entriesByVersion.v1.slice(0, 12).map((e) => toSession(e, 'v1'));
const gridHost = h('div');
const gridSection = section('Session cards in the week grid', 'Programme colour on the left edge. Lab sessions have a fine texture. Clashes show an icon and the word Clash.', gridHost);

const feedback = section('Dialogs, toasts and empty states', null,
  h('div', { class: 'row' },
    h('button', { class: 'btn btn-secondary', onclick: () => toast('Session saved') }, 'Show success toast'),
    h('button', { class: 'btn btn-secondary', onclick: () => toast('Room clash: Lecture Theatre 1 is in use at that time.', 'error') }, 'Show error toast'),
    h('button', { class: 'btn btn-secondary', onclick: () => modal({ title: 'Reject version 3', body: h('div', { class: 'field' }, h('label', { for: 'why' }, 'Comments for the officer'), h('textarea', { id: 'why', class: 'textarea' })), actions: [{ label: 'Cancel', kind: 'ghost' }, { label: 'Reject version', kind: 'danger' }] }) }, 'Open dialog'),
    h('button', { class: 'btn btn-secondary', onclick: () => confirmBox('Publish version 3? Students will see it straight away and 27 lecturers will be emailed.', { title: 'Publish version 3', confirmLabel: 'Publish' }) }, 'Open confirm')),
  h('div', { id: 'sg-empty', style: 'margin-top:16px' }));

main.append(pageHeader('Design system', { sub: 'Colours, type and components for the FCET Lecture Timetable. Figma uses the same names.' }),
  colours, type, buttons, forms, badges, notes, stats, tabs, tableSection, gridSection, feedback);

createTable(tableHost, {
  columns: [
    { key: 'code', label: 'Code', render: (r) => h('span', { class: 'mono' }, r.code) },
    { key: 'title', label: 'Title' },
    { key: 'units', label: 'Units', className: 'num' },
    { key: 'status', label: 'Status', render: (r) => badge(r.status) },
  ],
  rows: [
    { code: 'CMP 301', title: 'Operating Systems', units: 3, status: 'active' },
    { code: 'SEN 303', title: 'Software Testing and Quality Assurance', units: 2, status: 'active' },
    { code: 'CYB 407', title: 'Cyber Law and Digital Rights', units: 2, status: 'pending', active: false },
  ],
  searchKeys: ['code', 'title'], searchLabel: 'Search courses', addLabel: 'Add course', onAdd: () => {}, onEdit: () => {}, onDeactivate: () => {},
});
renderWeekGrid(gridHost, sessions, { days: [1, 2, 3, 4, 5], dayStart: 480, dayEnd: 1080, step: 30, blocked: [{ day: 5, start: 750, end: 840, label: "Jumu'ah prayer" }], clashIds: new Set([sessions[3].id]), warnIds: new Set([sessions[5].id]) });
emptyState(document.getElementById('sg-empty'), 'No issues reported yet. Reports from lecturers and students will appear here.', { label: 'Record an issue', onClick: () => {} });
