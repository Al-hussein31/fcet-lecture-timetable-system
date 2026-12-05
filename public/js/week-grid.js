/**
 * week-grid.js
 *
 * What it does: draws a list of sessions as a weekly timetable, like a printed timetable sheet:
 * days across the top, times down the side, one coloured card per lecture.
 * On phones the same sessions can be drawn as a simple list for one day (renderDayList).
 *
 * The positioning maths:
 *   - Each grid row is one "step" (30 minutes) and is var(--row-h) tall (28px on screen).
 *   - A card's top    = (start - dayStart) / step  rows
 *   - A card's height = (end - start)      / step  rows
 *   - Cards that overlap (clashes) share the column in lanes, worked out by layoutDay().
 *
 * Used by: the public timetable, the lecturer timetable, the editor and the committee review.
 * Implements: FR-12, FR-23 (viewing), FR-15 to FR-17 (clashes shown with icon and text), NFR-01, NFR-10.
 */
import { layoutDay } from './shared/grid-layout.js';
import { toHHMM, DAY_NAMES, DAY_SHORT, formatRange } from './shared/time.js';

/*
 * Card positions are written as multiples of the CSS variable --row-h (28px on screen, set in
 * grid.css), so print.css can shrink the rows and every card follows.
 */
/** CSS length for `n` grid rows, for example rows(2.5) is "calc(var(--row-h) * 2.5)". */
const rows = (n) => `calc(var(--row-h) * ${n})`;

/** Small warning triangle icon, so a clash is never shown by colour alone. */
const ICON_WARN = '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path fill="currentColor" d="M8 1.5 15 14H1L8 1.5Zm-.75 4.5v4h1.5V6h-1.5Zm0 5.25v1.5h1.5v-1.5h-1.5Z"/></svg>';

/**
 * Create an element with a class and optional text, in one line.
 * @param {string} tag
 * @param {string} [className]
 * @param {string} [text]
 * @returns {HTMLElement}
 */
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

/**
 * The full description of a session, used for the tooltip and for screen readers.
 * @param {object} s Session
 * @returns {string}
 */
export function describeSession(s) {
  const groups = s.groups.map((g) => g.label).join(', ');
  const kind = s.kind === 'practical' ? 'Practical' : 'Lecture';
  return `${s.course.code} ${s.course.title}. ${kind}, ${DAY_NAMES[s.day]} ${formatRange(s.start, s.end)}. ` +
    `${s.room.name}. ${s.lecturer.name}. ${groups}.`;
}

/**
 * Build one session card.
 * @param {object} s Session
 * @param {{clash:boolean, warn:boolean, label?:Function, onClick?:Function}} o
 * @returns {HTMLElement}
 */
function sessionCard(s, o) {
  const card = el(o.onClick ? 'button' : 'div', `wg-card prog-${s.programme.toLowerCase()}`);
  if (o.onClick) { card.type = 'button'; card.addEventListener('click', () => o.onClick(s)); }
  if (s.kind === 'practical') card.classList.add('is-practical');
  if (o.clash) card.classList.add('is-clash');
  else if (o.warn) card.classList.add('is-warn');

  const full = describeSession(s);
  card.title = full;
  card.setAttribute('aria-label', (o.clash ? 'Clash. ' : o.warn ? 'Needs checking. ' : '') + full);

  const top = el('span', 'wg-card-top');
  top.append(el('span', 'wg-code', s.course.code));
  if (o.clash) { const f = el('span', 'wg-flag'); f.innerHTML = `${ICON_WARN}Clash`; top.append(f); }
  else if (o.warn) { const f = el('span', 'wg-flag'); f.innerHTML = `${ICON_WARN}Check`; top.append(f); }
  else if (s.kind === 'practical') top.append(el('span', 'wg-kind', 'Lab'));
  card.append(top);

  card.append(el('span', 'wg-title', s.course.title));
  card.append(el('span', 'wg-meta', o.label ? o.label(s) : s.room.name));
  card.append(el('span', 'wg-meta wg-meta-2', s.lecturer.name));
  return card;
}

/**
 * Let a card be dragged to another day or time (timetable editor only). Uses pointer events,
 * so a mouse, a pen and a finger all work. A press that moves less than 6 pixels is still a
 * normal click (which opens the session), so dragging never gets in the way of clicking.
 * Keyboard users move a session with the Edit dialog instead.
 * @param {HTMLElement} card
 * @param {object} s the Session
 * @param {{dayStart:number, step:number, rowCount:number, onMove:Function}} o
 */
function makeDraggable(card, s, o) {
  let drag = null;
  card.classList.add('is-draggable');
  card.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0) return;
    const r = card.getBoundingClientRect();
    drag = { x: ev.clientX, y: ev.clientY, offsetY: ev.clientY - r.top, moving: false };
    card.setPointerCapture(ev.pointerId);
  });
  card.addEventListener('pointermove', (ev) => {
    if (!drag) return;
    const dx = ev.clientX - drag.x;
    const dy = ev.clientY - drag.y;
    if (!drag.moving && Math.hypot(dx, dy) < 6) return;
    drag.moving = true;
    card.classList.add('is-dragging');
    card.style.transform = `translate(${dx}px, ${dy}px)`;
  });
  const end = (ev, cancelled) => {
    if (!drag) return;
    const d = drag;
    drag = null;
    card.classList.remove('is-dragging');
    card.style.transform = '';
    if (!d.moving || cancelled) return;
    // Stop the click that follows a drag from opening the session.
    card.addEventListener('click', (e) => { e.stopPropagation(); e.preventDefault(); }, { capture: true, once: true });
    // Which day column is under the pointer? Look past the card itself.
    card.style.pointerEvents = 'none';
    const col = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.wg-col');
    card.style.pointerEvents = '';
    if (!col) return;
    const box = col.getBoundingClientRect();
    const rowPx = box.height / o.rowCount;
    const minutes = o.dayStart + ((ev.clientY - d.offsetY - box.top) / rowPx) * o.step;
    o.onMove(s, Number(col.dataset.day), minutes);
  };
  card.addEventListener('pointerup', (ev) => end(ev, false));
  card.addEventListener('pointercancel', (ev) => end(ev, true));
}

/**
 * Draw sessions as a week grid inside `container` (replaces its contents).
 *
 * @param {HTMLElement} container
 * @param {object[]} sessions Session[]
 * @param {object} opts
 * @param {number[]} opts.days days to show, for example [1,2,3,4,5]. Saturday is added automatically if a session falls on it.
 * @param {number} opts.dayStart first time shown, minutes (480 = 08:00)
 * @param {number} opts.dayEnd last time shown, minutes (1080 = 18:00)
 * @param {number} opts.step minutes per row (30)
 * @param {{day,start,end,label}[]} [opts.blocked] shaded times such as the Friday prayer block
 * @param {Set<string>} [opts.clashIds] ids of sessions in a hard clash (shown red with "Clash")
 * @param {Set<string>} [opts.warnIds] ids of sessions with a warning (shown amber with "Check")
 * @param {(day:number, minutes:number) => void} [opts.onSlotClick] called when an empty slot is clicked
 * @param {(s:object) => void} [opts.onSessionClick] called when a card is clicked
 * @param {(s:object, day:number, minutes:number) => void} [opts.onMove] if given, cards can be dragged;
 *        called with the day column and the time where the card's top edge was dropped
 * @param {(s:object) => string} [opts.label] what the third line of a card says (default: room name)
 * @param {string} [opts.emptyMessage]
 * @param {{day:number, minutes:number}} [opts.now] if given, today's column is tinted and a line marks the current time
 */
export function renderWeekGrid(container, sessions, opts) {
  const { dayStart, dayEnd, step } = opts;
  const clashIds = opts.clashIds || new Set();
  const warnIds = opts.warnIds || new Set();
  const days = [...opts.days];
  if (sessions.some((s) => s.day === 6) && !days.includes(6)) days.push(6); // show Saturday only if used
  const rowCount = (dayEnd - dayStart) / step;

  container.replaceChildren();
  const scroll = el('div', 'wg-scroll');
  const grid = el('div', 'wg');
  grid.style.setProperty('--days', days.length);
  grid.style.setProperty('--rows', rowCount);
  grid.setAttribute('role', 'region');
  grid.setAttribute('aria-label', 'Weekly timetable');

  // Header row: an empty corner, then one heading per day.
  grid.append(el('div', 'wg-corner'));
  for (const d of days) {
    const h = el('div', `wg-dayhead${opts.now?.day === d ? ' is-today' : ''}`);
    h.append(el('span', 'wg-dayhead-long', DAY_NAMES[d]), el('span', 'wg-dayhead-short', DAY_SHORT[d]));
    grid.append(h);
  }

  // Time column: a label on every full hour.
  const times = el('div', 'wg-times');
  for (let m = dayStart; m < dayEnd; m += step) {
    const t = el('div', 'wg-time', m % 60 === 0 ? toHHMM(m) : '');
    times.append(t);
  }
  grid.append(times);

  // One column per day.
  for (const d of days) {
    const col = el('div', `wg-col${opts.now?.day === d ? ' is-today' : ''}`);
    col.dataset.day = d;

    // The "now" line: only on today's column and only during the teaching day.
    if (opts.now?.day === d && opts.now.minutes >= dayStart && opts.now.minutes < dayEnd) {
      const line = el('div', 'wg-now');
      line.style.top = rows((opts.now.minutes - dayStart) / step);
      line.append(el('span', 'wg-now-label', toHHMM(opts.now.minutes)));
      col.append(line);
    }

    for (const b of (opts.blocked || []).filter((x) => x.day === d)) {
      const band = el('div', 'wg-blocked');
      band.style.top = rows((b.start - dayStart) / step);
      band.style.height = rows((b.end - b.start) / step);
      band.append(el('span', 'wg-blocked-label', b.label));
      col.append(band);
    }

    if (opts.onSlotClick) {
      col.classList.add('is-editable');
      col.addEventListener('click', (ev) => {
        if (ev.target !== col) return;                    // clicks on cards are handled by the card
        const y = ev.clientY - col.getBoundingClientRect().top;
        const rowPx = col.getBoundingClientRect().height / rowCount;   // real row height, whatever the CSS says
        const minutes = dayStart + Math.floor(y / rowPx) * step;
        opts.onSlotClick(d, minutes);
      });
    }

    for (const { session: s, lane, lanes } of layoutDay(sessions.filter((x) => x.day === d))) {
      const card = sessionCard(s, { clash: clashIds.has(s.id), warn: warnIds.has(s.id), label: opts.label, onClick: opts.onSessionClick });
      card.style.top = rows((s.start - dayStart) / step);
      card.style.height = `calc(${rows((s.end - s.start) / step)} - 2px)`;
      card.style.left = `calc(${(lane / lanes) * 100}% + 2px)`;
      card.style.width = `calc(${100 / lanes}% - 4px)`;
      card.dataset.id = s.id;
      if ((s.end - s.start) <= 60) card.classList.add('is-short');
      if (opts.onMove && !s.isFixed) makeDraggable(card, s, { dayStart, step, rowCount, onMove: opts.onMove });
      col.append(card);
    }
    grid.append(col);
  }

  scroll.append(grid);
  // An empty week says so ABOVE the grid, where it is seen without scrolling.
  if (!sessions.length) container.append(el('p', 'wg-empty', opts.emptyMessage || 'No lectures this week for this selection.'));
  container.append(scroll);
}

/**
 * Draw one day's sessions as a simple list (used on phones instead of the grid).
 * @param {HTMLElement} container
 * @param {object[]} sessions Session[] (any days; only `opts.day` is shown)
 * @param {{day:number, clashIds?:Set<string>, warnIds?:Set<string>, onSessionClick?:Function, emptyMessage?:string}} opts
 */
export function renderDayList(container, sessions, opts) {
  const list = sessions.filter((s) => s.day === opts.day).sort((a, b) => a.start - b.start);
  container.replaceChildren();
  if (!list.length) {
    container.append(el('p', 'wg-empty', opts.emptyMessage || `No lectures on ${DAY_NAMES[opts.day]}.`));
    return;
  }
  const ol = el('ol', 'dl');
  for (const s of list) {
    const li = el('li', 'dl-item');
    const when = el('div', 'dl-when');
    when.append(el('span', 'dl-start', toHHMM(s.start)), el('span', 'dl-end', toHHMM(s.end)));
    const card = sessionCard(s, {
      clash: opts.clashIds?.has(s.id), warn: opts.warnIds?.has(s.id), onClick: opts.onSessionClick,
      label: (x) => `${x.room.name}, ${x.groups.map((g) => g.label).join(', ')}`,
    });
    card.classList.add('dl-card');
    li.append(when, card);
    ol.append(li);
  }
  container.append(ol);
}
