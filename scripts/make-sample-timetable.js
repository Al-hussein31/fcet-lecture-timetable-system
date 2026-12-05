/**
 * make-sample-timetable.js
 *
 * What it does: builds the three SAMPLE timetable versions used in the design and the demo,
 * and writes them to public/js/mock/sample-timetable.js.
 *
 *   Version 1 (published): a complete, clash-free timetable. Built by a simple "greedy" method:
 *     take courses one by one (biggest classes first, because they have the fewest rooms that fit),
 *     and put each block of hours into the first day, time and room where nothing clashes.
 *   Version 2 (rejected): version 1 with four lectures moved to Saturday morning as make-up classes.
 *     The committee rejected it (Saturday is not a teaching day), and its comments explain why.
 *   Version 3 (draft): version 1 with a small, known set of deliberate problems, so the demo can
 *     show the clash checker catching them: one room clash, one lecturer clash, one student
 *     group clash, a room that is too small, a practical in a lecture hall, and two courses
 *     that were never scheduled.
 *
 * This is NOT the system's scheduling feature. The real system does not timetable by itself
 * (analysis objective 3): the officer decides and the system checks. This script only makes
 * believable sample data.
 *
 * Run: npm run sample   (re-run whenever sample-data.js changes; the output is committed)
 */
import { writeFileSync } from 'node:fs';
import * as D from '../public/js/mock/sample-data.js';
import { overlaps } from '../public/js/shared/time.js';

const OUT = new URL('../public/js/mock/sample-timetable.js', import.meta.url);
const BLOCKED = D.settings.blocked;                 // the Friday prayer block
const DAYS = D.settings.teachingDays;               // Monday to Friday
const DAY_START = D.settings.dayStart;              // 08:00
const DAY_END = D.settings.dayEnd;                  // 18:00
const roomsById = Object.fromEntries(D.rooms.map((r) => [r.id, r]));
const coursesById = Object.fromEntries(D.courses.map((c) => [c.id, c]));
const groupsById = Object.fromEntries(D.groups.map((g) => [g.id, g]));

/** The student groups that take a course: its programmes at its level. */
function groupsFor(course) {
  return D.groups.filter((g) => course.programmeCodes.includes(g.programme) && g.level === course.level);
}

/** Total students expected in a session (sum of its groups). */
function expectedOf(groupIds) {
  return groupIds.reduce((sum, id) => sum + groupsById[id].population, 0);
}

/** The lecturer allocated to a course, or null for general courses (taught by another faculty). */
function lecturerFor(course) {
  return D.allocations.find((a) => a.courseId === course.id)?.lecturerId ?? null;
}

/**
 * Split a course into teaching blocks.
 * Theory longer than 2 hours is split (3 hours becomes 2 + 1) so no theory lecture runs 3 hours.
 * A practical stays as one block in a lab.
 * @returns {{kind:'theory'|'practical', minutes:number}[]}
 */
function blocksFor(course) {
  const blocks = [];
  let t = course.theoryHours;
  while (t > 0) { const h = Math.min(2, t); blocks.push({ kind: 'theory', minutes: h * 60 }); t -= h; }
  if (course.practicalHours > 0) blocks.push({ kind: 'practical', minutes: course.practicalHours * 60 });
  return blocks;
}

/** Does a candidate entry clash with anything already placed (room, lecturer, group, blocked time)? */
function isFree(candidate, placed) {
  if (BLOCKED.some((b) => overlaps(candidate, b))) return false;
  for (const e of placed) {
    if (!overlaps(candidate, e)) continue;
    if (e.roomId === candidate.roomId && !roomsById[e.roomId].isExternal) return false;
    if (candidate.lecturerId && e.lecturerId === candidate.lecturerId) return false;
    if (e.groupIds.some((g) => candidate.groupIds.includes(g))) return false;
  }
  return true;
}

/** Rooms that suit a block: right type (lab for practicals), big enough, smallest first. */
function suitableRooms(kind, expected) {
  return D.rooms
    .filter((r) => !r.isExternal && r.type === (kind === 'practical' ? 'lab' : 'hall') && r.capacity >= expected)
    .sort((a, b) => a.capacity - b.capacity);
}

/*
 * Preferred start times, in the order a real officer tends to use them: the main slots
 * (08:00, 10:00, 12:00, 14:00, 16:00) first, then the half-way hours.
 */
const PREFERRED_STARTS = [480, 600, 840, 720, 960, 540, 660, 900, 780, 1020];

/**
 * Start times to try for the course at position `index`. The list is rotated per course so
 * lectures spread over the whole day instead of all piling up at 08:00.
 * @param {number} index position of the course in the placing order
 * @returns {number[]} minutes from midnight
 */
function startsFor(index) {
  const k = (index * 3) % PREFERRED_STARTS.length;
  return [...PREFERRED_STARTS.slice(k), ...PREFERRED_STARTS.slice(0, k)];
}

/** Build version 1: general courses at their fixed times, then everything else greedily. */
function buildV1() {
  const placed = [];
  let n = 1;
  const nextId = () => `e1${String(n++).padStart(3, '0')}`;

  // 1. General courses go exactly where the other faculties fixed them (business rule 5).
  for (const c of D.courses.filter((x) => x.isGeneral)) {
    const groupIds = groupsFor(c).map((g) => g.id);
    for (const s of c.fixedSlots) {
      placed.push({ id: nextId(), day: s.day, start: s.start, end: s.end, kind: 'theory', isFixed: true,
        courseId: c.id, lecturerId: null, roomId: 'x01', groupIds, note: 'Time fixed by another faculty' });
    }
  }

  // 2. Faculty courses, biggest classes first (they have the fewest rooms that fit).
  const faculty = D.courses
    .filter((x) => !x.isGeneral)
    .map((c) => ({ c, groupIds: groupsFor(c).map((g) => g.id) }))
    .sort((a, b) => expectedOf(b.groupIds) - expectedOf(a.groupIds) || a.c.code.localeCompare(b.c.code));

  faculty.forEach(({ c, groupIds }, index) => {
    const lecturerId = lecturerFor(c);
    const expected = expectedOf(groupIds);
    const usedDays = new Set();
    // Rotate the starting day per course so lectures spread across the week instead of piling onto Monday.
    const days = DAYS.map((_, i) => DAYS[(i + index) % DAYS.length]);
    for (const block of blocksFor(c)) {
      let done = false;
      for (const day of days) {
        if (usedDays.has(day)) continue;               // one block of a course per day
        for (const start of startsFor(index)) {
          if (start + block.minutes > DAY_END || done) continue;
          for (const room of suitableRooms(block.kind, expected)) {
            const cand = { day, start, end: start + block.minutes, kind: block.kind, isFixed: false,
              courseId: c.id, lecturerId, roomId: room.id, groupIds, note: '' };
            if (isFree(cand, placed)) { placed.push({ id: nextId(), ...cand }); usedDays.add(day); done = true; break; }
          }
        }
        if (done) break;
      }
      if (!done) throw new Error(`Could not place ${c.code} (${block.kind}, ${block.minutes} min)`);
    }
  });
  return placed;
}

/** Copy a version's entries with new ids (prefix "e2" or "e3"). */
function copyVersion(entries, prefix) {
  return entries.map((e, i) => ({ ...e, groupIds: [...e.groupIds], id: `${prefix}${String(i + 1).padStart(3, '0')}` }));
}

/** Count clashing pairs of each kind (same rule as the clash checker). */
function countClashes(entries) {
  const out = { room: 0, lecturer: 0, group: 0 };
  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      const a = entries[i]; const b = entries[j];
      if (!overlaps(a, b)) continue;
      if (a.roomId === b.roomId && !roomsById[a.roomId].isExternal) out.room++;
      if (a.lecturerId && a.lecturerId === b.lecturerId) out.lecturer++;
      if (a.groupIds.some((g) => b.groupIds.includes(g))) out.group++;
    }
  }
  return out;
}

const same = (a, b) => a.room === b.room && a.lecturer === b.lecturer && a.group === b.group;
const inBlocked = (e) => BLOCKED.some((b) => overlaps(e, b));

/**
 * Try moving entry A into entry B's time slot (and optionally a chosen room) and keep the move
 * only if the clash counts become exactly `want`. Returns true when a move was made.
 */
function tryMoves(entries, pairs, want, pickRoom, note) {
  for (const [a, b] of pairs) {
    const original = { day: a.day, start: a.start, end: a.end, roomId: a.roomId, note: a.note };
    const dur = a.end - a.start;
    a.day = b.day; a.start = b.start; a.end = b.start + dur;
    if (a.end > DAY_END || inBlocked(a)) { Object.assign(a, original); continue; }
    for (const roomId of pickRoom(a, b)) {
      a.roomId = roomId;
      if (same(countClashes(entries), want)) { a.note = note; usedProgrammes.add(programmeOf(a)); return true; }
    }
    Object.assign(a, original);
  }
  return false;
}

/*
 * Programmes already used by a demo problem. Each problem uses a different programme, so the
 * demo shows the checker working across the faculty, not just on one course.
 */
const usedProgrammes = new Set();
const programmeOf = (e) => coursesById[e.courseId].programmeCodes[0];

/** All ordered pairs of movable entries (not fixed, not yet edited, new programme) that satisfy a test. */
function pairsWhere(entries, test) {
  const movable = entries.filter((e) => !e.isFixed && !e.note && !usedProgrammes.has(programmeOf(e)));
  const out = [];
  for (const a of movable) for (const b of movable) if (a !== b && a.courseId !== b.courseId && test(a, b)) out.push([a, b]);
  return out;
}

/** Rooms of the right type and size for an entry, smallest first. */
const fittingRooms = (a) => suitableRooms(a.kind, expectedOf(a.groupIds)).map((r) => r.id);

/** Build version 3: version 1 plus the deliberate demo problems. */
function buildV3(v1) {
  let v3 = copyVersion(v1, 'e3');

  // Two courses never scheduled (FR-18 coverage check will list them).
  const dropped = ['c-cyb407', 'c-ins407'];
  v3 = v3.filter((e) => !dropped.includes(e.courseId));

  const sharesGroup = (a, b) => a.groupIds.some((g) => b.groupIds.includes(g));

  // Room clash: a different class, with a different lecturer, put in the same room at the same time.
  const roomOk = tryMoves(v3,
    pairsWhere(v3, (a, b) => a.kind === 'theory' && b.kind === 'theory' && a.lecturerId !== b.lecturerId && !sharesGroup(a, b)
      && roomsById[b.roomId].capacity >= expectedOf(a.groupIds)),
    { room: 1, lecturer: 0, group: 0 }, (a, b) => [b.roomId], 'Demo: room clash');

  // Lecturer clash: the same lecturer booked for two classes at once, in a free room.
  const lecOk = tryMoves(v3,
    pairsWhere(v3, (a, b) => a.kind === 'theory' && a.lecturerId && a.lecturerId === b.lecturerId && !sharesGroup(a, b)),
    { room: 1, lecturer: 1, group: 0 }, fittingRooms, 'Demo: lecturer clash');

  // Group clash: one student group given two lectures at once, by different lecturers.
  const grpOk = tryMoves(v3,
    pairsWhere(v3, (a, b) => a.kind === 'theory' && a.lecturerId !== b.lecturerId && sharesGroup(a, b)),
    { room: 1, lecturer: 1, group: 1 }, fittingRooms, 'Demo: student group clash');

  if (!roomOk || !lecOk || !grpOk) throw new Error(`Could not create demo clashes: room ${roomOk}, lecturer ${lecOk}, group ${grpOk}`);
  const want = { room: 1, lecturer: 1, group: 1 };

  // Room too small: a big class moved into a small hall that is free at that time.
  const untouched = (e) => !e.isFixed && !e.note;
  let capOk = false;
  for (const a of v3.filter((e) => untouched(e) && e.kind === 'theory')) {
    const old = a.roomId;
    for (const r of D.rooms.filter((r) => r.type === 'hall' && !r.isExternal && r.capacity < expectedOf(a.groupIds))) {
      a.roomId = r.id;
      if (same(countClashes(v3), want)) { a.note = 'Demo: room too small'; capOk = true; break; }
    }
    if (capOk) break;
    a.roomId = old;
  }

  // Practical in a lecture hall: a lab session moved to a free hall of the right size.
  let typeOk = false;
  for (const a of v3.filter((e) => untouched(e) && e.kind === 'practical')) {
    const old = a.roomId;
    for (const r of D.rooms.filter((r) => r.type === 'hall' && !r.isExternal && r.capacity >= expectedOf(a.groupIds))) {
      a.roomId = r.id;
      if (same(countClashes(v3), want)) { a.note = 'Demo: practical in a lecture hall'; typeOk = true; break; }
    }
    if (typeOk) break;
    a.roomId = old;
  }
  if (!capOk || !typeOk) throw new Error(`Could not create demo warnings: capacity ${capOk}, room type ${typeOk}`);
  return v3;
}

/**
 * Build version 2: four lectures moved to Saturday 08:00 as "make-up classes" the HODs asked for.
 * The committee rejects it because Saturday is not a teaching day (settings: saturdayEnabled is false).
 * The four lectures share no groups, lecturers or rooms, so the only problem is the day itself.
 */
function buildV2(v1) {
  const v2 = copyVersion(v1, 'e2');
  // Candidates: 2-hour theory lectures, in course-code order.
  const candidates = v2
    .filter((e) => !e.isFixed && e.kind === 'theory' && e.end - e.start === 120)
    .sort((x, y) => coursesById[x.courseId].code.localeCompare(coursesById[y.courseId].code));
  const moved = [];
  for (const a of candidates) {
    if (moved.length === 4) break;
    const others = v2.filter((e) => e !== a);
    const old = { day: a.day, start: a.start, end: a.end, roomId: a.roomId };
    a.day = 6; a.start = 480; a.end = 600;                        // Saturday 08:00 to 10:00
    const room = fittingRooms(a).find((roomId) => isFree({ ...a, roomId }, others));
    if (!room) { Object.assign(a, old); continue; }
    a.roomId = room; a.note = 'Moved to Saturday 08:00 in version 2';
    moved.push(coursesById[a.courseId].code);
  }
  if (moved.length !== 4) throw new Error(`Version 2 moved only ${moved.length} lectures`);
  return { v2, moved };
}

const v1 = buildV1();
const { v2, moved } = buildV2(v1);
const v3 = buildV3(v1);

const versions = [
  { id: 'v1', no: 1, termId: D.term.id, status: 'published', basedOnId: null, createdBy: 'u-officer',
    createdAt: '2026-11-03T09:00', submittedAt: '2026-11-10T15:30', publishedAt: '2026-11-14T10:05',
    note: 'First timetable for the semester.',
    decisions: [{ by: 'u-dap', byName: 'Prof. Saidat Oyeleke', decision: 'approved', comments: 'Approved. Balanced across the week, no clashes, every course covered.', at: '2026-11-13T11:20' }] },
  { id: 'v2', no: 2, termId: D.term.id, status: 'rejected', basedOnId: 'v1', createdBy: 'u-officer',
    createdAt: '2026-11-20T08:45', submittedAt: '2026-11-24T14:10', publishedAt: null,
    note: 'Make-up classes requested by the HODs.',
    decisions: [{ by: 'u-dap', byName: 'Prof. Saidat Oyeleke', decision: 'rejected',
      comments: `This version moves ${moved.join(', ')} to Saturday 08:00 to 10:00 as make-up classes. Saturday is not a teaching day in the approved faculty calendar and the building is closed. Please find free weekday slots for these lectures, then resubmit.`,
      at: '2026-11-26T10:30' }] },
  { id: 'v3', no: 3, termId: D.term.id, status: 'draft', basedOnId: 'v1', createdBy: 'u-officer',
    createdAt: '2026-12-01T09:15', submittedAt: null, publishedAt: null,
    note: 'Second attempt at the mid-semester revision.', decisions: [] },
];

const line = (e) => `    ${JSON.stringify(e)},`;
const out = `/**
 * sample-timetable.js
 *
 * GENERATED by scripts/make-sample-timetable.js. Do not edit by hand: change sample-data.js
 * or the script, then run "npm run sample".
 *
 * versions: the three timetable versions (published, rejected, draft).
 * entriesByVersion: every scheduled session of each version. Times are minutes from midnight,
 * days are 1 (Monday) to 6 (Saturday).
 */
export const versions = ${JSON.stringify(versions, null, 2)};

export const entriesByVersion = {
  v1: [
${v1.map(line).join('\n')}
  ],
  v2: [
${v2.map(line).join('\n')}
  ],
  v3: [
${v3.map(line).join('\n')}
  ],
};
`;
writeFileSync(OUT, out);
console.log(`v1 ${v1.length} entries, v2 ${v2.length} (moved ${moved.join(', ')}), v3 ${v3.length}. Clashes v3:`, countClashes(v3));
