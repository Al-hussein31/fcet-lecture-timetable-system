/**
 * board.js
 *
 * What it does: the "Now and next" lobby board (board.html).
 *   - A big Lagos-time clock and today's date.
 *   - One row per room: what is on now (course, title, groups, until when) and what is next.
 *   - Course codes are drawn as split-flap tiles, like an airport departures board. When a
 *     room's lecture changes, its tiles flip (skipped for people who prefer less motion).
 *   - Refreshes the data every minute and the clock every second.
 *   - Outside teaching hours it says when the next lecture is.
 *
 * Demo: "?at=2026-12-07T10:15" freezes the board at that Lagos time.
 *
 * Used by: board.html
 * Implements: FR-22, FR-23 (published timetable visible to everyone), NFR-10.
 */
import { api } from '../api.js';
import { boardRows } from '../shared/board.js';
import { lagosNow, toHHMM, DAY_NAMES, parseLagosTime } from '../shared/time.js';
import { h, setContent } from '../ui.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// "?at=2026-12-07T10:15" freezes the board at that Lagos time; anything invalid is ignored.
const frozen = parseLagosTime(new URLSearchParams(location.search).get('at'));
const nowDate = () => frozen ?? new Date();

const main = document.getElementById('main');
const clock = h('div', { class: 'bd-clock', 'aria-label': 'Time now' });
const date = h('div', { class: 'bd-date' });
const rowsHost = h('div', { class: 'bd-rows', role: 'table', 'aria-label': 'Lectures now and next, by room' });
const footnote = h('p', { class: 'bd-foot' });

main.append(
  h('header', { class: 'bd-head' },
    h('div', { class: 'bd-brand' },
      h('img', { src: '/img/crest-64.png', alt: 'Al-Hikmah University crest', width: '52', height: '47' }),
      h('div', {}, h('h1', { class: 'bd-title' }, 'Now and next'), h('p', { class: 'bd-sub' }, 'Faculty of Computing Engineering and Technology'))),
    h('div', { class: 'bd-time' }, clock, date)),
  rowsHost,
  footnote);

/**
 * Split-flap tiles for a short code like "CMP 301": one tile per character.
 * @param {string} text
 * @returns {HTMLElement}
 */
function flaps(text) {
  return h('span', { class: 'flaps', 'aria-label': text }, [...text].map((ch) => h('span', { class: `flap${ch === ' ' ? ' flap-gap' : ''}`, 'aria-hidden': 'true' }, ch)));
}

/** Remember what each room showed, so only rooms that changed flip. */
const lastShown = new Map();

/** Update the clock and date. */
function tick() {
  const n = lagosNow(nowDate());
  const [y, m, d] = n.isoDate.split('-').map(Number);
  clock.textContent = toHHMM(n.minutes);
  date.textContent = `${DAY_NAMES[n.day]} ${d} ${MONTHS[m - 1]} ${y}`;
}

/** Load the published timetable and draw every room's row. */
async function refresh() {
  const { rooms, sessions } = await api.get('/api/public/board');
  const n = lagosNow(nowDate());
  const rows = boardRows(rooms, sessions, n);

  // The column headings live inside the table, so screen readers pair each cell with its heading.
  const headRow = h('div', { class: 'bd-colheads', role: 'row' }, ['Room', 'Now', 'Until', 'Next'].map((t) => h('span', { role: 'columnheader' }, t)));
  setContent(rowsHost, headRow, ...rows.map(({ room, current, next }) => {
    const key = current?.id ?? 'free';
    const changed = lastShown.has(room.id) && lastShown.get(room.id) !== key;
    lastShown.set(room.id, key);
    return h('div', { class: `bd-row${current ? ' is-busy' : ''}${changed ? ' is-changed' : ''}`, role: 'row' },
      h('span', { class: 'bd-room', role: 'cell' }, room.name, room.type === 'lab' ? h('span', { class: 'bd-tag' }, 'Lab') : null),
      h('span', { class: 'bd-now', role: 'cell' }, current
        ? [flaps(current.course.code), h('span', { class: 'bd-course' }, h('span', { class: 'bd-course-title' }, current.course.title), h('span', { class: 'bd-groups' }, `${current.groups.map((g) => g.label).join(', ')}. ${current.lecturer.name}`))]
        : h('span', { class: 'bd-free' }, 'Free')),
      h('span', { class: 'bd-until', role: 'cell' }, current ? [h('span', { class: 'bd-label' }, 'Until '), toHHMM(current.end)] : ''),
      h('span', { class: 'bd-next', role: 'cell' }, next ? [h('span', { class: 'bd-label' }, 'Next'), h('span', { class: 'bd-next-time' }, toHHMM(next.start)), h('span', { class: 'bd-next-code' }, next.course.code)] : h('span', { class: 'bd-dim' }, 'Nothing more today')));
  }));

  // Nothing on and nothing next anywhere: say when teaching starts again.
  const anything = rows.some((r) => r.current || r.next);
  if (!anything) {
    const upcoming = [1, 2, 3, 4, 5, 6, 7].map((k) => ((n.day - 1 + k) % 7) + 1)
      .map((day) => ({ day, first: sessions.filter((s) => s.day === day).sort((a, b) => a.start - b.start)[0] }))
      .find((x) => x.first);
    footnote.className = 'bd-foot bd-message';
    footnote.textContent = upcoming ? `No lectures right now. Next teaching day: ${DAY_NAMES[upcoming.day]} ${toHHMM(upcoming.first.start)}.` : 'No lectures right now.';
  } else {
    footnote.className = 'bd-foot';
    footnote.textContent = `Published timetable. Updated ${toHHMM(n.minutes)}. Changes appear here automatically.`;
  }
}

tick();
await refresh();
if (!frozen) {
  setInterval(tick, 1000);
  setInterval(refresh, 60 * 1000);
}
