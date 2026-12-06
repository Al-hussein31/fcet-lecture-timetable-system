/**
 * my-timetable.js
 *
 * What it does: a lecturer's own page after signing in.
 *   - A "next lecture" card with a countdown, so the lecturer knows where to be.
 *   - Today's lectures as a short list.
 *   - The full teaching week as a grid (only this lecturer's sessions, FR-24).
 *   - The courses allocated to them (FR-25).
 *
 * Demo: "?at=2026-12-07T09:35" pretends it is that Lagos time, to show the countdown.
 *
 * Used by: lecturer/my-timetable.html
 * Implements: FR-24, FR-25, supports FR-26 (the same reminder times are shown), NFR-06.
 */
import { api } from '../api.js';
import { renderLayout, pageHeader } from '../layout.js';
import { h, icon, setContent } from '../ui.js';
import { renderWeekGrid, renderDayList } from '../week-grid.js';
import { lagosNow, formatRange, toHHMM, DAY_NAMES, parseLagosTime } from '../shared/time.js';
import { nextLecture } from '../shared/next-lecture.js';

const user = await api.requireUser('lecturer');
renderLayout({ area: 'lecturer', active: 'my-timetable', user });
const main = document.getElementById('main');

// "?at=" pretends it is that Lagos time (demo); an invalid value falls back to the real clock.
const now = lagosNow(parseLagosTime(new URLSearchParams(location.search).get('at')) ?? new Date());
const [{ lecturer, courses, sessions }, meta] = await Promise.all([api.get('/api/me/timetable'), api.get('/api/public/meta')]);

/** "Good morning" / "Good afternoon" / "Good evening" by Lagos time. */
const greeting = now.minutes < 720 ? 'Good morning' : now.minutes < 1020 ? 'Good afternoon' : 'Good evening';

/** Describe how far away a lecture is, in plain words. */
function whenText(n) {
  if (n.inProgress) return `Happening now, until ${toHHMM(n.session.end)}`;
  if (n.minutesUntil < 60) return `Starts in ${n.minutesUntil} minutes`;
  if (n.session.day === now.day) return `Today at ${toHHMM(n.session.start)}`;
  if (n.session.day === (now.day % 7) + 1) return `Tomorrow at ${toHHMM(n.session.start)}`;
  return `${DAY_NAMES[n.session.day]} at ${toHHMM(n.session.start)}`;
}

const next = nextLecture(sessions, now);
const nextCard = next
  ? h('section', { class: `next-card${next.inProgress ? ' is-now' : next.minutesUntil <= 30 ? ' is-soon' : ''}`, 'aria-labelledby': 'next-title' },
    h('p', { class: 'next-when', id: 'next-title' }, whenText(next)),
    h('p', { class: 'next-course' }, h('span', { class: 'mono' }, next.session.course.code), ' ', next.session.course.title),
    h('dl', { class: 'next-facts' },
      h('div', {}, h('dt', {}, 'Venue'), h('dd', {}, next.session.room.name)),
      h('div', {}, h('dt', {}, 'Time'), h('dd', {}, `${DAY_NAMES[next.session.day]}, ${formatRange(next.session.start, next.session.end)}`)),
      h('div', {}, h('dt', {}, 'Students'), h('dd', {}, next.session.groups.map((g) => g.label).join(', ')))),
    h('p', { class: 'next-reminder' }, icon('mail'), 'Email reminders arrive 30 and 10 minutes before each lecture.'))
  : h('section', { class: 'next-card' }, h('p', { class: 'next-when' }, 'No lectures in the published timetable'), h('p', { class: 'muted' }, 'If you expected lectures here, report an issue to the timetable officer.'));

const today = sessions.filter((s) => s.day === now.day);
const todayHost = h('div');
if (today.length) renderDayList(todayHost, sessions, { day: now.day });
else todayHost.append(h('p', { class: 'empty' }, now.day > 5 ? 'No lectures today. Enjoy the weekend.' : 'No lectures today.'));

const gridHost = h('div');

setContent(main, 
  pageHeader(`${greeting}, ${lecturer.name}`, {
    sub: meta.version ? `${lecturer.department}. ${sessions.length} teaching sessions a week in the published timetable (version ${meta.version.no}).`
      : `${lecturer.department}. No timetable has been published yet.`,
    actions: [h('button', { type: 'button', class: 'btn btn-secondary no-print', onclick: () => window.print() }, icon('print'), 'Print my week')],
  }),
  h('div', { class: 'lec-top' },
    nextCard,
    h('section', { class: 'card', 'aria-labelledby': 'today-title' }, h('h2', { id: 'today-title' }, `Today, ${DAY_NAMES[now.day]}`), todayHost)),
  h('section', { class: 'lec-week', 'aria-labelledby': 'week-title' }, h('h2', { id: 'week-title' }, 'My teaching week'), gridHost),
  h('section', { class: 'card', 'aria-labelledby': 'courses-title' },
    h('h2', { id: 'courses-title' }, 'My courses this term'),
    courses.length
      ? h('ul', { class: 'course-list' }, courses.map((c) => h('li', {}, h('span', { class: 'mono course-code' }, c.code), h('span', {}, c.title), h('span', { class: 'muted text-sm' }, `${c.creditUnits} units, ${c.sessionType}`))))
      : h('p', { class: 'muted' }, 'No courses allocated to you this term.')));

renderWeekGrid(gridHost, sessions, {
  days: meta.settings.teachingDays, dayStart: meta.settings.dayStart, dayEnd: meta.settings.dayEnd, step: meta.settings.step,
  blocked: meta.settings.blocked, now, label: (s) => `${s.room.name}, ${s.groups.map((g) => g.label).join(', ')}`,
  emptyMessage: 'You have no lectures in the published timetable.',
});
