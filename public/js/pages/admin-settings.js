/**
 * admin-settings.js
 *
 * What it does: the timetable rules the analysis says must be configurable, not hard-coded
 * (analysis 8.3): teaching days, start and end of the day, grid step, blocked periods such as
 * the Friday prayer block, the credit-unit guideline, reminder times, the official email domain,
 * the email mode and the demo accounts panel. All values are labelled as samples until the
 * faculty confirms them.
 *
 * Used by: admin/settings.html (admin only)
 * Implements: analysis 8.3, NFR-08 (changes without code), NFR-09 (flexibility), FR-26 (reminder offsets).
 */
import { api } from '../api.js';
import { renderLayout, pageHeader } from '../layout.js';
import { h, icon, toast, setContent } from '../ui.js';
import { DAY_NAMES, toHHMM, toMinutes } from '../shared/time.js';

const user = await api.requireUser('admin');
renderLayout({ area: 'staff', active: 'settings', user });
const main = document.getElementById('main');
const s = await api.get('/api/settings');

/** A time input (HH:MM) bound to a minutes value. */
const time = (id, minutes) => h('input', { id, type: 'time', class: 'input', value: toHHMM(minutes), step: 1800 });

const days = h('div', { class: 'check-grid' }, [1, 2, 3, 4, 5, 6].map((d) =>
  h('label', { class: 'check' }, h('input', { type: 'checkbox', value: d, checked: s.teachingDays.includes(d) || (d === 6 && s.saturdayEnabled) }), DAY_NAMES[d])));
const dayStart = time('st-start', s.dayStart);
const dayEnd = time('st-end', s.dayEnd);
const step = h('select', { id: 'st-step', class: 'select' }, [30, 60].map((m) => h('option', { value: m, selected: s.step === m }, `${m} minutes`)));
const blockedRows = h('div', { class: 'stack' });
const r30 = h('input', { id: 'st-r1', class: 'input', type: 'number', min: 1, value: s.reminderOffsets[0] });
const r10 = h('input', { id: 'st-r2', class: 'input', type: 'number', min: 1, value: s.reminderOffsets[1] });
const domain = h('input', { id: 'st-domain', class: 'input', value: s.emailDomain });
const mode = h('select', { id: 'st-mode', class: 'select' }, [['redirect', 'Redirect: send every email to the demo inbox'], ['outbox', 'Outbox only: record emails, send nothing'], ['live', 'Live: send to each lecturer (real data only)']].map(([v, t]) => h('option', { value: v, selected: s.emailMode === v }, t)));
const demo = h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: s.demoAccounts }), 'Show the demo accounts panel on the sign-in page');

/** One blocked period row (day, from, to, label). */
function blockedRow(b = { day: 5, start: 750, end: 840, label: '' }) {
  const row = h('div', { class: 'form-row blocked-row' },
    h('div', { class: 'field' }, h('label', {}, 'Day'), h('select', { class: 'select' }, [1, 2, 3, 4, 5, 6].map((d) => h('option', { value: d, selected: b.day === d }, DAY_NAMES[d])))),
    h('div', { class: 'field' }, h('label', {}, 'From'), h('input', { type: 'time', class: 'input', value: toHHMM(b.start) })),
    h('div', { class: 'field' }, h('label', {}, 'To'), h('input', { type: 'time', class: 'input', value: toHHMM(b.end) })),
    h('div', { class: 'field' }, h('label', {}, 'Label'), h('input', { class: 'input', value: b.label, placeholder: 'For example Jumu\'ah prayer' })),
    h('button', { type: 'button', class: 'btn btn-ghost btn-sm btn-ghost-danger blocked-remove', onclick: () => row.remove() }, 'Remove'));
  return row;
}
blockedRows.append(...s.blocked.map(blockedRow));

const guideline = h('table', { class: 'table' },
  h('thead', {}, h('tr', {}, h('th', { class: 'th-pad' }, 'Credit units'), h('th', { class: 'th-pad' }, 'Theory course'), h('th', { class: 'th-pad' }, 'Theory and practical'), h('th', { class: 'th-pad' }, 'Fully practical'))),
  h('tbody', {},
    h('tr', {}, h('td', {}, '1 unit'), h('td', {}, '1 hour'), h('td', {}, '1 hour'), h('td', {}, '3 hours')),
    h('tr', {}, h('td', {}, '2 units'), h('td', {}, '2 hours'), h('td', {}, '1 h lecture + 1 h practical'), h('td', {}, 'Set per course')),
    h('tr', {}, h('td', {}, '3 units'), h('td', {}, '3 hours'), h('td', {}, '2 h lecture + 1 h practical'), h('td', {}, 'Set per course'))));

const section = (title, desc, ...content) => h('section', { class: 'card settings-card' }, h('h2', {}, title), desc ? h('p', { class: 'muted' }, desc) : null, ...content);

setContent(main, 
  pageHeader('Settings', { sub: 'Rules the timetable checker follows. Changing them needs no code changes.' }),
  h('div', { class: 'note note-warn', style: 'margin-bottom: 24px' }, icon('warn'), h('p', {}, h('strong', {}, 'Sample values, to be confirmed by the faculty. '), 'The System Analysis (8.3) lists these as policy decisions the faculty still has to make.')),
  h('form', { class: 'stack-lg', novalidate: true, onsubmit: save },
    section('Teaching week', 'Which days and hours lectures can be scheduled in.',
      h('fieldset', { class: 'fieldset' }, h('legend', { class: 'label' }, 'Teaching days'), days),
      h('div', { class: 'form-row' },
        h('div', { class: 'field' }, h('label', { for: 'st-start' }, 'Day starts'), dayStart),
        h('div', { class: 'field' }, h('label', { for: 'st-end' }, 'Day ends'), dayEnd),
        h('div', { class: 'field' }, h('label', { for: 'st-step' }, 'Grid step'), step))),
    section('Blocked periods', 'Times when no lecture should be scheduled. Sessions here get a warning, not a block.',
      blockedRows, h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onclick: () => blockedRows.append(blockedRow()) }, icon('plus'), 'Add blocked period')),
    section('Credit-unit guideline', 'Suggested weekly hours for a new course (analysis 8.1). Each course can be changed on its own in Records > Courses.', h('div', { class: 'table-wrap' }, guideline)),
    section('Email', null,
      h('div', { class: 'form-row' },
        h('div', { class: 'field' }, h('label', { for: 'st-r1' }, 'First reminder (minutes before)'), r30),
        h('div', { class: 'field' }, h('label', { for: 'st-r2' }, 'Second reminder (minutes before)'), r10),
        h('div', { class: 'field' }, h('label', { for: 'st-domain' }, 'Official email domain'), domain, h('span', { class: 'hint' }, 'Lecturers must register with an address ending in this.'))),
      h('div', { class: 'field' }, h('label', { for: 'st-mode' }, 'Email mode'), mode, h('span', { class: 'hint' }, 'Keep Redirect while the system holds sample data, so no real person is emailed.')),
      demo),
    h('div', { class: 'form-actions' }, h('button', { type: 'submit', class: 'btn btn-primary btn-lg' }, 'Save settings'))));

/** Collect every value and save. */
async function save(e) {
  e.preventDefault();
  const checked = [...days.querySelectorAll('input:checked')].map((i) => Number(i.value));
  const start = toMinutes(dayStart.value); const end = toMinutes(dayEnd.value);
  if (!checked.length) { toast('Choose at least one teaching day.', 'error'); return; }
  if (end <= start) { toast('The day must end after it starts.', 'error'); return; }
  const blocked = [...blockedRows.querySelectorAll('.blocked-row')].map((row) => {
    const [d, from, to, label] = row.querySelectorAll('select, input');
    return { day: Number(d.value), start: toMinutes(from.value), end: toMinutes(to.value), label: label.value.trim() || 'Blocked' };
  });
  if (blocked.some((b) => b.end <= b.start)) { toast('Each blocked period must end after it starts.', 'error'); return; }
  await api.put('/api/settings', {
    teachingDays: checked.filter((d) => d !== 6), saturdayEnabled: checked.includes(6), dayStart: start, dayEnd: end, step: Number(step.value),
    blocked, reminderOffsets: [Number(r30.value), Number(r10.value)], emailDomain: domain.value.trim(), emailMode: mode.value,
    demoAccounts: demo.querySelector('input').checked,
  });
  toast('Settings saved');
}
