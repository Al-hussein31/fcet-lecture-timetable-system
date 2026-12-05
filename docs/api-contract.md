# API contract

Every page talks to the server only through `public/js/api.js`. The Cloudflare Worker
(`src/index.js`, whose route table lists every path below with its roles) answers them; the
design-phase mock (`public/js/mock/mock-server.js`, used with `?mock`) answers the same paths
with the same shapes. The server tests in `tests/worker-*.test.js` check this contract.

Rules for every route:

- JSON in, JSON out. Errors are `{ "error": "Plain English message" }` with an HTTP status
  (the mock throws `{ status, message }`, which `api.js` turns into the same thing).
- Status codes: `400` bad input, `401` not signed in, `403` wrong role (or a write not sent as
  JSON: "Request blocked."), `404` not found, `409` not allowed in the current state (clash,
  wrong version status, duplicate code), `410` link expired, `429` too many student reports
  from one connection (5 per hour).
- Every POST, PUT and DELETE must have `Content-Type: application/json` (protection against
  forged cross-site requests). Signing in sets an `HttpOnly; Secure; SameSite=Lax` cookie.
- Times are minutes from midnight; days are 1 (Monday) to 7 (Sunday); dates are Lagos time.
- Pages never parse ids. Version numbers come from `no`; groups carry `programme` and `level`.

## Shared shapes

```text
Session  { id, versionId, day, start, end, kind: 'theory'|'practical', isFixed, note,
           course: { id, code, title, creditUnits },
           lecturer: { id|null, name },            // id null = general course from another faculty
           room: { id, name, capacity, type: 'hall'|'lab', isExternal },
           groups: [{ id, label, programme, level, population }],
           programme: 'CMP'|'SEN'|'CYB'|'INS'|'GEN' }

Version  { id, no, termId, status: 'draft'|'submitted'|'approved'|'rejected'|'published'|'superseded',
           basedOnId, createdBy, createdByName, createdAt, submittedAt, publishedAt, note,
           entryCount, decisions: [{ by, byName, decision: 'approved'|'rejected', comments, at }] }

CheckResult { hard:     [{ type: 'room'|'lecturer'|'group', message, entryIds: [id, id] }],
              warnings: [{ type: 'capacity'|'roomType'|'blocked'|'allocation'|'duration', message, entryIds }],
              coverage: [{ course: { id, code, title }, requiredMinutes, scheduledMinutes }] }
```

## Public (no sign-in)

| Method and path | Body | Returns |
|---|---|---|
| `GET /api/public/meta` | | `{ term: {id,name}, version: {id,no,publishedAt} or null before anything is published, programmes: [{id,code,name,department}], levels: [100,200,300,400], rooms: [{id,name}], lecturers: [{id,name}], settings: {teachingDays, dayStart, dayEnd, step, blocked: [{day,start,end,label}], emailDomain} }` |
| `GET /api/public/timetable?programme=SEN&level=300` (or `?room=r02`, `?lecturer=l07`) | | `{ sessions: Session[] }` from the published version |
| `GET /api/public/board` | | `{ rooms: Room[], sessions: Session[] }` (all published sessions; the page picks today) |
| `POST /api/public/issues` | `{ programmeId, level, name?, entryId?, message }` | `{ ok, id }`; `400` if message, programme or level missing. Stored with `source: 'student'` (unverified) |

## Sign-in and registration

| Method and path | Body | Returns |
|---|---|---|
| `POST /api/auth/login` | `{ username, password }` | `{ user: {id,name,role,lecturerId,departmentId} }`; `401` "Staff ID or password is not correct."; `403` pending or disabled |
| `POST /api/auth/logout` | | `{ ok }` |
| `GET /api/auth/me` | | `{ user }` or `{ user: null }` |
| `GET /api/auth/demo-accounts` | | `[{ role, username, password, label }]`, or `[]` when switched off in Settings |
| `POST /api/auth/register` | `{ staffId, email, password }` | `{ ok }`; `400` unknown staff ID, wrong email domain, short password; `409` already registered. A still-pending account gets a new link |
| `POST /api/auth/verify` | `{ token }` (64 hex characters from the emailed link, valid 24 hours, single use) | `{ ok, name }`; `410` expired; `400` invalid or used |

## Lecturer (role `lecturer`)

| Method and path | Body | Returns |
|---|---|---|
| `GET /api/me/timetable` | | `{ lecturer: {staffId,name,email,department,specialisation}, courses: [{id,code,title,creditUnits,sessionType}], sessions: Session[] }` |
| `GET /api/me/notifications` | | `Notification[]` (`{id,kind,subject,body,recipient,scheduledFor,sentAt,status,error?}`) |
| `GET /api/me/issues` / `POST /api/me/issues` | `{ entryId?, message }` | `Issue[]` / `{ ok, id }` |

## Staff

| Method and path | Roles | Body | Returns |
|---|---|---|---|
| `GET /api/dashboard` | officer, admin, hod | | `{ term, current: Version, published: {id,no,publishedAt}, counts: {hard,warnings,unscheduled}, coveragePercent, roomUsage: [{room:{id,name,type},percent}], coverage: CheckResult.coverage (first 5), recent: [{...audit, userName}], openIssues }` |
| `GET /api/versions` | staff | | `Version[]`, newest first |
| `GET /api/versions/:id` | staff | | `{ version: Version, sessions: Session[] }` |
| `GET /api/versions/:id/check` | staff | | `CheckResult` |
| `GET /api/versions/compare?a=&b=` | staff | | `{ added: Session[], removed: Session[], moved: [{from: Session, to: Session}] }` |
| `POST /api/versions/:id/entries` | officer, admin | `{ courseId, lecturerId|null, roomId, groupIds, day, start, end, kind }` | `{ ok, id }`; `400` unknown course, room, group or lecturer, end not after start, outside the teaching day; `409` hard clash (message names it) or version not a draft. Any failure leaves the draft unchanged |
| `PUT /api/versions/:id/entries/:entryId` | officer, admin | same as POST | `{ ok, id }`, same errors |
| `DELETE /api/versions/:id/entries/:entryId` | officer, admin | | `{ ok }`; `409` if not a draft |
| `POST /api/versions/:id/submit` | officer, admin | | `{ ok }`; `409` if not a draft or hard clashes remain |
| `POST /api/versions/:id/approve` | committee | `{ comments? }` | `{ ok }`; `409` if not submitted |
| `POST /api/versions/:id/reject` | committee | `{ comments }` | `{ ok }`; `400` without comments |
| `POST /api/versions/:id/publish` | officer, admin | | `{ ok, notified }`; `409` unless approved. Old published becomes `superseded`; one "Timetable updated" email per affected lecturer |
| `POST /api/versions/:id/revise` | officer, admin | | `{ ok, id, no }`; new draft copy of a published, rejected or superseded version |
| `GET /api/{departments,programmes,courses,lecturers,groups,rooms,allocations}` | staff | | record arrays. Courses add `lecturers: [name]`; lecturers add `courses: [code]` and `account: 'active'|'pending'|'disabled'|'none'` |
| `POST /api/{records}` / `PUT /api/{records}/:id` / `DELETE /api/{records}/:id` | officer, admin | record fields | `{ ok, id? }`. DELETE deactivates (`active: false`), never deletes |
| `PUT /api/rooms/:id/department` | hod, officer, admin | `{ departmentId|null }` | `{ ok }` (FR-09) |
| `GET /api/notifications` | officer, admin | | `{ mode: 'redirect'|'outbox'|'live', keyMissing, items: Notification[] }`; `mode` is the mode really in force (outbox when no email key is set) |
| `GET /api/issues` | officer, admin | | `Issue[]` (`{id,source:'lecturer'|'student'|'staff_recorded',reporterName,programme,level,courseCode,message,status,response,createdAt}`) |
| `POST /api/issues` | officer, admin | `{ reporterName, programme?, level?, courseCode?, message }` | `{ ok, id }` (recorded on someone's behalf) |
| `PUT /api/issues/:id` | officer, admin | `{ status?, response? }` | `{ ok }` |
| `GET /api/settings` / `PUT /api/settings` | read: anyone signed in; write: admin | settings fields | settings object / `{ ok }` |
| `GET /api/users` / `PUT /api/users/:id` | admin | `{ status?, role? }` | users without passwords / `{ ok }` |
| `GET /api/audit` | admin, officer | | `[{id,userId,userName,action,target,details,at}]` |
