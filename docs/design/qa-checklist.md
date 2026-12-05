# Design QA checklist (Plan 1, Task 10)

Checked on 5 December 2026 in the ego lite browser against the local preview (`npm run dev`), with sample data.
Widths: 390 px (phone, through `public/dev/frame.html`), 1440 px (laptop), 1920 px (lobby TV, board only).

| Check | Result | How it was checked |
|---|---|---|
| No page-level sideways scroll at 390 px | Pass (all 23 pages) | Frame check script measured document width and every element edge. Settings overflowed once (credit table); fixed by wrapping it in a scroll box. An absolutely positioned screen-reader label escaped the table box; fixed with `position: relative` on scroll boxes. |
| Wide grids and tables scroll inside their own box | Pass | `.wg-scroll` and `.table-wrap` use `overflow-x: auto` |
| Long course titles and names truncate with an ellipsis | Pass | Truncated `.wg-title` elements counted; each card keeps the full text in `title` and `aria-label` |
| Empty states show a message | Pass | Lecturer on sabbatical (public view), lecturer with nothing today, board on Sunday ("Next teaching day: Monday 08:00"), committee with nothing to review, issues with no matches |
| Clashes shown with icon and text, not only colour | Pass | Cards show a warning icon and the word "Clash" (amber "Check" for warnings); problem list items have an icon |
| Keyboard: every control reachable with a visible focus ring | Pass | Tabbed through the public page: skip link, brand, nav, actions, filters all show the green ring |
| Dialogs take focus and close on Escape | Pass | Opened a lecture with Enter; focus moved into the dialog; Escape closed it |
| Text contrast at least 4.5:1 | Pass | `tests/tokens.test.js` checks text, status and programme colours; board amber is over 7:1 |
| No JavaScript errors | Pass (all 23 pages) | Error listener injected before each page load |
| No stray "null" or "undefined" text | Pass | Page text scanned on 17 key pages after switching every page to `setContent()` |
| No em dashes in any file | Pass | searching every file for the em dash character (Unicode U+2014) finds nothing |
| Print: one landscape page per week, no navigation | Pass | Print media emulated on the public timetable; one-hour cards show code and title only on paper |
| Reduced motion respected | Pass by design | `base.css` turns animations off under `prefers-reduced-motion`; board flips are animations |
| Whole workflow works across pages | Pass | Committee approves version 2, officer publishes, public page shows version 2, outbox lists 4 "Timetable updated" emails, version 1 shows "Replaced" |

## Known limits of the design phase (fixed in Plan 2)

- Data lives in the browser tab (mock server). `?reset` on any page starts again from the sample data.
- Drag to move a session in the editor is planned for Plan 2; editing uses the session dialog.
- Sign-in in mock mode is not secure; Plan 2 adds hashed passwords and secure session cookies.

## Independent review (5 Dec 2026) and fixes

A separate reviewer agent checked the code and the screenshots. Fixed, each with a test or a browser check:

| Finding | Fix |
|---|---|
| Open redirect still possible with hidden characters (`?next=/%09/evil.example`) | `safeNext()` resolves the address like the browser and keeps it only if it stays on this site (tests for tab, newline, carriage return) |
| Courses and rooms added on Records pages crashed the editor; a failed save left half a session behind | Sessions are built from the live records; every failed save is rolled back (tests) |
| Phones could not see Saturday classes | Day picker offers teaching days plus any day with lectures (browser check after publishing version 2) |
| The plan's API table had drifted from the mock; pages parsed ids | `docs/api-contract.md` written from the mock; pages use `no` and `level`, never parse ids |
| Borrowed rooms (business rule 13) unusable and never clash-checked | Borrowed rooms offered for every course (ranked last) and checked for clashes; only general courses at fixed times share the Main Auditorium (tests) |
| Sessions could run past 18:00 | Refused by the form and the mock (test) |
| Deactivated records still offered; unknown `?v=`; wrong role looped to login | Filtered out; falls back to newest version; login explains the role problem |
| Empty week message below the fold | Message now sits above the grid, "No lectures this week for this selection." |
| "Now" line read as a strikethrough | Line drawn behind the cards, time label at the left |
| Board "Free" text too faint (2.96:1) | Uses the board's dim colour (about 4.8:1), larger; phones get "Until" and "Next" labels |
| CYB amber looked like the warning colour | CYB is now magenta |
| Committee could not open truncated cards; raw statuses in pickers; "Staff sign in" on the sign-in page | Read-only details dialog; plain labels everywhere; button hidden on that page |
| Dialog titles shared one id; board headings outside the table | Unique id per dialog; headings inside the table |
| Register page hard-coded the email domain | Read from Settings |

## Plan 2 server checks

Final review suite `npm test` passed all 181 tests. The local Worker smoke test used a fresh D1 database in a temporary directory. Email ran in outbox mode.

| Check | Result | How it was checked |
|---|---|---|
| First publication and empty versions | Pass | No publication returns null metadata and empty public feeds. Public, lecturer and staff page modules render their empty states. The design preview returns the corresponding empty shapes. |
| Session expiry and role checks | Pass | Session tokens are hashed at rest. Expired and forged cookies return `user: null`, staff endpoints return 401, wrong roles return 403, and concurrent 401 responses trigger one sign-in redirect. |
| Lecturer registration and verification | Pass | Registration uses the staff roster mailbox. Activation links expire and work once. A failed activation email insert rolls back registration. |
| Quoted names and stale issue links | Pass | A room with apostrophes and quotes saves, reads back exactly and can be scheduled. Missing or replaced session references still allow reports with a null course code. |
| Timetable editor and approval | Pass | Draft changes and audit rows commit together. Clashes and stale writes are refused, fixed general lectures stay locked, and enabled Saturdays appear in metadata. The local Worker accepted a free save, submission, committee approval and publication. |
| Publication and reminders | Pass | Publication, superseding and email queueing commit together. Tests cover group reassignments, retry idempotency and Sunday 23:30 UTC counting as Monday in Lagos. Local D1 served the new publication, recorded the notices in the outbox and answered the scheduled endpoint. |
| D1 limits | Pass | Boundary checks cover at most 100 bound parameters per statement. The invocation check counts each D1 batch as one query, including the 12 statements in `loadState`. [Cloudflare D1 limits](https://developers.cloudflare.com/d1/platform/limits/) |
