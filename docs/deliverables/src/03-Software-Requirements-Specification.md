% Software Requirements Specification

{{TEAM_TABLE}}

{{CONTENTS}}

# 1. Introduction

## 1.1 Purpose and scope

This specification defines what the FCET Lecture Timetable Management System must do and how the group will verify it. Its structure follows the IEEE 830 pattern of introduction, overall description and specific requirements. It is for the project team, timetable officers, committee and assessors.

The system supports academic records, manual schedule preparation, validation, approval, publication, lecturer services and issue handling. The public can read the approved timetable after publication. Automatic generation, student accounts, public holiday exceptions, external imports and scheduling other faculties are outside the scope.

## 1.2 Terms and references

| Term | Meaning |
|---|---|
| FCET | Faculty of Computing Engineering and Technology (FCET) |
| HOD | Head of Department |
| Version | A named snapshot of a term timetable and its workflow state |
| Hard clash | An overlapping room, lecturer or student group booking that blocks a write or submission |
| Warning | A suitability or scheduling concern that an officer can review and accept |
| Coverage | Scheduled minutes versus the required minutes for each active course of the term's semester |
| DFD / ERD | Data flow diagram / entity relationship diagram |
| Outbox / redirect | Local recording of email / delivery to a configured demo inbox |

The [System Analysis Report (document 02)](02-System-Analysis-Report.md) is the requirements baseline, especially sections 7 to 11 and 17. The Lecture Timetable System Build Design and API Contract refine the baseline and describe the application interfaces. The Test Report records execution evidence.

# 2. Overall description

## 2.1 Product perspective

A browser opens the public timetable, board or authenticated workspaces. A server accepts JSON requests and enforces role and state restrictions. D1 stores the timetable, academic records, accounts, issue reports and audit entries. A scheduled process generates reminders, and an email adapter handles the configured delivery mode.

FCET's academic structure is represented by Computer Science (CMP, SEN, CYB) and Data Science and Technology (INS). Programmes and course allocations are maintained as records. General courses use fixed sessions supplied by other faculties.

## 2.2 User classes

| User | Access and responsibilities |
|-----------------|----------------------------------------------------|
| Student or visitor | Read published timetable by programme and level, room or lecturer, view the board and send an unverified issue. |
| Lecturer | Register from the approved staff roster, verify email, sign in, see own courses and timetable, report issues and view alerts. |
| Timetable officer | Maintain academic records, assign rooms, edit and check drafts, submit, publish approved versions, revise and handle issues. |
| Committee member | Open submitted versions, review checks and coverage and record one approval or a rejection with comments. |
| HOD | Read staff records and timetable versions, and change room assignments within the authorised department scope. |
| Administrator | Maintain data and drafts, publish approved versions, manage users and settings, and review audit. Committee decisions require the committee role. |

## 2.3 Constraints and assumptions

- The pilot uses modern desktop and mobile browsers, plain HTML/CSS/JavaScript, relational SQL and Cloudflare hosting. The system is live at [timetable.lodenix.dev](https://timetable.lodenix.dev), with its deployment check dated 17 December 2026. Use Africa/Lagos for timetable rules and scheduled work.
- Authorised data owners supply accurate courses, allocations, student populations and facilities. The room inventory, workload and Friday prayer rules need faculty confirmation.
- The sample grid runs Monday to Friday from 08:00 to 18:00 with 30-minute steps. Saturday is configurable. The sample Friday block is 12:30 to 14:00 and produces a warning. Sessions repeat weekly during the term.
- A room borrowed from another faculty requires prior approval outside the system. Published schedules and lecturer delivery depend on internet access and provider availability.
- The current pilot starts from seeded term and version records. Term and initial draft setup through an admin screen remain follow-up work before routine operation.

## 2.4 Feasibility

Technically, the pilot combines the Worker, D1, a scheduled trigger and an email adapter without a separate server. Operationally, existing faculty roles can use the workflow after data validation, role training and nomination of an administrator. Economically, the Planning Document assumes ₦0 incremental pilot cash spend with existing resources, outbox email and Workers/D1 Free plan allowances. Faculty support, custom hosting or domain and paid email are uncosted. Production usage, backup capacity and service allowances require confirmation. [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) and [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/).

# 3. Specific requirements

## 3.1 External interfaces

The browser provides week and mobile day views, a print view, staff grids and forms, and a high-contrast lobby board. The Worker exchanges JSON with the browser. Write requests require the JSON content type, and staff requests use a session cookie. The email adapter queues publication, change, verification and reminder messages for outbox, redirect or live delivery. The pilot uses the outbox or approved demo inbox. Data exchange with spreadsheets and other university systems is future work.

## 3.2 Functional requirements

| ID | Requirement |
|-------|-----------------------------------------------------------------------|
| FR-01 | The system shall let authorised editors create, view, update and deactivate departments. |
| FR-02 | The system shall let authorised editors maintain programmes under a department. |
| FR-03 | The system shall support maintaining course code, title, programme links, level, semester and credit units. |
| FR-04 | The system shall classify a course as theory, practical or mixed and record the corresponding weekly hours. |
| FR-05 | The system shall maintain lecturer profiles with a unique staff ID, name and official roster email. |
| FR-06 | The system shall maintain term-specific lecturer-course allocations, including cross-department teaching and multiple lecturers per course. |
| FR-07 | The system shall maintain student groups by programme and level, with population and an optional course enrolment cap. |
| FR-08 | The system shall maintain rooms with name, capacity, hall or lab type, facilities and external status. |
| FR-09 | The system shall permit authorised room assignment to a department and enforce HOD department scope. |
| FR-10 | The system shall let an authorised editor select a room for a session and see its availability, capacity, type, facilities and department assignment. |
| FR-11 | The system shall let authorised editors add, edit, move, delete and review entries in a draft. Non-draft versions shall be read-only for editing. |
| FR-12 | A session shall record course, lecturer, one or more student groups, room, day, start, end and session kind. An external general session may omit an FCET lecturer. |
| FR-13 | The system shall support different session durations and theory/practical splits within the teaching grid. It shall flag differences from configured guidelines. |
| FR-14 | The system shall use credit units, level, course type, population and external fixed sessions in preparation. Fixed sessions shall remain locked. It shall identify suitability, allocation and blocked-time warnings. |
| FR-15 | The system shall block a conflicting room booking within the same version on save or submit. Two fixed general sessions may share a room. |
| FR-16 | The system shall block overlapping sessions for the same lecturer within the same version on save or submit. |
| FR-17 | The system shall block overlapping sessions with any shared student group within the same version, including fixed general sessions. |
| FR-18 | The system shall list unscheduled and partly scheduled active courses and their required versus scheduled minutes. Coverage gaps remain visible to reviewers. |
| FR-19 | The system shall let an authorised editor submit a draft to the committee after hard clashes are resolved. |
| FR-20 | The system shall let one committee member approve or reject a submitted version, require rejection comments and allow correction in a new draft while retaining history. |
| FR-21 | The system shall require committee approval before a version may be published and enforce the transition on the server. |
| FR-22 | The system shall let authorised editors publish an approved version for students and lecturers, superseding the previous publication in the same term. |
| FR-23 | The system shall expose a read-only published timetable and board without requiring a student account. |
| FR-24 | The system shall let a lecturer on the approved roster register using the matching official email and a password, activate via an email link, and sign in with staff ID and password. The lecturer shall see their own courses and schedule. |
| FR-25 | The system shall show a lecturer their staff ID, name, official university email and allocated courses. |
| FR-26 | The system shall generate reminders at 30 and 10 minutes before a published lecture in the current term, including course, time and venue. Production delivery targets the official email. Demo delivery follows the configured safe mode. |
| FR-27 | The system shall let authorised editors revise and republish a timetable and notify affected lecturers of changes to their teaching. |
| FR-28 | The system shall retain publication and revision history, support comparison and generate initial publication or change notices for affected lecturers. |
| FR-29 | The system shall accept lecturer reports, staff-recorded issues and rate-limited unverified student reports, and let authorised staff review, respond and update status. |
| FR-30 | The system shall enforce authentication and role permissions for protected operations and restrict personal data to the authorised account or staff role. |

Two sessions overlap when they are on the same weekday and each starts before the other ends. Adjacent sessions can share a room, lecturer or group. Sessions with invalid times or missing required references are rejected. Room capacity uses the course maximum when provided, otherwise it uses the sum of the selected group populations. Room type, capacity, blocked times, allocation and duration are warning checks. The server repeats validation when saving and submitting.

## 3.3 Non-functional requirements

| ID | Requirement and verification target |
|-------|-----------------------------------------------------------------------|
| NFR-01 | Users shall be able to perform the primary tasks from labelled views with clear feedback. Use status text and icons as well as colour, and review role walkthroughs. |
| NFR-02 | Timetable views and clash checks shall remain responsive under agreed normal faculty usage. Measure representative actions using NFR-13 and NFR-14. |
| NFR-03 | A failed multi-record write shall leave the related timetable or workflow state consistent. Exercise failure and concurrent-write cases. |
| NFR-04 | Published data shall be available when needed, subject to network and hosting availability. Agree the availability target and measure it during deployment. |
| NFR-05 | Protect accounts with salted password hashing, expiring sessions and server-side role checks. |
| NFR-06 | Expose only published timetable data to the public and restrict lecturer and administrative information to appropriate roles. |
| NFR-07 | Validate required fields and preserve valid relationships between courses, lecturers, groups, rooms and entries. |
| NFR-08 | Allow authorised maintenance of academic records without application code changes. |
| NFR-09 | Allow authorised changes to session duration, session kind, rooms and configurable scheduling rules. |
| NFR-10 | Support common modern browsers on desktop and mobile. Verify the browser/device matrix before release. |
| NFR-11 | Record the actor, action and date/time of submit, approve, reject, publish and revise operations. |
| NFR-12 | Support administrator-defined backups and restoration. Confirm retention and rehearse a restore before faculty use. |
| NFR-13 | At least 95% of timetable page requests shall complete within 3 seconds under agreed normal faculty load. |
| NFR-14 | A clash check shall complete within 5 seconds at the agreed maximum faculty dataset. |
| NFR-15 | Send a scheduled or change alert within one minute of its configured trigger, subject to email service availability. Verify timing and transport in the target environment. |
| NFR-16 | Deny lecturer access to personal timetable data until registration is verified and the account is active. |

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

# 4. Analysis models

## 4.1 System boundary

Students, lecturers, the timetable officer, committee, HOD, administrator and email service interact across the system boundary. The officer supplies schedule changes, the committee returns a decision and public users receive the publication.

![Figure 1. Context diagram.](docs/diagrams/out/01-context.png){width=6.65in}

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

## 4.2 Data flow diagram, level 0

The high-level processes separate academic records, timetable preparation, and approval and publication. The diagram shows academic, timetable, and user and alert stores. Issue reporting appears in the context and use cases.

![Figure 2. Level 0 data flow diagram.](docs/diagrams/out/02-dfd-level0.png){height=8in}

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

## 4.3 Data flow diagram, level 1

Record inputs are validated and stored before the officer can use them in a draft. Timetable preparation combines course and room data, entry details and clash rules. The review flow records decisions and controls publication.

![Figure 3. Level 1, maintain academic information.](docs/diagrams/out/03-dfd-level1-p1.png){width=6.65in}

![Figure 4. Level 1, create and validate a timetable.](docs/diagrams/out/04-dfd-level1-p2.png){width=5.5in}

![Figure 5. Level 1, review, approve and publish.](docs/diagrams/out/05-dfd-level1-p3.png){width=6.65in}

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

## 4.4 Use cases and data relationships

The use cases show the actions available to each actor. The logical ERD distinguishes the course, its term allocation and each scheduled entry. Programme-course and entry-group links support shared teaching.

![Figure 6. Use case diagram.](docs/diagrams/uml/png/05-use-case.png){width=6.6in}

The full UML set is in the System Design Report and on the [shared draw.io canvas](https://viewer.diagrams.net/?highlight=0000ff&nav=1&lightbox=1&title=FCET%20UML%20diagrams#Uhttps%3A%2F%2Fraw.githubusercontent.com%2FAl-hussein31%2Ffcet-lecture-timetable-system%2Fmain%2Fdocs%2Fdiagrams%2Fuml%2Ffcet-uml.drawio).

![Figure 7. Logical entity relationship diagram.](docs/diagrams/out/07-erd-logical.png){width=6.65in}

# 5. Requirements traceability

API paths below are relative to `/api`. Browser filenames are relative to `public/` and test filenames to `tests/`. A named test file provides relevant coverage and can exercise a related component or boundary. The Test Report lists the actual case results and open checks.

| FR | Screen | API route or check | Test file |
|-------|---------------------|-------------------------------|-------------------------|
| FR-01 | admin/structure.html | GET and POST /departments, PUT and DELETE /departments/:id | worker-records.test.js |
| FR-02 | admin/structure.html | GET and POST /programmes, PUT and DELETE /programmes/:id | worker-records.test.js, sample-data.test.js |
| FR-03 | admin/courses.html | GET and POST /courses, PUT and DELETE /courses/:id | worker-records.test.js |
| FR-04 | admin/courses.html | POST /courses, PUT /courses/:id | worker-records.test.js, sample-data.test.js |
| FR-05 | admin/lecturers.html | GET, POST /lecturers, PUT /lecturers/:id | worker-records.test.js |
| FR-06 | admin/courses.html | GET, POST /allocations, PUT, DELETE /allocations/:id | sample-data.test.js, worker-records.test.js |
| FR-07 | admin/groups.html, admin/courses.html | GET, POST /groups, PUT /groups/:id, PUT /courses/:id | sample-data.test.js, clash.test.js |
| FR-08 | admin/rooms.html | GET, POST /rooms, PUT /rooms/:id | worker-records.test.js, rooms.test.js |
| FR-09 | admin/rooms.html | PUT /rooms/:id/department | worker-records.test.js |
| FR-10 | admin/timetable.html | GET /rooms, POST /versions/:id/entries | rooms.test.js, worker-versions.test.js |
| FR-11 | admin/timetable.html | GET /versions/:id, POST, PUT and DELETE on entries | worker-versions.test.js, move.test.js |
| FR-12 | admin/timetable.html | POST /versions/:id/entries, GET /versions/:id | worker-versions.test.js, expand.test.js |
| FR-13 | admin/timetable.html | POST /versions/:id/entries, GET /versions/:id/check | clash.test.js, move.test.js |
| FR-14 | admin/timetable.html | GET /versions/:id/check, POST /versions/:id/entries | clash.test.js, worker-versions.test.js |
| FR-15 | admin/timetable.html | POST /versions/:id/entries, POST /versions/:id/submit | clash.test.js, worker-versions.test.js |
| FR-16 | admin/timetable.html | POST /versions/:id/entries, POST /versions/:id/submit | clash.test.js, worker-versions.test.js |
| FR-17 | admin/timetable.html | POST /versions/:id/entries, POST /versions/:id/submit | clash.test.js, worker-versions.test.js |
| FR-18 | admin/timetable.html, admin/dashboard.html | GET /versions/:id/check, GET /dashboard | clash.test.js, worker-versions.test.js |
| FR-19 | admin/versions.html | POST /versions/:id/submit | worker-versions.test.js |
| FR-20 | admin/review.html, admin/versions.html | POST /versions/:id/approve, /reject and /revise | worker-versions.test.js |
| FR-21 | admin/versions.html | POST /versions/:id/publish | worker-versions.test.js |
| FR-22 | admin/versions.html, index.html | POST /versions/:id/publish, GET /public/meta | worker-versions.test.js, worker-public-auth.test.js |
| FR-23 | index.html, board.html | GET /public/meta, /public/timetable and /public/board | worker-public-auth.test.js, board.test.js |
| FR-24 | register.html, verify.html, login.html, lecturer/my-timetable.html | POST /auth/register, /auth/verify and /auth/login, GET /me/timetable | worker-public-auth.test.js, worker-records.test.js |
| FR-25 | lecturer/profile.html | GET /me/timetable | worker-records.test.js |
| FR-26 | admin/outbox.html, lecturer/my-timetable.html | Scheduled handler, GET /notifications and /me/notifications | email-cron.test.js |
| FR-27 | admin/versions.html, admin/outbox.html | POST /versions/:id/revise and /publish, GET /notifications | worker-versions.test.js, diff.test.js |
| FR-28 | admin/versions.html, admin/outbox.html | GET /versions, /versions/compare and /notifications, POST /versions/:id/publish | worker-versions.test.js, diff.test.js |
| FR-29 | index.html, lecturer/issues.html, admin/issues.html | POST /public/issues, /me/issues and /issues, PUT /issues/:id | worker-public-auth.test.js, worker-records.test.js |
| FR-30 | login.html, admin/users.html, staff and lecturer pages | POST /auth/login, GET /auth/me, PUT /users/:id, protected routes | worker-public-auth.test.js, worker-records.test.js |

Acceptance is assessed against the original analysis criteria for records maintenance, clash prevention, coverage, committee decisions, anonymous public access, lecturer isolation, alerts and revision history. See the Test Report for the case-by-case mapping and any production checks still open.
