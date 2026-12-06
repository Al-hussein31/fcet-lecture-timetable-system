/**
 * expand.js
 *
 * What it does: turns a stored timetable entry, which only holds ids (like a database row),
 * into the full Session object the pages display: course code and title, lecturer name,
 * room name and size, student groups and the programme colour.
 *
 * The records it looks up in are passed in, so the mock server can pass its LIVE data
 * (including courses and rooms added on the Records pages). Without them it uses the sample data.
 *
 * Used by: mock-server.js and the design test pages. (In Plan 2 the server does this join in SQL.)
 * Implements: FR-12 (an entry shows course, lecturer, student group, venue, day, start and end).
 */
import * as sample from './sample-data.js';

/** Index a list by id. */
const index = (list) => Object.fromEntries(list.map((x) => [x.id, x]));

/**
 * Build lookups once for a set of records.
 * @param {{courses, lecturers, rooms, groups}} data
 * @returns {{C:object, L:object, R:object, G:object}}
 */
export function makeLookup(data) {
  return { C: index(data.courses), L: index(data.lecturers), R: index(data.rooms), G: index(data.groups) };
}
const sampleLookup = makeLookup(sample);

/**
 * Expand one entry into a Session.
 * @param {{id,day,start,end,kind,isFixed,courseId,lecturerId,roomId,groupIds,note}} e stored entry
 * @param {string} versionId the version the entry belongs to
 * @param {{C,L,R,G}} [look] lookups from makeLookup(); defaults to the sample data
 * @returns {object} Session (see "Shared shapes" in the plan)
 */
export function toSession(e, versionId, look = sampleLookup) {
  const c = look.C[e.courseId];
  const l = e.lecturerId ? look.L[e.lecturerId] : null;
  const r = look.R[e.roomId];
  return {
    id: e.id,
    versionId,
    day: e.day,
    start: e.start,
    end: e.end,
    kind: e.kind,
    isFixed: e.isFixed,
    note: e.note || '',
    course: { id: c.id, code: c.code, title: c.title, creditUnits: c.creditUnits },
    // General courses are taught by another faculty, so there is no FCET lecturer to show.
    lecturer: l ? { id: l.id, name: l.name } : { id: null, name: 'Other faculty' },
    room: { id: r.id, name: r.name, capacity: r.capacity, type: r.type, isExternal: !!r.isExternal },
    groups: e.groupIds.map((id) => ({ id, label: look.G[id].label, programme: look.G[id].programme, level: look.G[id].level, population: look.G[id].population })),
    // The colour of the card: the course's own programme, or grey for general courses.
    programme: c.isGeneral ? 'GEN' : c.programmeCodes[0],
  };
}
