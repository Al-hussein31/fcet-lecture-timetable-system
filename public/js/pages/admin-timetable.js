/**
 * admin-timetable.js
 *
 * What it does: the timetable editor, where the officer builds a draft timetable.
 *
 *   Left:  the week grid for one student group, one room or one lecturer.
 *   Right: a problems panel with three tabs:
 *          Clashes      (hard problems: block saving and submission)
 *          Warnings     (room too small, practical in a hall, blocked time, ...)
 *          Unscheduled  (courses not yet given all their hours, FR-18)
 *          Clicking a problem switches to the view that shows it and highlights the cards.
 *
 *   Click an empty slot to add a session. The form suggests the groups, lecturer and length
 *   from the course, and ranks the rooms (free, big enough, right type, own department first).
 *   The officer always makes the final choice (analysis objective 3).
 *   Click a session to see, edit or delete it.
 *
 * Only drafts can be changed. Published, submitted or rejected versions open read-only, with a
 * button to create a revision.
 *
 * Used by: admin/timetable.html (?version=v3, #clashes / #warnings / #unscheduled)
 * Implements: FR-10 to FR-18, FR-21 (no editing outside drafts), NFR-01, NFR-09.
 */
import { api } from '../api.js';
import { renderLayout, pageHeader } from '../layout.js';
import { h, icon, icons, badge, modal, toast, confirmBox, plural, statusLabel, setContent } from '../ui.js';
import { renderWeekGrid } from '../week-grid.js';
import { rankRooms } from '../shared/rooms.js';
import { checkSessions } from '../shared/clash.js';
import { moveSession } from '../shared/move.js';
import { DAY_NAMES, DAY_SHORT, toHHMM, formatRange } from '../shared/time.js';

const user = await api.requireUser('officer', 'admin', 'hod');
renderLayout({ area: 'staff', active: 'timetable', user });
const main = document.getElementById('main');
const canEdit = user.role === 'officer' || user.role === 'admin';

/* ------------------------------------------------------------ data */

const [versions, meta, courses, lecturers, rooms, groups, allocations] = await Promise.all([
  api.get('/api/versions'), api.get('/api/public/meta'), api.get('/api/courses'), api.get('/api/lecturers'),
  api.get('/api/rooms'), api.get('/api/groups'), api.get('/api/allocations'),
]);
const S = meta.settings;
const byId = (list) => Object.fromEntries(list.map((x) => [x.id, x]));
const COURSES = byId(courses); const GROUPS = byId(groups); const ROOMS = byId(rooms); const LECTURERS = byId(lecturers);

const params = new URLSearchParams(location.search);
// Open the version in the address if it exists, otherwise the current draft (or the newest version).
const fallbackVersion = (versions.find((v) => v.status === 'draft') ?? versions[0])?.id;
let versionId = versions.some((v) => v.id === params.get('version')) ? params.get('version') : fallbackVersion;
let version; let sessions = []; let check = { hard: [], warnings: [], coverage: [] };

/** What the grid shows: one group, one room or one lecturer. */
let view = { by: 'group', id: groups[0]?.id };
let tab = ['clashes', 'warnings', 'unscheduled'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'clashes';

/** Load the version, its sessions and its check result. */
async function load() {
  const [detail, result] = await Promise.all([api.get(`/api/versions/${versionId}`), api.get(`/api/versions/${versionId}/check`)]);
  version = detail.version; sessions = detail.sessions; check = result;
}

/* ------------------------------------------------------------ page structure */

const headHost = h('div');
const banner = h('div');
const viewBar = h('div', { class: 'ed-viewbar' });
const gridHost = h('div', { class: 'ed-grid' });
const panel = h('aside', { class: 'panel ed-panel', 'aria-label': 'Problems in this version' });
setContent(main, headHost, banner, h('div', { class: 'split ed-layout' }, h('div', { class: 'ed-main' }, viewBar, gridHost), panel));

const isDraft = () => version.status === 'draft';

/** Title, version picker and the read-only banner. */
function drawHead() {
  const picker = h('select', { class: 'select ed-version', 'aria-label': 'Version', onchange: async (e) => { versionId = e.target.value; history.replaceState(null, '', `?version=${versionId}${location.hash}`); await refresh(); } },
    versions.map((v) => h('option', { value: v.id, selected: v.id === versionId }, `Version ${v.no}: ${statusLabel(v.status)}`)));
  setContent(headHost, pageHeader('Timetable editor', {
    sub: h('span', { class: 'row' }, `Version ${version.no}`, badge(version.status), h('span', { class: 'muted' }, `${sessions.length} sessions`)),
    actions: [
      // A keyboard-friendly way to add a session (clicking an empty slot needs a mouse).
      isDraft() && canEdit ? h('button', { type: 'button', class: 'btn btn-primary', onclick: () => openForm({}) }, icon('plus'), 'Add session') : null,
      picker, h('a', { class: 'btn btn-secondary', href: '/admin/versions.html' }, 'All versions'),
    ].filter(Boolean),
  }));
  if (isDraft()) {
    setContent(banner, canEdit ? h('p', { class: 'muted text-sm ed-hint' }, 'Click an empty slot to add a session. Click a session to edit it. Clashes block saving.') : null);
  } else {
    setContent(banner, h('div', { class: 'note note-info ed-banner' }, icon('info'),
      h('p', {}, `Version ${version.no} is ${version.status}, so it is read-only. To change it, create a revision: a new draft copy.`),
      canEdit && ['published', 'rejected', 'superseded'].includes(version.status)
        ? h('button', { type: 'button', class: 'btn btn-primary btn-sm', onclick: createRevision }, 'Create revision') : null));
  }
}

/** Create a new draft from this version and open it. */
async function createRevision() {
  const r = await api.post(`/api/versions/${versionId}/revise`);
  toast(`Version ${r.no} created as a draft`);
  location.href = `/admin/timetable.html?version=${r.id}`;
}

/** The "view by" switch and the matching dropdown. */
function drawViewBar() {
  const lists = {
    group: groups.map((g) => [g.id, `${g.label} (${g.population} students)`]),
    room: rooms.map((r) => [r.id, `${r.name} (${r.capacity}, ${r.type})`]),
    lecturer: lecturers.filter((l) => !l.onSabbatical).map((l) => [l.id, l.name]),
  };
  const seg = h('div', { class: 'segmented', role: 'group', 'aria-label': 'View by' },
    [['group', 'Student group'], ['room', 'Room'], ['lecturer', 'Lecturer']].map(([k, label]) =>
      h('button', { type: 'button', 'aria-pressed': String(view.by === k), onclick: () => { view = { by: k, id: lists[k][0][0] }; drawViewBar(); drawGrid(); } }, label)));
  const select = h('select', { class: 'select', 'aria-label': 'Which one', onchange: (e) => { view.id = e.target.value; drawGrid(); } },
    lists[view.by].map(([id, label]) => h('option', { value: id, selected: id === view.id }, label)));
  setContent(viewBar, seg, select);
}

/** Sessions that belong in the current view. */
function viewSessions() {
  if (view.by === 'room') return sessions.filter((s) => s.room.id === view.id);
  if (view.by === 'lecturer') return sessions.filter((s) => s.lecturer.id === view.id);
  return sessions.filter((s) => s.groups.some((g) => g.id === view.id));
}

/** Draw the week grid for the current view, marking clashes and warnings. */
function drawGrid(highlight = []) {
  const clashIds = new Set(check.hard.flatMap((p) => p.entryIds));
  const warnIds = new Set(check.warnings.flatMap((p) => p.entryIds));
  renderWeekGrid(gridHost, viewSessions(), {
    days: S.teachingDays, dayStart: S.dayStart, dayEnd: S.dayEnd, step: S.step, blocked: S.blocked, clashIds, warnIds,
    label: view.by === 'room' ? (s) => s.groups.map((g) => g.label).join(', ') : undefined,
    onSessionClick: openSession,
    onSlotClick: isDraft() && canEdit ? (day, start) => openForm({ day, start }) : undefined,
    onMove: isDraft() && canEdit ? moveByDrag : undefined,
    emptyMessage: 'Nothing scheduled here yet.',
  });
  for (const id of highlight) {
    const card = gridHost.querySelector(`[data-id="${id}"]`);
    if (card) { card.classList.add('is-highlight'); card.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  }
}

/**
 * A card was dragged to a new day or time. The browser checks for clashes first with the same
 * clash.js the server uses, so a clashing drop snaps back at once with the reason. Otherwise
 * the move is saved, and the server checks it again: it always has the final say.
 * @param {object} s the Session that was dragged
 * @param {number} day the day column it was dropped on
 * @param {number} minutes where its top edge was dropped
 */
async function moveByDrag(s, day, minutes) {
  const to = moveSession(s, day, minutes, S);
  if (!to) {
    if (day !== s.day || Math.abs(minutes - s.start) >= S.step / 2) toast('A session must stay within the teaching day, on a teaching day.', 'error');
    return drawGrid();
  }
  const moved = { ...s, ...to };
  // Only the hard rules matter here (room, lecturer, group), so no course list is needed.
  const hard = checkSessions(sessions.map((x) => (x.id === s.id ? moved : x)), { courses: [], allocations: [], settings: S, semester: 0 })
    .hard.filter((c) => c.entryIds.includes(s.id));
  if (hard.length) {
    toast(`Not moved. ${hard[0].message}`, 'error');
    return drawGrid([s.id]);
  }
  try {
    await api.put(`/api/versions/${versionId}/entries/${s.id}`, {
      courseId: s.course.id, lecturerId: s.lecturer.id, roomId: s.room.id, groupIds: s.groups.map((g) => g.id), kind: s.kind, ...to,
    });
  } catch (err) {
    toast(`Not moved. ${err.message}`, 'error');
    return drawGrid([s.id]);
  }
  toast(`${s.course.code} moved to ${DAY_SHORT[to.day]} ${formatRange(to.start, to.end)}`);
  await refresh();
}

/* ------------------------------------------------------------ problems panel */

/** Draw the three tabs and the list for the selected one. */
function drawPanel() {
  const counts = { clashes: check.hard.length, warnings: check.warnings.length, unscheduled: check.coverage.length };
  const kinds = { clashes: 'is-danger', warnings: 'is-warn', unscheduled: '' };
  const tabs = h('div', { class: 'tabs', role: 'tablist' },
    [['clashes', 'Clashes'], ['warnings', 'Warnings'], ['unscheduled', 'Unscheduled']].map(([k, label]) =>
      h('button', { type: 'button', class: 'tab', role: 'tab', 'aria-selected': String(tab === k), onclick: () => { tab = k; history.replaceState(null, '', `#${k}`); drawPanel(); } },
        label, h('span', { class: `tab-count ${counts[k] ? kinds[k] : ''}` }, counts[k]))));

  let list;
  if (tab === 'unscheduled') {
    list = check.coverage.length
      ? check.coverage.map((c) => h('button', { type: 'button', class: 'problem', onclick: () => focusCourse(c.course.id) },
        h('span', { class: 'icon', html: icons.plus }),
        h('span', {}, h('strong', { class: 'mono' }, c.course.code), ` ${c.course.title}. `, h('span', { class: 'muted' }, `${c.scheduledMinutes / 60} of ${c.requiredMinutes / 60} hours scheduled.`))))
      : [h('p', { class: 'muted' }, 'Every course has all its hours.')];
  } else {
    const items = tab === 'clashes' ? check.hard : check.warnings;
    list = items.length
      ? items.map((p) => h('button', { type: 'button', class: `problem ${tab === 'clashes' ? 'is-danger' : 'is-warn'}`, onclick: () => focusProblem(p) }, icon('warn'), h('span', {}, p.message)))
      : [h('p', { class: 'muted' }, tab === 'clashes' ? 'No clashes. Nothing is double-booked.' : 'No warnings.')];
  }
  const footer = tab === 'clashes' && isDraft()
    ? h('p', { class: 'text-sm muted ed-panel-foot' }, check.hard.length ? 'Fix every clash before submitting this version.' : h('span', {}, 'Ready to submit. ', h('a', { href: '/admin/versions.html' }, 'Go to Versions')))
    : null;
  setContent(panel, h('div', { class: 'panel-head' }, h('h2', { class: 'ed-panel-title' }, 'Problems'), tabs), h('div', { class: 'panel-body' }, list, footer));
}

/** Switch to the view that shows a problem and highlight its sessions. */
function focusProblem(p) {
  const first = sessions.find((s) => s.id === p.entryIds[0]);
  const second = sessions.find((s) => s.id === p.entryIds[1]);
  if (p.type === 'room') view = { by: 'room', id: first.room.id };
  else if (p.type === 'lecturer') view = { by: 'lecturer', id: first.lecturer.id };
  else if (p.type === 'group') view = { by: 'group', id: first.groups.find((g) => second?.groups.some((x) => x.id === g.id))?.id ?? first.groups[0].id };
  else view = { by: 'group', id: first.groups[0].id };
  drawViewBar();
  drawGrid(p.entryIds);
}

/** Show the group that takes an unscheduled course and open the add form for it. */
function focusCourse(courseId) {
  const course = COURSES[courseId];
  const g = groups.find((x) => course.programmeCodes.includes(x.programme) && x.level === course.level);
  if (g) { view = { by: 'group', id: g.id }; drawViewBar(); drawGrid(); }
  if (isDraft() && canEdit) openForm({ courseId });
}

/* ------------------------------------------------------------ session details */

/** Show a session; drafts can be edited or deleted from here. */
function openSession(s) {
  const problems = [...check.hard, ...check.warnings].filter((p) => p.entryIds.includes(s.id));
  modal({
    title: `${s.course.code} ${s.course.title}`,
    body: h('div', { class: 'stack' },
      problems.map((p) => h('div', { class: `note ${check.hard.includes(p) ? 'note-danger' : 'note-warn'}` }, icon('warn'), h('p', {}, p.message))),
      h('dl', { class: 'dl-grid' },
        h('dt', {}, 'When'), h('dd', {}, `${DAY_NAMES[s.day]}, ${formatRange(s.start, s.end)}`),
        h('dt', {}, 'Type'), h('dd', {}, s.kind === 'practical' ? 'Practical' : 'Lecture'),
        h('dt', {}, 'Room'), h('dd', {}, `${s.room.name} (seats ${s.room.capacity})`),
        h('dt', {}, 'Lecturer'), h('dd', {}, s.lecturer.name),
        h('dt', {}, 'Groups'), h('dd', {}, s.groups.map((g) => `${g.label} (${g.population})`).join(', ')),
        s.note ? h('dt', {}, 'Note') : null, s.note ? h('dd', {}, s.note) : null)),
    actions: isDraft() && canEdit && !s.isFixed ? [
      { label: 'Delete', kind: 'ghost', onClick: async () => {
        if (!(await confirmBox(`Delete ${s.course.code} on ${DAY_NAMES[s.day]} ${formatRange(s.start, s.end)}?`, { title: 'Delete session', confirmLabel: 'Delete', danger: true }))) return false;
        await api.del(`/api/versions/${versionId}/entries/${s.id}`);
        toast('Session deleted');
        await refresh();
        return true;
      } },
      { label: 'Edit', kind: 'primary', onClick: () => { setTimeout(() => openForm({ session: s }), 50); } },
    ] : [{ label: 'Close', kind: 'secondary' }],
  });
}

/* ------------------------------------------------------------ add / edit form */

/** Times the officer can pick, every 30 minutes through the teaching day. */
const TIMES = []; for (let m = S.dayStart; m < S.dayEnd; m += S.step) TIMES.push(m);
const DURATIONS = [30, 60, 90, 120, 150, 180, 240];

/** Groups that normally take a course: its programmes at its level. */
const groupsOfCourse = (c) => groups.filter((g) => c.programmeCodes.includes(g.programme) && g.level === c.level);

/**
 * Open the add or edit form.
 * @param {{day?:number, start?:number, courseId?:string, session?:object}} o
 */
function openForm(o) {
  const editing = o.session || null;
  const error = h('div', { class: 'note note-danger', role: 'alert', hidden: true });

  // Courses offered: in a group view, that group's courses first.
  // Deactivated courses are not offered for new sessions.
  const activeCourses = courses.filter((c) => c.active !== false);
  const inView = view.by === 'group' ? activeCourses.filter((c) => groupsOfCourse(c).some((g) => g.id === view.id)) : [];
  const others = activeCourses.filter((c) => !inView.includes(c));
  let courseIdDefault = editing?.course.id || o.courseId || inView.find((c) => check.coverage.some((x) => x.course.id === c.id))?.id || (inView[0] || courses[0]).id;
  if (view.by === 'lecturer' && !editing && !o.courseId) courseIdDefault = allocations.find((a) => a.lecturerId === view.id)?.courseId || courseIdDefault;

  const course = h('select', { id: 'f-course', class: 'select' },
    inView.length ? h('optgroup', { label: `Courses for ${GROUPS[view.id].label}` }, inView.map((c) => h('option', { value: c.id }, `${c.code} ${c.title}`))) : null,
    h('optgroup', { label: inView.length ? 'All other courses' : 'All courses' }, others.map((c) => h('option', { value: c.id }, `${c.code} ${c.title}`))));
  course.value = courseIdDefault;

  const groupBoxes = h('div', { class: 'check-grid' });
  const lecturer = h('select', { id: 'f-lecturer', class: 'select' });
  const kind = h('select', { id: 'f-kind', class: 'select' }, h('option', { value: 'theory' }, 'Lecture (theory)'), h('option', { value: 'practical' }, 'Practical (lab)'));
  const day = h('select', { id: 'f-day', class: 'select' }, S.teachingDays.map((d) => h('option', { value: d }, DAY_NAMES[d])));
  const start = h('select', { id: 'f-start', class: 'select' }, TIMES.map((m) => h('option', { value: m }, toHHMM(m))));
  const length = h('select', { id: 'f-length', class: 'select' }, DURATIONS.map((m) => h('option', { value: m }, m < 60 ? `${m} minutes` : `${m / 60} hour${m > 60 ? 's' : ''}`)));
  const roomHost = h('div', { class: 'room-pick', role: 'radiogroup', 'aria-labelledby': 'room-label' });
  const guide = h('p', { class: 'hint' });

  day.value = editing?.day ?? o.day ?? S.teachingDays[0];
  start.value = editing?.start ?? o.start ?? S.dayStart;

  /** Fill groups, lecturer, kind and length from the chosen course. */
  function applyCourse(first) {
    const c = COURSES[course.value];
    const chosen = editing && first ? editing.groups.map((g) => g.id) : groupsOfCourse(c).map((g) => g.id);
    setContent(groupBoxes, ...groups.filter((g) => groupsOfCourse(c).includes(g) || chosen.includes(g.id) || g.level === c.level).map((g) =>
      h('label', { class: 'check' }, h('input', { type: 'checkbox', value: g.id, checked: chosen.includes(g.id), onchange: drawRooms }), `${g.label} (${g.population})`)));
    const allocated = allocations.filter((a) => a.courseId === c.id).map((a) => a.lecturerId);
    setContent(lecturer, 
      c.isGeneral ? h('option', { value: '' }, 'Other faculty') : null,
      allocated.length ? h('optgroup', { label: 'Allocated to this course' }, allocated.map((id) => h('option', { value: id }, LECTURERS[id].name))) : null,
      h('optgroup', { label: 'Other lecturers' }, lecturers.filter((l) => !allocated.includes(l.id) && !l.onSabbatical && l.active !== false).map((l) => h('option', { value: l.id }, l.name))));
    lecturer.value = editing && first ? (editing.lecturer.id ?? '') : (allocated[0] ?? '');
    // Suggest the kind and length still missing for this course (credit-unit guideline, analysis 8.1).
    const done = sessions.filter((s) => s.course.id === c.id && s.id !== editing?.id);
    const doneT = done.filter((s) => s.kind === 'theory').reduce((n, s) => n + s.end - s.start, 0);
    const doneP = done.filter((s) => s.kind === 'practical').reduce((n, s) => n + s.end - s.start, 0);
    const needT = c.theoryHours * 60 - doneT; const needP = c.practicalHours * 60 - doneP;
    if (!(editing && first)) {
      kind.value = needT <= 0 && needP > 0 ? 'practical' : 'theory';
      const need = kind.value === 'theory' ? Math.min(120, Math.max(60, needT)) : Math.max(60, needP);
      length.value = DURATIONS.includes(need) ? need : 60;
    } else { kind.value = editing.kind; length.value = editing.end - editing.start; }
    guide.textContent = `${c.code}: ${c.creditUnits} credit units, ${c.theoryHours} h lecture + ${c.practicalHours} h practical a week. Still to schedule: ${Math.max(0, needT) / 60} h lecture, ${Math.max(0, needP) / 60} h practical.`;
    drawRooms();
  }

  /** Rank the rooms for the current choices and draw them as radio options. */
  function drawRooms() {
    const c = COURSES[course.value];
    const groupIds = [...groupBoxes.querySelectorAll('input:checked')].map((i) => i.value);
    const expected = c.maxStudents || groupIds.reduce((n, id) => n + GROUPS[id].population, 0);
    const need = { day: Number(day.value), start: Number(start.value), end: Number(start.value) + Number(length.value), expected, kind: kind.value, departmentId: c.departmentId, ignoreEntryId: editing?.id };
    // All active rooms, borrowed ones included (business rule 13); rankRooms lists borrowed rooms last.
    const ranked = rankRooms(rooms.filter((r) => r.active !== false), need, sessions);
    const current = roomHost.querySelector('input:checked')?.value || editing?.room.id || ranked[0]?.room.id;
    setContent(roomHost, ...ranked.map((r) => h('label', { class: `room-opt${r.free ? '' : ' is-busy'}` },
      h('input', { type: 'radio', name: 'room', value: r.room.id, checked: r.room.id === current }),
      h('span', { class: 'room-opt-name' }, r.room.name),
      h('span', { class: 'room-opt-cap' }, `Seats ${r.room.capacity}`, h('span', { class: 'muted' }, ` for ${expected}`)),
      h('span', { class: 'room-opt-tags' },
        r.free ? h('span', { class: 'tag tag-ok' }, 'Free') : h('span', { class: 'tag tag-danger' }, icon('warn'), 'Busy'),
        r.fitsCapacity ? null : h('span', { class: 'tag tag-warn' }, 'Too small'),
        r.fitsType ? null : h('span', { class: 'tag tag-warn' }, kind.value === 'practical' ? 'Not a lab' : 'Lab'),
        r.ownDepartment ? h('span', { class: 'tag' }, 'Department room') : null))));
  }

  for (const el of [day, start, length, kind]) el.addEventListener('change', drawRooms);
  course.addEventListener('change', () => applyCourse(false));

  const body = h('form', { class: 'ed-form', novalidate: true },
    error,
    h('div', { class: 'field' }, h('label', { for: 'f-course' }, 'Course'), course, guide),
    h('fieldset', { class: 'field fieldset' }, h('legend', { class: 'label' }, 'Student groups'), groupBoxes),
    h('div', { class: 'form-row' },
      h('div', { class: 'field' }, h('label', { for: 'f-lecturer' }, 'Lecturer'), lecturer),
      h('div', { class: 'field' }, h('label', { for: 'f-kind' }, 'Type'), kind)),
    h('div', { class: 'form-row' },
      h('div', { class: 'field' }, h('label', { for: 'f-day' }, 'Day'), day),
      h('div', { class: 'field' }, h('label', { for: 'f-start' }, 'Starts'), start),
      h('div', { class: 'field' }, h('label', { for: 'f-length' }, 'Length'), length)),
    h('div', { class: 'field' }, h('span', { class: 'label', id: 'room-label' }, 'Room'), h('span', { class: 'hint' }, 'Best matches first: free, big enough, right type, your department.'), roomHost));

  applyCourse(true);

  modal({
    title: editing ? `Edit ${editing.course.code}` : 'Add session',
    wide: true,
    body,
    actions: [
      { label: 'Cancel', kind: 'ghost' },
      { label: editing ? 'Save changes' : 'Add session', kind: 'primary', onClick: async () => {
        const groupIds = [...groupBoxes.querySelectorAll('input:checked')].map((i) => i.value);
        const roomId = roomHost.querySelector('input:checked')?.value;
        if (!groupIds.length || !roomId) { error.hidden = false; setContent(error, icon('warn'), h('p', {}, 'Choose at least one student group and a room.')); return false; }
        if (Number(start.value) + Number(length.value) > S.dayEnd) { error.hidden = false; setContent(error, icon('warn'), h('p', {}, `This session would end after ${toHHMM(S.dayEnd)}, the end of the teaching day. Choose an earlier start or a shorter length.`)); return false; }
        const payload = { courseId: course.value, lecturerId: lecturer.value || null, kind: kind.value, day: Number(day.value), start: Number(start.value), end: Number(start.value) + Number(length.value), roomId, groupIds };
        try {
          if (editing) await api.put(`/api/versions/${versionId}/entries/${editing.id}`, payload);
          else await api.post(`/api/versions/${versionId}/entries`, payload);
        } catch (err) {
          // A clash blocks saving (spec decision 1): explain exactly what clashes.
          error.hidden = false; setContent(error, icon('warn'), h('p', {}, h('strong', {}, 'Not saved. '), err.message));
          error.scrollIntoView({ block: 'nearest' });
          return false;
        }
        toast(editing ? 'Session saved' : `${COURSES[payload.courseId].code} added on ${DAY_SHORT[payload.day]} ${toHHMM(payload.start)}`);
        await refresh();
        return true;
      } },
    ],
  });
}

/* ------------------------------------------------------------ start */

/** Reload everything and redraw. */
async function refresh() {
  await load();
  drawHead(); drawViewBar(); drawGrid(); drawPanel();
}

if (versionId) {
  // Start on the group with the first clash, so the problems are visible straight away.
  await load();
  const firstClash = check.hard[0] && sessions.find((s) => s.id === check.hard[0].entryIds[0]);
  if (firstClash?.groups.length) view = { by: 'group', id: firstClash.groups[0].id };
  drawHead(); drawViewBar(); drawGrid(); drawPanel();
} else {
  setContent(main, pageHeader('Timetable editor', { sub: 'No timetable versions yet.' }));
}
