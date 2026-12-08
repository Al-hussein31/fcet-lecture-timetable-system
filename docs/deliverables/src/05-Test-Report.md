% Test Report

{{TEAM_TABLE}}

{{CONTENTS}}

# 1. Scope and method

The test scope covers the browser helpers, rule engine, sample data, SQLite schema and Worker routes. The manual checklist exercises the application over HTTP against Wrangler and an isolated local D1 database. It uses the seeded fictional dataset, seeded demo roles and disposable records. No provider key or demo inbox was supplied to the local Worker. Notification evidence is therefore from the outbox or automated transport tests.

The manual cases start from the seeded v1 publication and v3 draft. Cases add disposable records, copy v1, then reject, revise, approve and publish a local timetable. The browser experience is covered separately by the recorded Plan 2 review and the design QA checklist. The current pass counts below use the checks executed for this report.

| Execution | Date | Result |
|---------------------|----------------------|-------------------------------------------------|
| Automated, `npm test` on Node.js 26.7.0 | 15 to 16 December 2026 | 181 passed, 0 failed, 0 cancelled, 0 skipped, 0 todo. Exit 0. |
| Manual, isolated Wrangler 4.118.0 Worker and D1 | 15 to 16 December 2026 | 29 of 30 FR cases passed, 0 failed, 1 Not run. |
| Live environment | 17 December 2026 | Limited smoke check completed. Full production acceptance, live email, load and recovery checks remain open. |
| Live email, agreed load and restore rehearsal | 15 to 16 December 2026 | Not run. |

# 2. Automated inventory

`npm test` ran Node's built-in test runner across all 19 test files. The Worker tests invoke the handler with seeded SQLite behind a D1 test adapter. The manual checks below use the local Wrangler runtime and D1 binding.

| File | What it covers |
|-----------------------|-------------------------------------------------|
| board.test.js | Current and next lectures, exact start times, closed days and room order. |
| clash.test.js | Room, lecturer and shared-group overlap, adjacent times, fixed general sessions, warnings and coverage. |
| db.test.js | Seed load, foreign-key integrity, sample record counts and salted password verification. |
| diff.test.js | Added, moved and removed sessions, group reassignment and affected lecturers. |
| email-cron.test.js | Lagos rollover, reminder queueing and deduplication, no-publish state, outbox/redirect/live transport modes using a test double, retry limits and activation email. |
| expand.test.js | Database record expansion to session objects, including external general courses. |
| grid-layout.test.js | Overlap lanes, day boundaries, adjacency and preserved sessions. |
| mock-server.test.js | Design-preview schedule, reports, workflow, authorisation and stored scenarios. |
| move.test.js | Snap-to-grid moves, duration, teaching-day bounds, Saturday and fixed entries. |
| next-lecture.test.js | Today's and next week's lecture selection, countdown and empty schedules. |
| rooms.test.js | Availability and ranked suitability by room type, capacity and department. |
| sample-data.test.js | Faculty records, sample room and allocation integrity, complete publication and seeded regression fixtures. |
| server-pages.test.js | Pages before publication and correct handling of an expired session or incorrect sign-in. |
| time.test.js | Lagos time, weekday boundary, overlap and time formatting. |
| tokens.test.js | Required colour tokens, brand values and contrast. |
| urls.test.js | Same-site sign-in return destinations. |
| worker-public-auth.test.js | Public filters, board, reports and rate limit, registration, verification, sessions, and JSON/role enforcement. |
| worker-records.test.js | Record maintenance, HOD scope, lecturer isolation, issues, Saturday, users and settings. |
| worker-versions.test.js | Entries and clashes, guarded state changes, review, publish, notifications, comparison and revision. |

The add-session sequence in the System Design Report shows why the Worker returns HTTP 409 before saving a clashing entry. `tests/clash.test.js` checks the overlap rules, and `tests/worker-versions.test.js` checks that a clashing add leaves the draft unchanged. The same route tests check the statechart transitions by refusing invalid submissions and publications, recording committee decisions, superseding the old publication and copying a revision to a new draft.

# 3. Manual test cases by requirement

A pass means the stated expectation was observed on the local Worker. An unexecuted expectation is explicitly marked **Not run**. The SRS maps each requirement to its screen and API route.

| FR | Procedure and expected result | Actual result | Status |
|------|---------------------------|-----------------------------|----------|
| FR-01 | Create, read, edit and deactivate departments. Changes persist and deactivated rows are inactive. | Created and edited a department. A separate deactivated department read back as inactive. | Pass |
| FR-02 | Create a programme under a department and edit its name. Read back both values. | Programme showed the selected department and edited name. | Pass |
| FR-03 | Add a course linked to two programmes, edit its title and read back course data. | Readback confirmed the edit, credit units and two programme links. | Pass |
| FR-04 | Change a theory course to mixed with separate hours. | Read back mixed classification with one hour of theory and one hour of practical. | Pass |
| FR-05 | Add and update a lecturer, then try the same staff ID. Duplicate rejected. | Read back the staff ID, email and updated profile. Duplicate returned 409. | Pass |
| FR-06 | Assign two lecturers from outside the course's department for the active term. | Read back two allocations to the course in the active term. | Pass |
| FR-07 | Add a group, edit its population and check the separate course cap. | Level 300 and population 40 read back. Course cap was 41. | Pass |
| FR-08 | Create a lab with facilities, change its capacity and check the updated values. | Read back lab, projector and capacity 62. | Pass |
| FR-09 | As HOD, assign a shared room to own department, then attempt another department. | Own-department assignment persisted. Other assignment returned 403. | Pass |
| FR-10 | Select an available lab when saving an entry. The chosen lab is stored. | The entry returned the selected lab ID. Room-picker ranking is covered by the automated suite. | Pass |
| FR-11 | Add, edit and delete a draft entry. Attempt editing the published version. | Draft operations succeeded. Published version rejected the write with 409. | Pass |
| FR-12 | Save an entry with all required references and scheduling fields, then reload. | Read back matched course, lecturer, student group, room, day, times and kind. | Pass |
| FR-13 | Save a 60-minute practical and an adjacent 90-minute theory session. | Both durations and kinds were saved. | Pass |
| FR-14 | Check draft warnings and try removing an external fixed session. Fixed session stays locked. | Capacity and room-type warnings appeared in the check response. Removing the fixed entry returned 409. | Pass |
| FR-15 | Add an overlapping booking in the same room with a different lecturer and group. | Named room clash returned 409. Entry count was unchanged. | Pass |
| FR-16 | Add an overlap with the same lecturer in a different room and group. | Named lecturer clash returned 409. Entry count was unchanged. | Pass |
| FR-17 | Add an overlap for the same group with a different lecturer and venue. | Named student group clash returned 409. Entry count was unchanged. | Pass |
| FR-18 | Check the seeded draft's courses with zero scheduled minutes. | The seeded v3 course list contained two completely unscheduled courses, with required and scheduled minutes. | Pass |
| FR-19 | Submit the seeded clashing draft and a separate clash-free revision. | Version 3 returned 409. The clash-free revision became submitted. | Pass |
| FR-20 | Reject without comments, then with comments. Copy and resubmit the rejected version. | Blank rejection was refused. The rejection and comments stayed in history after copying and resubmitting. | Pass |
| FR-21 | Try to publish a submitted version. Then approve it with the committee account. | Publish before approval returned 409. Committee approval set the approved state. | Pass |
| FR-22 | Publish the approved version. Public metadata changes and the old version is superseded. | The new revision became public and version 1 became superseded. | Pass |
| FR-23 | Read the timetable filtered to SEN 300L and the lobby board without a cookie. | Both returned data. All filtered sessions matched SEN 300L. | Pass |
| FR-24 | Register an approved local roster account, attempt pending sign-in, activate from outbox and sign in. | Pending sign-in was refused. A local activation message was queued. The link worked once and sign-in then succeeded. | Pass |
| FR-25 | Sign in as a demo lecturer and read the profile and schedule. | Staff ID, name, email and allocated courses were returned. Every session belonged to the signed-in lecturer. | Pass |
| FR-26 | Run the scheduler at the configured 30- and 10-minute offsets and confirm course, time and venue in each alert. | Not run. The scheduled endpoint responded locally. Automated reminder evidence covers scheduling logic, with live delivery still open. | Not run |
| FR-27 | Revise and republish after adding sessions for a lecturer. Inspect the affected lecturer's notice. | The local outbox showed a change notice with the added sessions. | Pass |
| FR-28 | Read lineage, compare old and new publication and check the audit trail. | Version history retained the source and publication time. Comparison showed two additions and audit showed publication. | Pass |
| FR-29 | Submit student, lecturer and staff-recorded reports. Resolve and reply to the lecturer. | Each source appeared in the inbox. Resolution and reply appeared in the lecturer's view. | Pass |
| FR-30 | Try staff reads without a cookie and outside the caller's role. Check admin access. | Anonymous staff request returned 401. Disallowed lecturer and officer requests returned 403. Admin read Users. | Pass |

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

# 4. Plan 2 review findings and fixes

The Plan 2 handover records review of the server implementation against its plan, design and contract. The findings below are historical evidence. The automated run in this report also passed after those fixes.

| Finding | Recorded correction | Commit |
|---------|---------------------|--------|
| Critical. Lecturer verification needed to use the approved mailbox throughout registration. | Match roster email and recheck the current pending account and token during activation. | e66ee69 |
| Important. Activation or publication could become inconsistent with email queueing. | Write notification, state and audit changes together. | 324081f |
| Important. Overlapping retries could duplicate or incorrectly change a delivery result. | Use a provider idempotency key and guard updates to sent status. | 1f8772f |
| Important. Concurrent writes could affect publication or stale draft/workflow state. | Recheck state in guarded writes and supersede only in the target term. | 0ae160c, f04abdd |
| Important. Pages needed to handle no publication or no versions at all. | Return empty published data and render empty states across public, lecturer and staff views. | a501160, 7c34db7, f2df585 |
| Important. Expired sessions and incorrect passwords needed distinct handling. | Redirect expired staff sessions once. Keep invalid sign-in on the login page. | 564e204 |
| Important. Saturday and externally fixed entries needed consistent enforcement. | Include enabled Saturday in the grid. Lock fixed entries in the editor and API. | d04cc0d, 8e2376b |
| Important. A report with a stale link needed to save safely. | Drop the stale course attachment and scope lecturer report sessions to their account. | 960f8c6 |
| Important. Group reassignment needed to count as a change. | Include group reassignments in version diff and lecturer notices. | f95629c |

Plan 2 also recorded passing checks for a quoted room name, the Lagos weekday boundary, invalid cookies and an unknown session on a report. Its local browser walkthrough covered sign-in, dashboard, clash refusal, committee approval, drag-to-move, outbox information and the public page.

Deferred items from Plan 2 include stricter settings/media-type validation, a diagnostic count that can drift during overlapping cron runs, mock registration and access simplifications, a seed-file blank line, and admin creation of terms and initial drafts.

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

# 5. Analysis acceptance criteria

| Criterion from analysis section 11.7 | Evidence and status |
|--------------------------------------|---------------------|
| Authorised staff can maintain departments, programmes, courses, lecturers, allocations and rooms. | FR-01 to FR-09 passed locally. |
| A room, lecturer or group overlap cannot silently save. | FR-15 to FR-17 passed locally with 409 and unchanged entry counts. |
| Courses missing from the draft can be identified. | FR-18 passed with two completely unscheduled seeded courses. |
| The committee can record approval or rejection. | FR-19 to FR-21 passed across refusal, submission, rejection, resubmission and approval. |
| Students can view an approved timetable without accounts. | FR-22 and FR-23 passed on the local publication. |
| Lecturers can sign in and see only their own teaching. | FR-24, FR-25 and FR-30 passed locally. |
| Alerts are generated at the agreed timing and channel. | FR-27 passed for local change notices. Automated email/cron tests passed. Manual timed delivery and provider inbox verification are Not run. |
| Staff can revise and republish while retaining history. | FR-20, FR-22, FR-27 and FR-28 passed locally. |

# 6. Live deployment check

On 17 December 2026, the deployed system at [timetable.lodenix.dev](https://timetable.lodenix.dev) responded to the following smoke checks.

| Check | Result |
|-------|--------|
| Home page | Responded. |
| Sign-in page | Responded. |
| Public metadata | Responded. |
| Officer sign-in | Completed. |
| Officer dashboard | Loaded after sign-in. |

This check covers the named live paths only. It does not replace the full manual test set, load measurement, backup restore rehearsal or stakeholder acceptance. Email delivery remains in outbox mode because no email service key is set. No live message was sent.

# 7. Outstanding release checks

Production role walkthroughs, live mail to the controlled demo inbox, manual timing at both reminder offsets, backup restore and faculty-scale latency benchmarks are **Not run**. Confirm the agreed normal load and maximum dataset before judging the SRS response-time targets. Repeat the remaining checks after the required settings and operational arrangements are configured, and before faculty adoption.
