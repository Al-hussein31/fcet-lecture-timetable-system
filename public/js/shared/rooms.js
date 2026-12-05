/**
 * rooms.js
 *
 * What it does: sorts rooms for the room picker so the most suitable ones come first.
 * It NEVER assigns a room by itself. The analysis (objective 3) says the officer decides;
 * the system shows the facts (free or busy, big enough, right type, own department).
 *
 * The ranking, best first:
 *   tier 0: free, big enough, right type, and allocated to the course's department
 *   tier 1: free, big enough, right type
 *   tier 2: free, but too small or the wrong type (allowed, but the checker will warn)
 *   tier 3: busy at that time (choosing it would be a room clash)
 * Inside a tier, the faculty's own rooms come before rooms borrowed from other faculties, and
 * the smallest room that is big enough comes first, so big halls stay free for big classes.
 *
 * Used by: the timetable editor's "Add session" room picker. Shared with the server (Plan 2).
 * Implements: FR-10 (assign rooms), FR-14 (consider population and course type), business rules 8, 9, 10.
 */
import { overlaps } from './time.js';

/**
 * Rank rooms for one session that is being placed or edited.
 * @param {{id,name,capacity,type,departmentId}[]} rooms all rooms
 * @param {{day,start,end,expected:number,kind:'theory'|'practical',departmentId?:string,ignoreEntryId?:string}} need
 * @param {{id,day,start,end,room:{id}}[]} sessions sessions already in the version
 * @returns {{room, free:boolean, fitsCapacity:boolean, fitsType:boolean, ownDepartment:boolean}[]}
 */
export function rankRooms(rooms, need, sessions) {
  const wantType = need.kind === 'practical' ? 'lab' : 'hall';
  const ranked = rooms.map((room) => {
    // Busy = another session (not the one being edited) uses this room at an overlapping time.
    const busy = sessions.some((s) => s.room.id === room.id && s.id !== need.ignoreEntryId && overlaps(s, need));
    const fitsCapacity = room.capacity >= need.expected;
    const fitsType = room.type === wantType;
    const ownDepartment = !!need.departmentId && room.departmentId === need.departmentId;
    const free = !busy;
    let tier = 3;
    if (free && fitsCapacity && fitsType) tier = ownDepartment ? 0 : 1;
    else if (free) tier = 2;
    return { room, free, fitsCapacity, fitsType, ownDepartment, tier };
  });
  // Borrowed rooms from other faculties (business rule 13) come after the faculty's own rooms.
  ranked.sort((a, b) => a.tier - b.tier || Number(!!a.room.isExternal) - Number(!!b.room.isExternal) || a.room.capacity - b.room.capacity);
  return ranked.map(({ tier, ...rest }) => rest);   // the tier is internal; callers use the flags
}
