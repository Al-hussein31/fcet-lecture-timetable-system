/**
 * public-timetable.js
 *
 * What it does: the public timetable page (index.html). No sign-in needed.
 *   1. Loads the published version's details (term, version number, programmes, rooms, lecturers).
 *   2. Lets the viewer choose what to see: a programme and level (default), a room, or a lecturer.
 *      The choice is kept in the page address, so a link can be shared ("?programme=SEN&level=300"),
 *      and remembered for the next visit on this device.
 *   3. Shows the week grid on wide screens, or one day at a time on phones.
 *   4. Clicking a lecture shows its details, with a link to report a problem about it.
 *   5. "Print or save as PDF" uses print.css to produce a clean one-page week.
 *
 * Used by: index.html
 * Implements: FR-22, FR-23 (published timetable, no login), FR-29 (student problem reports,
 * decided as option B with Hussein), NFR-06 (only published data is shown), NFR-10 (phones).
 */
import { api } from '../api.js';
import { renderLayout } from '../layout.js';
import { h, icon, modal, toast, formatDateTime, setContent } from '../ui.js';
import { renderWeekGrid, renderDayList } from '../week-grid.js';
import { DAY_NAMES, DAY_SHORT, formatRange, lagosNow } from '../shared/time.js';

const STORE_KEY = 'lts.public.view';
const PHONE = window.matchMedia('(max-width: 720px)');

renderLayout({ area: 'public', active: 'timetable', user: await api.user() });
const main = document.getElementById('main');
const meta = await api.get('/api/public/meta');
const now = lagosNow();
const publication = meta.version
  ? `Published version ${meta.version.no}, ${formatDateTime(meta.version.publishedAt).split(',')[0]}.`
  : 'No timetable has been published yet.';

/* ------------------------------------------------------------ the viewer's choice */

/** Read the view from the address bar, else from the last visit, else CMP 100L. */
function initialView() {
  const q = new URLSearchParams(location.search);
  if (q.get('room')) return { by: 'room', room: q.get('room') };
  if (q.get('lecturer')) return { by: 'lecturer', lecturer: q.get('lecturer') };
  if (q.get('programme')) return { by: 'programme', programme: q.get('programme'), level: Number(q.get('level')) || 100 };
  try { const saved = JSON.parse(localStorage.getItem(STORE_KEY)); if (saved?.by) return saved; } catch { /* storage blocked */ }
  return { by: 'programme', programme: 'CMP', level: 100 };
}
/**
 * Keep only views that exist. A mistyped or outdated link (unknown programme, level, room or
 * lecturer) falls back to the first programme at 100 level instead of breaking the page.
 */
function validView(v) {
  const ok = (v.by === 'programme' && meta.programmes.some((p) => p.code === v.programme) && meta.levels.includes(Number(v.level)))
    || (v.by === 'room' && meta.rooms.some((r) => r.id === v.room))
    || (v.by === 'lecturer' && meta.lecturers.some((l) => l.id === v.lecturer));
  return ok ? { ...v, level: Number(v.level) || v.level } : { by: 'programme', programme: meta.programmes[0]?.code ?? '', level: 100 };
}
let view = validView(initialView());
// On phones, start on today (or Monday at the weekend).
let phoneDay = now.day <= 6 ? now.day : meta.settings.teachingDays[0];   // today, or Monday on Sunday

/** Save the view in the address bar (shareable) and on this device. */
function saveView() {
  const q = view.by === 'programme' ? `?programme=${view.programme}&level=${view.level}` : view.by === 'room' ? `?room=${view.room}` : `?lecturer=${view.lecturer}`;
  history.replaceState(null, '', q);
  try { localStorage.setItem(STORE_KEY, JSON.stringify(view)); } catch { /* storage blocked */ }
}

/** The API path for the current view. */
function viewPath() {
  if (view.by === 'room') return `/api/public/timetable?room=${encodeURIComponent(view.room)}`;
  if (view.by === 'lecturer') return `/api/public/timetable?lecturer=${encodeURIComponent(view.lecturer)}`;
  return `/api/public/timetable?programme=${view.programme}&level=${view.level}`;
}

/** A readable title for what is being shown, for example "Software Engineering, 300 level". */
function viewTitle() {
  if (view.by === 'room') return meta.rooms.find((r) => r.id === view.room)?.name ?? 'Room';
  if (view.by === 'lecturer') return meta.lecturers.find((l) => l.id === view.lecturer)?.name ?? 'Lecturer';
  const p = meta.programmes.find((x) => x.code === view.programme);
  return p ? `${p.name}, ${view.level} level` : 'Programme timetable';
}

/* ------------------------------------------------------------ page structure */

const subtitle = h('p', { class: 'page-sub' },
  [meta.term?.name, publication].filter(Boolean).join(' '));

const head = h('div', { class: 'page-head pt-head' },
  h('div', { class: 'page-head-text' }, h('h1', {}, 'Faculty timetable'), subtitle),
  h('div', { class: 'page-actions no-print' },
    h('button', { type: 'button', class: 'btn btn-secondary', onclick: () => window.print() }, icon('print'), 'Print or save as PDF'),
    meta.programmes.length ? h('button', { type: 'button', class: 'btn btn-secondary', onclick: () => openReportForm() }, icon('flag'), 'Report a problem') : null));

const viewSwitch = h('div', { class: 'segmented', role: 'group', 'aria-label': 'View timetable by' });
const filters = h('div', { class: 'pt-filters filters' });
const heading = h('h2', { class: 'pt-title' });
const printTitle = h('div', { class: 'print-only pt-print-title' });
const dayPicker = h('div', { class: 'segmented pt-days', role: 'group', 'aria-label': 'Day' });
const results = h('div', { class: 'pt-results' });

setContent(main, head,
  h('section', { class: 'pt-controls no-print', 'aria-label': 'Choose a timetable' }, viewSwitch, filters),
  printTitle, heading, dayPicker, results);

/* ------------------------------------------------------------ controls */

/** The three "view by" buttons. */
function drawViewSwitch() {
  const options = [['programme', 'Programme']];
  if (meta.rooms.length) options.push(['room', 'Room']);
  if (meta.lecturers.length) options.push(['lecturer', 'Lecturer']);
  setContent(viewSwitch, ...options.map(([key, label]) =>
    h('button', { type: 'button', 'aria-pressed': String(view.by === key), onclick: () => {
      if (view.by === key) return;
      view = key === 'room' ? { by: 'room', room: meta.rooms[0].id }
        : key === 'lecturer' ? { by: 'lecturer', lecturer: meta.lecturers[0].id }
          : validView({ by: 'programme', programme: 'CMP', level: 100 });
      refresh();
    } }, label)));
}

/** Programme "line" buttons and level buttons, or a room / lecturer dropdown. */
function drawFilters() {
  if (view.by === 'programme') {
    setContent(filters, 
      h('div', { class: 'pt-lines', role: 'group', 'aria-label': 'Programme' },
        meta.programmes.map((p) => h('button', {
          type: 'button', class: `pt-line prog-${p.code.toLowerCase()}`, 'aria-pressed': String(view.programme === p.code),
          onclick: () => { view.programme = p.code; refresh(); },
        }, h('span', { class: 'pt-line-code' }, p.code), h('span', { class: 'pt-line-name' }, p.name)))),
      h('div', { class: 'segmented', role: 'group', 'aria-label': 'Level' },
        meta.levels.map((lv) => h('button', { type: 'button', 'aria-pressed': String(view.level === lv), onclick: () => { view.level = lv; refresh(); } }, `${lv}L`))));
    return;
  }
  const list = view.by === 'room' ? meta.rooms : meta.lecturers;
  const current = view.by === 'room' ? view.room : view.lecturer;
  const id = `pt-${view.by}`;
  setContent(filters, h('div', { class: 'field pt-select' },
    h('label', { for: id }, view.by === 'room' ? 'Room' : 'Lecturer'),
    h('select', { id, class: 'select', onchange: (e) => { view[view.by] = e.target.value; refresh(); } },
      list.map((x) => h('option', { value: x.id, selected: x.id === current }, x.name)))));
}

/** Day buttons for the phone view. */
function drawDayPicker() {
  // Teaching days, plus any other day that has lectures (for example Saturday make-up classes).
  const days = [...new Set([...meta.settings.teachingDays, ...sessions.map((s) => s.day)])].sort((a, b) => a - b);
  if (!days.includes(phoneDay)) phoneDay = days[0];
  setContent(dayPicker, ...days.map((d) =>
    h('button', { type: 'button', 'aria-pressed': String(phoneDay === d), onclick: () => { phoneDay = d; drawResults(); drawDayPicker(); } },
      DAY_SHORT[d], now.day === d ? h('span', { class: 'visually-hidden' }, ' (today)') : null)));
}

/* ------------------------------------------------------------ results */

let sessions = [];

/** Draw the grid (wide screens) or the day list (phones). */
function drawResults() {
  const empty = !meta.version ? publication : view.by === 'lecturer'
    ? 'This lecturer has no lectures in the published timetable.' : 'No lectures scheduled for this selection.';
  dayPicker.hidden = !PHONE.matches;
  if (PHONE.matches) {
    renderDayList(results, sessions, { day: phoneDay, onSessionClick: showDetails, emptyMessage: sessions.length ? `No lectures on ${DAY_NAMES[phoneDay]}.` : empty });
  } else {
    renderWeekGrid(results, sessions, {
      days: meta.settings.teachingDays, dayStart: meta.settings.dayStart, dayEnd: meta.settings.dayEnd, step: meta.settings.step,
      blocked: meta.settings.blocked, onSessionClick: showDetails, now, emptyMessage: empty,
      // In a room view, the third line shows who is in the room instead of the room's own name.
      label: view.by === 'room' ? (s) => s.groups.map((g) => g.label).join(', ') : undefined,
    });
  }
}

/** Reload after any change of view. */
async function refresh() {
  saveView();
  drawViewSwitch();
  drawFilters();
  heading.textContent = viewTitle();
  printTitle.textContent = `FCET lecture timetable: ${viewTitle()}. ${subtitle.textContent}`;
  results.setAttribute('aria-busy', 'true');
  ({ sessions } = await api.get(viewPath()));
  results.removeAttribute('aria-busy');
  drawDayPicker();
  drawResults();
}

PHONE.addEventListener('change', drawResults);
await refresh();

/* ------------------------------------------------------------ lecture details and reports */

/**
 * Show one lecture's details in a dialog.
 * @param {object} s Session
 */
function showDetails(s) {
  const expected = s.groups.reduce((n, g) => n + g.population, 0);
  modal({
    title: `${s.course.code} ${s.course.title}`,
    body: h('div', { class: 'stack' },
      h('dl', { class: 'dl-grid' },
        h('dt', {}, 'When'), h('dd', {}, `${DAY_NAMES[s.day]}, ${formatRange(s.start, s.end)}`),
        h('dt', {}, 'Type'), h('dd', {}, s.kind === 'practical' ? 'Practical (lab)' : 'Lecture'),
        h('dt', {}, 'Venue'), h('dd', {}, s.room.name, s.room.isExternal ? h('span', { class: 'muted' }, ' (shared university venue)') : null),
        h('dt', {}, 'Lecturer'), h('dd', {}, s.lecturer.name),
        h('dt', {}, 'Students'), h('dd', {}, `${s.groups.map((g) => g.label).join(', ')} (about ${expected})`),
        h('dt', {}, 'Credit units'), h('dd', {}, String(s.course.creditUnits))),
      s.isFixed ? h('div', { class: 'note note-crest' }, icon('info'), h('p', {}, 'This general course is run by another faculty, which sets its time.')) : null),
    actions: [
      { label: 'Report a problem with this lecture', kind: 'ghost', onClick: () => { setTimeout(() => openReportForm(s), 50); } },
      { label: 'Close', kind: 'secondary' },
    ],
  });
}

/**
 * The "Report a problem" form. Reports go to the timetable officer's issues inbox, marked
 * "Student report (unverified)" because students do not sign in.
 * @param {object} [s] the lecture the report is about, if any
 */
function openReportForm(s) {
  const prog = meta.programmes.find((p) => p.code === (view.by === 'programme' ? view.programme : 'CMP')) ?? meta.programmes[0];
  const error = h('p', { class: 'field-error', hidden: true });
  const form = h('form', { class: 'report-form', novalidate: true },
    s ? h('div', { class: 'note note-crest' }, icon('info'), h('p', {}, `About ${s.course.code}, ${DAY_NAMES[s.day]} ${formatRange(s.start, s.end)}, ${s.room.name}.`)) : null,
    h('div', { class: 'form-row' },
      h('div', { class: 'field' }, h('label', { for: 'rp-prog' }, 'Your programme'),
        h('select', { id: 'rp-prog', name: 'programmeId', class: 'select', required: true }, meta.programmes.map((p) => h('option', { value: p.id, selected: p.id === prog.id }, `${p.name} (${p.code})`)))),
      h('div', { class: 'field' }, h('label', { for: 'rp-level' }, 'Your level'),
        h('select', { id: 'rp-level', name: 'level', class: 'select', required: true }, meta.levels.map((lv) => h('option', { value: lv, selected: view.level === lv }, `${lv} level`))))),
    h('div', { class: 'field' }, h('label', { for: 'rp-name' }, 'Your name (optional)'), h('input', { id: 'rp-name', name: 'name', class: 'input', autocomplete: 'name' })),
    h('div', { class: 'field' }, h('label', { for: 'rp-msg' }, 'What is wrong?'),
      h('textarea', { id: 'rp-msg', name: 'message', class: 'textarea', required: true, placeholder: 'For example: CYB 305 is missing from Thursday, or two of our lectures are at the same time.' }),
      h('span', { class: 'hint' }, 'The timetable officer reads every report. Course reps can also report in person.')),
    error);

  modal({
    title: 'Report a problem',
    body: form,
    actions: [
      { label: 'Cancel', kind: 'ghost' },
      { label: 'Send report', kind: 'primary', onClick: async () => {
        const data = Object.fromEntries(new FormData(form).entries());
        if (!data.message.trim()) { error.hidden = false; setContent(error, icon('warn'), 'Describe the problem before sending.'); return false; }
        try {
          await api.post('/api/public/issues', { ...data, level: Number(data.level), entryId: s?.id ?? null });
          toast('Thanks. Your report was sent to the timetable officer.');
          return true;
        } catch (err) {
          error.hidden = false; setContent(error, icon('warn'), err.message);
          return false;
        }
      } },
    ],
  });
}
