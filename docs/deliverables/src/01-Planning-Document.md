% Planning Document

{{TEAM_TABLE}}

{{CONTENTS}}

# 1. Executive summary

The Lecture Timetable Management System is a browser application for preparing, checking, approving, publishing and revising lecture timetables in the Faculty of Computing Engineering and Technology (FCET), Al-Hikmah University, Ilorin. It gives the timetable officer a structured workspace, helps prevent room, lecturer and student group clashes, records committee decisions, and gives students and lecturers a consistent view of the published schedule.

The project responds to an analysis of the current faculty process. The timetable is prepared manually twice in an academic session, and the timetable officer estimated that a complete faculty timetable takes about two months to prepare. The officer combines course, lecturer, student population, room and scheduling information, then publishes a PDF. The analysis report records risks of manual error, clashes, unsuitable room allocation, missing courses, slow change communication and the absence of automated lecturer reminders. These findings came mainly from an interview and a review of the released timetable. Direct observation and broader stakeholder validation were still pending in the analysis report, so operational rules and data must be confirmed with faculty owners before the system is used for real timetable operations.

The agreed pilot covers FCET data and roles. Staff maintain academic records and construct sessions manually. The application checks hard clashes on save and submission, reports room and course coverage warnings, supports committee review and publication, keeps version and audit history, and provides a public timetable, room board, lecturer view, issue reporting and notification outbox. It does not generate a timetable automatically or decide academic policy.

The project uses iterative and incremental development with stage reviews. Planning runs from 1 to 3 December, analysis from 4 to 6 December, design from 7 to 9 December, development from 10 to 14 December, testing from 15 to 16 December, live deployment on Cloudflare on 17 December, and final review and handover on 18 December 2026. The schedule reserves 19 to 21 December as a buffer and sets 22 December as the submission deadline. The system is live at [timetable.lodenix.dev](https://timetable.lodenix.dev). The test report records the test results and the 17 December live deployment check. Email delivery remains in outbox mode until an email service key is configured.

The plan defines the scope, objectives, stakeholders, work packages, milestones, team roles, RACI, communications, feasibility, estimates, resources, risks, quality controls, change process, deliverables and acceptance criteria. The cost estimate is a planning allowance in Naira, not a quotation or a record of actual spending. Production use depends on approved faculty data, verified operating rules, access ownership, mail configuration and a rehearsed backup and recovery procedure.

# 2. Background and problem statement

## 2.1 Background

The System Analysis Report describes FCET timetable preparation as a manual process led by the Sub-Dean or Faculty Timetable Officer. The timetable is prepared twice in an academic session. The officer gathers department and programme information, courses and lecturer allocations, student populations, room and laboratory details, credit units, practical requirements, student levels and general courses whose times are fixed by other faculties. The officer manually assigns days, times and venues, checks coverage and clashes, compiles a PDF and distributes it through the faculty platform. The timetable committee, chaired by the Director of Academic Planning, approves the prepared timetable.

A timetable must satisfy several constraints at once. The same lecturer, room or student group cannot have overlapping sessions. Room capacity and facilities must suit the expected class and session type. Some general courses have externally fixed times. A lecturer can teach across departments, and room allocation involves both departmental ownership and individual course placement. Correcting one session may affect other sessions and the copies already circulated.

The analysis report is an initial evidence baseline, not a completed operational study. It records an interview and review of a released timetable. The course allocation list was not available for review, the room capacities and facilities still require verification, some approval and scheduling policies require confirmation, and no direct observation or additional HOD, lecturer and student validation had yet been documented. The project therefore uses sample records for demonstration and treats operational data approval as a release condition.

## 2.2 Problem statement

The manual process requires the timetable officer to combine distributed information and repeatedly check interdependent constraints. This takes considerable time and creates opportunities for omissions, conflicting bookings and unsuitable room choices. PDF distribution and manual communication can leave users with different revisions. Lecturers do not currently have automated reminders. The faculty needs a controlled workflow that assists preparation and validation, preserves human authority over scheduling decisions, records approval and publication, and gives users one current published timetable.

| Current difficulty | Operational effect | Planned system response |
|--------------------|--------------------|-------------------------|
| Manual compilation of many records | Long preparation and repeated checking | Structured records and a single timetable workspace |
| Overlapping assignments | Lecturer, room or student group clashes | Shared checks in the editor and server, with hard conflicts blocked |
| Incomplete or inaccurate records | Missing courses or incorrect session details | Required fields, course coverage checks and visible warnings |
| Room capacity and practical needs | A session may not suit its venue | Show room capacity, type, facilities and allocation status |
| Revisions shared by informal channels | Users may consult an old copy | Version history, controlled approval and publication |
| No automated lecture alerts | Lecturers rely on manual reminders | Scheduled alert generation and a notification outbox |

## 2.3 Project rationale

The project is an academic pilot to demonstrate a complete, traceable timetable workflow. It reduces avoidable clerical checks while leaving academic decisions with authorised faculty roles. A browser interface avoids a separate desktop installation. Public read access supports students without accounts, while role checks protect staff functions and lecturer specific information. The implementation and its evidence are described in the requirements, design, test and user guide documents.

# 3. Aim and SMART objectives

## 3.1 Aim

To design, build and evaluate a secure browser based Lecture Timetable Management System that supports FCET timetable preparation, conflict checking, committee approval, publication, revision and timely access to current schedule information.

## 3.2 SMART objectives

| Objective | Measure and evidence | Date | Status at project close |
|-----------|----------------------|----------------------|---------------------------|
| Complete the pilot boundary, stakeholder roles, requirements and unresolved operating rules. | Approved scope and traceable requirements, with unconfirmed policies clearly marked. | 4 to 6 December | Analysis and requirements are documented; faculty validation remains necessary before operational use. |
| Produce a reviewed interface, data model, architecture and workflow design. | Screen designs, diagrams, schema, API contract and design review notes. | 7 to 9 December | Design complete. |
| Deliver a working pilot for records, session placement, conflict checks, review, publication and role based views. | Demonstration against the agreed functional requirements using fictional records. | 10 to 14 December | Build complete. |
| Verify the application and record exceptions. | Full automated test run; manual requirement cases; explicit status for checks requiring provider or faculty access. | 15 to 16 December | Test report records 181 automated tests passed and 29 of 30 manual cases passed, with one not run. |
| Confirm the live deployment and record a smoke check. | HTTPS home, sign-in, public data and authorised staff access respond; deployment settings and remaining limitations are recorded. | 17 December | The system is live on Cloudflare; the deployment check is recorded in the test report. |
| Submit a consistent project pack and acceptance record. | Planning, requirements, design, test, user guide and presentation sources agree on scope, status and limitations. | 18 December | Final review and handover complete; 19 to 21 December remain as buffer before the 22 December deadline. |

Testing, live deployment review, and handover have separate dates because a public endpoint does not prove every functional, privacy, email, recovery or performance requirement.

# 4. Scope

## 4.1 Included

| Area | Pilot coverage |
|------|----------------|
| Faculty records | FCET departments, programmes, courses, course links, lecturers, allocations, student groups and rooms. |
| Timetable preparation | Manual creation and revision of sessions with course, lecturer, group, day, time and room references. |
| Validation | Required field checks, lecturer, group and room clash prevention, room suitability warnings and course coverage feedback. |
| Workflow | Drafts, submission, committee approval or rejection, comments, revisions, publication and audit history. |
| User access | Public timetable and room board; lecturer sign in and personal schedule; role scoped staff workspaces. |
| Communication | Publication and change notifications, lecture reminder scheduling, issue reporting and staff outbox review. |
| Pilot operation | Deployment on Cloudflare Workers and D1 using the configured pilot environment and fictional demonstration records. |
| Project evidence | Requirements, design, test evidence, user guide, presentation, diagrams and rebuildable document sources. |

The system supports staff decisions. It does not decide course ownership, assign teaching loads, approve policy exceptions or assign a room without an authorised user selecting it.

## 4.2 Excluded

| Exclusion | Reason or boundary |
|-----------|--------------------|
| Automatic timetable generation or optimisation | The pilot assists manual placement and validation; generation is not implemented. |
| Timetabling other faculties | The scope is FCET. Fixed external general course sessions may be represented as constraints or reference sessions. |
| Negotiating shared rooms with other faculties | The system can record room allocation information but does not negotiate access. |
| Student accounts | Students use the published read only timetable without signing in. |
| University wide academic policy decisions | Breaks, credit unit rules, special cases and workload policies remain faculty decisions. |
| Live email delivery in the current configuration | Email remains in outbox mode because no email service key is configured. |
| Routine faculty operations and service commitments | Availability targets, support ownership, data stewardship and recovery arrangements require institutional approval. |
| Import of unapproved real data | The pilot uses fictional or explicitly approved data only. |

# 5. Stakeholders and stakeholder analysis

Stakeholders supply information, make decisions, use the timetable or are affected by it. The analysis report distinguishes timetable preparation by the officer from committee approval. It also describes HOD involvement in departmental room allocation and academic information.

| Stakeholder | Interest and authority | Influence | Engagement and access |
|-------------|------------------------|-----------|-----------------------|
| Sub-Dean / Timetable Officer | Prepares the faculty timetable, maintains schedule information and resolves scheduling issues. | High | Validate workflow and data needs; use authorised editing, checking, submission and publication functions. |
| Timetable Committee | Reviews a submitted timetable and records approval or rejection. | High | Confirm review criteria and decision steps; use committee review access. |
| Director of Academic Planning | Chairs the timetable committee according to the analysis report. | High | Confirm approval authority and institutional handover expectations. |
| Dean and Heads of Department | Coordinate departmental information and room assignments; provide or confirm academic records. | High | Validate department data, room capacity, facilities and cross department arrangements; use scoped review access. |
| System administrator | Maintains accounts, settings and authorised system configuration. | High | Own access control, settings, outbox mode and operational checks. |
| Lecturers | Teach allocated courses and need an accurate personal timetable and notices. | Medium | Validate lecturer views, allocations, notification content and issue reporting. |
| Students | Consult the published timetable and may report an issue. | Medium | Review the public timetable on mobile and desktop; no student account is required. |
| Project team | Plans, analyses, designs, builds, tests, prepares deployment and documentation. | High for delivery | Use agreed work packages, reviews, version control and evidence handovers. |
| Email service provider | Delivers notices when a provider is configured. | Medium | Verify credentials, delivery response and failure handling before live mail is enabled. |
| Cloudflare platform | Hosts the Worker, static assets, D1 database and scheduled job. | Medium | Monitor usage and platform limits; retain a recovery and export plan. |

The system analysis evidence has known limits. It records a single primary interview and a released timetable review. Before faculty adoption, the officer and relevant HODs should validate the operational process, room inventory, course list, class populations, shared courses, approval route and data permissions. Lecturer and student walkthroughs should validate usability and the accuracy of public and personal views.

# 6. SDLC model and justification

The project uses an iterative and incremental SDLC with stage reviews. The team establishes a scope and requirements baseline, then designs, builds, tests and reviews short increments. Each increment is checked against the requirements and the people who will use it. A stage review records evidence, open questions and any accepted change before the next handover.

This model suits the project because the scheduling rules and room policies need stakeholder validation, while users benefit from seeing a working interface early. The timetable includes linked records, validation rules and a multi role approval process, so the team can test these parts separately before presenting the whole workflow. Iteration also lets a discovered gap, such as room ownership or lecturer isolation, be corrected and retested without rewriting a complete specification.

The model includes stage gates for control:

1. **Analysis gate:** scope, source evidence, requirements and unresolved rules are recorded.
2. **Design gate:** interface, data structure, access boundaries and workflow are reviewed.
3. **Build gate:** each feature is implemented against the requirements and reviewed.
4. **Test gate:** automated and manual evidence is recorded, with unrun checks identified.
5. **Release gate:** deployment configuration, smoke evidence, email mode and recovery status are documented.
6. **Handover gate:** guides, known limitations, ownership and acceptance evidence are reviewed.

The project schedule assigns live deployment to 17 December. Testing, the live deployment check, and handover remain separate review gates.

# 7. Work breakdown structure

| WBS | Work package and main activities | Output and exit evidence | Lead role |
|------|----------------------------------|-------------------------|-----------|
| 1.0 | Project coordination: set scope, schedule, assumptions, budget and review points. | Planning baseline, decision record and risk register. | Project Manager and Planner |
| 2.0 | Analysis: review the manual process, interview evidence, stakeholder needs, business rules and requirement priorities. | System analysis and traceable SRS with open questions. | System Analyst |
| 3.0 | Design: map workflows, model data, define API boundaries, create screen prototypes and review mobile and desktop layouts. | Approved design report, diagrams, schema, contract and screens. | Designer with System Analyst |
| 4.0 | Application build: implement records, timetable editing, checks, version workflow, role access and user views. | Working browser application, Worker routes, database schema and sample data. | Programmer |
| 5.0 | Verification: run automated tests, manual requirement cases, role walkthroughs and issue retests. | Test report, test logs, defects and known limitations. | Tester |
| 6.0 | Deployment: configure the Worker, static assets, D1 binding and scheduled job; deploy and check public and staff paths. | Live pilot, configuration record and smoke evidence. | Deployment with Programmer |
| 7.0 | Documentation and handover: produce planning, analysis, requirements, design, test, user and presentation documents. | Consistent source documents and final review pack. | Documentation |
| 8.0 | Acceptance and closeout: review success criteria, unresolved risks, privacy, recovery and ownership. | Acceptance decision or explicit conditions for follow up. | Project Manager with stakeholders |

Dependencies run from analysis to design, from design to implementation, and from implementation to verification. Deployment can begin with a pilot build, but acceptance depends on the test, access, data and recovery evidence. Documentation is maintained throughout and reconciled at final review.

# 8. Project schedule and milestones

## 8.1 Gantt schedule

The chart shows the agreed phase windows. A filled block marks the scheduled phase.

**Figure 1. Project Gantt, December 2026**

| Work package | 1-3 Dec | 4-6 Dec | 7-9 Dec | 10-14 Dec | 15-16 Dec | 17 Dec | 18 Dec | 19-21 Dec | 22 Dec |
|--------------|---------|---------|---------|-----------|-----------|--------|--------|-----------|--------|
| Planning | ███ | | | | | | | | |
| Analysis and SRS | | ███ | | | | | | | |
| Design | | | ███ | | | | | | |
| Development | | | | █████ | | | | | |
| Testing | | | | | ██ | | | | |
| Live deployment on Cloudflare | | | | | | ◆ | | | |
| Final review and handover | | | | | | | ◆ | | |
| Buffer | | | | | | | | ███ | |
| Submission deadline | | | | | | | | | ◆ |

Testing runs and checks are dated 15 to 16 December. The live deployment check is dated 17 December. The system is live at [timetable.lodenix.dev](https://timetable.lodenix.dev).

## 8.2 Milestones

| Milestone | Date | Exit evidence | Status |
|-----------|---------------|---------------|------------------------------|
| Planning | 1 to 3 December | Scope, evidence review, initial schedule and risks. | Complete. |
| Analysis and SRS | 4 to 6 December | Requirements and unresolved rules recorded. | Complete; faculty validation remains necessary before operational use. |
| Design review | 7 to 9 December | Screens, architecture, data model, API and workflow reviewed. | Complete. |
| Development complete | 10 to 14 December | Working pilot and traceable features. | Complete. |
| Test review | 15 to 16 December | Automated results, manual cases and exceptions recorded. | Complete; one manual requirement case is marked Not run. |
| Live deployment check | 17 December | Live configuration and smoke checks recorded. | Complete; the system is live on Cloudflare. |
| Final review and handover | 18 December | Document pack, demonstration and acceptance conditions reviewed. | Complete. |
| Buffer | 19 to 21 December | Reserved time for final corrections and submission preparation. | Reserved. |
| Submission deadline | 22 December | Final project pack submitted. | Deadline. |

The 17 December live check covers the home page, sign in page, public metadata, officer sign in and officer dashboard. It does not establish live email delivery, recovery, load performance, faculty scale operation or user acceptance across all stakeholder groups.

# 9. Team organisation, roles and RACI

## 9.1 Organisation and responsibilities

The project is organised around eight work roles: Project Manager, Planner, System Analyst, Designer, Programmer, Tester, Deployment and Documentation. The private roster is read by the document build script and inserted into the generated cover and team assignment table. Names and matric numbers are not stored in this tracked source file.

{{TEAM_ROLES}}

Workstream leads coordinate handovers with the Project Manager. The Planner maintains the baseline and risk status. The System Analyst keeps requirements and policy questions traceable. The Designer aligns screens and models with those requirements. The Programmer owns implementation and technical fixes. The Tester records independent evidence and retests. Deployment records environment and release checks. Documentation keeps the reports, guide and presentation consistent.

## 9.2 RACI assignment

R means Responsible for doing the work, A means Accountable for the result, C means Consulted before a decision, and I means Informed of progress. The role counts in the generated matrix are taken from the private team roster at build time. The cover and team assignment table maps those roles to the rostered members.

{{RACI_MATRIX}}

One accountable role is assigned to each package. A work package can have more than one responsible, consulted or informed role. Project decisions that affect scope, dates, cost or acceptance are recorded for review by the Project Manager and relevant stakeholder.

# 10. Communication plan

| Audience | Purpose and content | Channel and timing | Owner | Record |
|----------|---------------------|--------------------|-------|--------|
| Project team | Progress, blockers, task handover, risks and decisions. | Short asynchronous check in on active work days; working review at each milestone. | Project Manager | Decision and action log. |
| Timetable Officer | Validate workflow, timetable fields, room handling, conflict policy and pilot records. | Requirements and review sessions at analysis, test and acceptance gates. | System Analyst | Confirmed requirements and open question list. |
| Committee | Confirm submission, review, approval, rejection and publication expectations. | Workflow walkthrough before acceptance. | Project Manager | Decision record and acceptance evidence. |
| HODs | Validate department records, room allocation, capacities and facilities. | Review during data validation and before any real data load. | System Analyst | Approved record checklist. |
| Lecturers | Check personal timetable, allocations, notices and issue reporting. | Role walkthrough during testing. | Tester | Feedback and defect log. |
| Students or representatives | Check timetable discovery, mobile view and issue reporting. | Public view walkthrough before acceptance. | Tester | Usability notes without unnecessary personal details. |
| Deployment and operations contacts | Confirm environment, service key, limits, support, backup and recovery. | Release review and before operational use. | Deployment | Configuration and recovery checklist. |
| Project assessor | Present scope, design, test evidence, live status and limitations. | Final review on 18 December. | Project Manager and Documentation | Final presentation and submission pack. |

Messages should be concise, dated and action oriented. Decisions that change scope, access or policy must be captured in the change record rather than left only in chat.

# 11. Feasibility study

| Dimension | Assessment | Conditions and action |
|-----------|------------|----------------------|
| Technical | Feasible for a bounded pilot. The implementation uses browser HTML, CSS and JavaScript, Cloudflare Workers, D1, static assets and a scheduled trigger. The repository has a shared clash checker, API, schema, sample data and automated tests. | Confirm free tier usage against expected traffic and database size. Configure and verify the production binding and scheduled job. |
| Economic | Low incremental cost is feasible if existing devices and free software are used. The pilot hosting estimate is zero Naira on the Cloudflare Free plan, subject to its service limits. | Internet and printing are provisional group allowances, not quotes. Recheck any ongoing or paid service before faculty adoption. |
| Operational | A role based workflow can support timetable officers, committee members, HODs, lecturers and public readers. Familiar browser access reduces installation needs. | Confirm record ownership, administrator, training, support, room policy, change approvals, availability expectations and recovery procedure. |
| Schedule | The project timeline runs from planning on 1 to 3 December through submission on 22 December: analysis 4 to 6, design 7 to 9, development 10 to 14, testing 15 to 16, live deployment 17, final review and handover 18, and buffer 19 to 21 December. | Keep testing, live deployment review and handover as separate gates. |
| Legal and privacy | The system handles staff identity, official email, account and timetable information. The Nigeria Data Protection Act 2023 provides the national personal data protection framework. | The university data owner should confirm lawful purpose, notice, access, retention, processor arrangements and any assessment needed before real personal data is loaded. This plan is not a legal compliance determination. |

Cloudflare Workers and D1 are available on free and paid plans. The Free plan has usage and storage limits, and services can fail when a limit is reached. The pilot estimate assumes low demonstration traffic and no paid email or custom domain. The provider limits and prices should be checked at release because they may change. See the official [Workers pricing and limits](https://developers.cloudflare.com/workers/platform/pricing/) and [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) pages.

# 12. Budget and cost estimate

The amounts below are provisional project planning estimates in Naira, not supplier quotations, actual expenses or a statement of market price. They assume existing personal computers, no paid software, no custom domain, low pilot use within the Cloudflare Free plan, a short project period and a small set of printed review copies.

| Item | Planning estimate | Basis and assumption |
|------|-------------------|----------------------|
| Hardware | ₦0 incremental | Existing team devices are used; no new purchase is included or priced. |
| Software | ₦0 | Open source runtime and build tools, existing GitHub access and free design accounts are assumed. |
| Hosting | ₦0 | Cloudflare Workers and D1 Free plan for low pilot use; allowance can change if limits are exceeded. |
| Internet | ₦30,000 | Provisional group allowance for project period connectivity and data top ups; confirm against receipts. |
| Printing | ₦15,000 | Provisional allowance for a limited number of final review copies; obtain a local quote before printing. |
| Subtotal of estimated cash items | ₦45,000 | Internet plus printing allowances. |
| Contingency | ₦4,500 | 10 percent of estimated cash subtotal, rounded to the nearest ₦500. |
| Estimated incremental cash total | ₦49,500 | Planning total only. It excludes team time, existing devices and any future paid service. |

No labor cost is assigned because the work is a student group project and no wage rate was provided. The estimate does not include paid email delivery, domain purchase, paid hosting, hardware acquisition, institutional operation or long term support. Before spending, replace the allowances with actual quotes or receipts and seek approval from the responsible project owner.

# 13. Resource plan and tools

## 13.1 People and time

The roster assigns two members to each of the eight project roles. Role assignments and named team membership are injected into generated documents from the ignored private roster. Time is coordinated around the WBS and the agreed milestone dates. Each workstream lead is responsible for making a reviewable output, listing open dependencies and handing the result to the next role.

## 13.2 Technical resources

| Resource | Use | Control |
|----------|-----|---------|
| Existing laptops or desktops | Source editing, local application, diagram and document builds. | Keep work in the project repository and avoid storing unnecessary personal data. |
| Node.js and Wrangler | Development server, Worker execution and test scripts. | Use the repository requirements and record the version used for test evidence. |
| Browser and mobile viewport | Role walkthroughs, responsive layout and public access checks. | Use fictional data for screenshots and testing. |
| Cloudflare Worker, Static Assets and D1 | Host the pilot application and timetable database. | Monitor plan limits; restrict account access; document binding and restore settings. |
| Git and GitHub | Source history, branch reviews and issue tracking. | Use named work branches, review changes and protect credentials. |
| draw.io (diagrams.net) | Draw the nine UML diagrams on one canvas. | Keep the canvas source and PNG exports with the project. |
| Mermaid and Pandoc | Render the analysis and physical database diagrams and build Word and PowerPoint deliverables. | Keep diagram and Markdown sources with the project. Generated final files remain ignored. |
| Figma | Screen prototypes and design review. | Link the reviewed artifacts from the project documents. |
| Email service integration | Optional notification delivery. | Keep outbox mode until an authorised provider key and destination are configured and tested. |

## 13.3 Tools and technologies

The application uses plain HTML, CSS and JavaScript in the browser, Cloudflare Workers for the application API, Cloudflare D1 with SQLite semantics for data, and a Cron Trigger for scheduled reminders. Shared browser and server rules reduce divergence in clash checks. Node's built in test runner runs the project suite. Wrangler supports local development and deployment. Git tracks sources; GitHub hosts the repository and review workflow. We use draw.io (diagrams.net) for UML and Figma for the UI prototypes. Mermaid holds the analysis and physical database diagrams. Pandoc builds the Word and PowerPoint files using reference templates. [View the UML canvas](https://viewer.diagrams.net/?highlight=0000ff&nav=1&lightbox=1&title=FCET%20UML%20diagrams#Uhttps%3A%2F%2Fraw.githubusercontent.com%2FAl-hussein31%2Ffcet-lecture-timetable-system%2Fmain%2Fdocs%2Fdiagrams%2Fuml%2Ffcet-uml.drawio).

# 14. Risk register

Likelihood and impact use Low, Medium and High. The owner role tracks the response and raises changes that affect the baseline.

| Risk | Likelihood | Impact | Owner role | Mitigation and response |
|------|------------|--------|------------|-------------------------|
| Course, lecturer, group or room data is outdated or incomplete. | Medium | High | System Analyst | Obtain data owner approval, validate references and populations, and use fictional data until approval. |
| Room capacities, facilities or allocation rights are incorrect. | Medium | High | Planner | Confirm the inventory with HODs; make room mismatches visible; do not treat a warning as approval. |
| Scheduling policy is unclear or changes between departments. | High | High | Project Manager | Maintain an open policy list; record decisions; keep adjustable values configurable and avoid hard coding unconfirmed practice. |
| Early deployment is mistaken for full acceptance. | Medium | High | Project Manager | Keep test and final review gates; publish test status and limitations; identify the pilot as a demonstration until accepted. |
| Hard clash or access defect reaches release. | Medium | High | Tester | Run automated and manual checks, test roles and edge cases, review fixes and retest before acceptance. |
| Unauthorised user sees staff or lecturer data. | Medium | High | Programmer | Enforce server side role checks, scoped queries, secure sessions, access review and minimal data exposure. |
| Real personal data is loaded without approval or a clear purpose. | Medium | High | System Analyst | Use fictional records by default; require data owner approval, user notice, access scope and retention decision before import. |
| Email key is absent, invalid or sends to an unintended recipient. | High | Medium | Deployment | Keep outbox mode; validate an authorised test destination; inspect failures and sender configuration before enabling delivery. |
| Free tier limits or platform changes interrupt service. | Medium | Medium | Deployment | Check usage and limits, keep an export and recovery plan, and obtain approval before moving to paid service. |
| A database reset or failed update destroys pilot records. | Low | High | Programmer | Restrict reset scripts to local or disposable databases; create a verified production backup and rehearse restore before real data use. |
| Low adoption or user confusion leads to parallel copies. | Medium | Medium | Documentation | Provide role specific guidance, demonstrate the published view and agree one source of truth before operational use. |
| Limited time leaves evidence or handover incomplete. | Medium | High | Planner | Track dependencies, keep evidence alongside work and use the 19 to 21 December buffer for final corrections before the 22 December deadline. |

# 15. Quality assurance plan

Quality is checked against requirements, design, the test report and the agreed acceptance criteria. Testing is performed against fictional or approved pilot records. Defects are recorded with a reproducible case, expected result, actual result, severity, owner and retest outcome.

| Quality area | Planned check | Evidence and acceptance |
|---------------|---------------|------------------------|
| Requirements coverage | Link each functional requirement to a screen, route, test or explicit exception. | Traceability is present in the SRS and test report. |
| Clash and coverage rules | Exercise room, lecturer and group overlaps, adjacency, fixed external sessions, warnings and unscheduled courses. | Hard conflicts are rejected; warnings are visible; coverage gaps can be identified. |
| Workflow integrity | Test draft, submission, rejection comments, revision, approval, publication and history. | Only valid role and state transitions succeed; history remains available. |
| Access and privacy | Test anonymous reads, staff roles, HOD scope and lecturer isolation. | Public data is limited to published information; protected routes reject unauthorised requests. |
| Usability | Walk through public, lecturer, officer, committee, HOD and admin tasks on desktop and mobile sizes. | Main labels, feedback, empty states and key actions are understandable to intended users. |
| Data integrity | Exercise required references, duplicate identifiers, room ownership and schema constraints. | Invalid records are rejected and valid relationships persist. |
| Notification behavior | Test outbox, reminder scheduling logic, change summaries, retries and configured provider separately. | Outbox behavior is safe; live mail is accepted only after key and inbox checks. |
| Deployment | Check the live home page, sign in page, public metadata, officer sign in and dashboard. | Evidence dated 17 December 2026 is recorded in the test report. |
| Recovery and performance | Agree dataset and load, measure key actions, export and rehearse restore. | Remains an open release check until a target and successful evidence are recorded. |

The current report records 181 automated tests passing and 29 of 30 manual functional requirement cases passing, with one case not run. The live deployment check adds evidence for selected production routes. It does not replace the unrun timed reminder check, live email test, faculty scale performance check, backup restore rehearsal or stakeholder acceptance. The test report is the authoritative record for detailed outcomes.

# 16. Change control and configuration management

The approved plan, SRS, design and acceptance criteria form the project baseline. A proposed change records the request, reason, affected requirements or files, impact on schedule, cost, quality, privacy and dependencies, decision owner and test evidence. The Project Manager coordinates review. Changes to academic policy require the relevant faculty authority. Accepted changes are made in source control and reflected in the affected documents.

Git is the configuration record. Work is made on task branches, changes are reviewed before integration, and commits describe the source change without personal identifiers. GitHub issues or the project action log record defects and decisions. The repository configured user identity is retained for commits. No deployment branch is merged or changed as part of this documentation task. Secrets and provider keys remain in environment or dashboard configuration and are never placed in source.

Release configuration records the Worker environment, D1 binding, static asset settings, scheduled trigger, mail mode and any configured provider variables without recording secret values. Schema changes to a persistent database use reviewed migrations. The schema reset script is only for a fresh or disposable database. A release is identified by the reviewed commit and its smoke evidence.

# 17. Deliverables

| Deliverable | Purpose | Location or evidence |
|-------------|---------|----------------------|
| Planning Document (01) | Scope, schedule, organization, budget, resources, risks and acceptance. | Planning source and generated Word file. |
| System Analysis Report (02) | Current process, findings, requirements sources and open validation questions. | [02 analysis source](02-System-Analysis-Report.md) and generated Word file. |
| Software Requirements Specification (03) | Functional and non functional requirements and traceability. | SRS source and generated Word file. |
| System Design Report (04) | Architecture, data, workflow, security and interface design. | Design report source and generated Word file. |
| Application source and database schema | Working pilot and reproducible structure. | Repository source, public files, Worker routes and SQL. |
| Diagram and design sources | Nine UML diagrams, analysis and database figures, and UI prototypes. | [draw.io UML canvas](https://viewer.diagrams.net/?highlight=0000ff&nav=1&lightbox=1&title=FCET%20UML%20diagrams#Uhttps%3A%2F%2Fraw.githubusercontent.com%2FAl-hussein31%2Ffcet-lecture-timetable-system%2Fmain%2Fdocs%2Fdiagrams%2Fuml%2Ffcet-uml.drawio), Mermaid sources, rendered figures and Figma UI references. |
| Test Report (05) | Automated, manual, live check and outstanding evidence. | Test report source and generated Word file. |
| User Guide (06) | Role based access and task guidance. | User guide source and generated Word file. |
| Presentation Deck (07) | Project summary, demonstration flow, status and discussion. | Presentation source and generated PowerPoint file. |
| Live pilot | Deployed application for a controlled demonstration. | [Live URL](https://timetable.lodenix.dev). |

Generated Word, PowerPoint and PDF deliverables are local outputs and are excluded from version control. Their tracked Markdown and diagram sources are the rebuildable record.

# 18. Success criteria and acceptance

The project is successful when the system and evidence demonstrate the agreed pilot workflow and make the remaining limits clear.

| Criterion | Acceptance evidence | Current evidence or open condition |
|-----------|---------------------|------------------------------------|
| Staff can maintain the records needed for timetable preparation. | Role walkthrough and record test cases. | Manual local cases are recorded in the Test Report. |
| Hard clashes cannot be silently saved or submitted. | Automated and manual tests for room, lecturer and group conflicts. | The automated suite passed all 181 tests. Manual results and remaining checks are recorded in the test report. |
| Warnings and course coverage gaps are visible. | Seeded cases demonstrate capacity, room type and unscheduled course feedback. | Recorded in the test report. |
| Committee decisions and publication are controlled. | Submit, reject, revise, approve and publish sequence with history. | Local manual workflow evidence is recorded. |
| Students can find the published timetable without an account. | Public page and filters load; published metadata is available. | Live public metadata check recorded on 17 December. |
| Lecturers see only their assigned timetable. | Lecturer role walkthrough and cross account access test. | Local isolation tests are recorded; confirm with approved stakeholder accounts before operation. |
| The live pilot responds for public and officer paths. | Dated smoke check. | Home, sign in, public metadata, officer sign in and dashboard responded on 17 December 2026. |
| Notices are safe and delivery behavior is known. | Outbox and provider checks, with failure handling reviewed. | Outbox mode is active; live email delivery awaits an email service key and controlled destination. |
| Real faculty use has operational ownership. | Approved records, access, privacy, support, backup and recovery decisions. | Not yet accepted by this project plan; remains a condition for operational adoption. |

The Project Manager compiles evidence and exceptions. The relevant faculty stakeholders decide whether the pilot meets their needs. Acceptance must identify any conditions, unresolved risks, data owner and support owner. The live deployment and passing tests are evidence inputs, not a substitute for that decision.

# 19. Assumptions and constraints

## 19.1 Assumptions

- FCET is the sole faculty scope for the pilot.
- The timetable officer and faculty data owners can confirm approved courses, allocations, populations, room details and policies before operational use.
- General courses fixed by another faculty can be represented as constraints or external sessions supplied by the responsible owner.
- Existing team devices, Internet access, GitHub and free development tools are available for the project period.
- The current pilot can use Cloudflare Workers and D1 within free plan limits.
- Sample records remain fictional unless a data owner approves a specific operational dataset.
- Faculty roles retain authority over scheduling, approval and publication decisions.

## 19.2 Constraints

- The project schedule runs from planning on 1 December through the submission deadline on 22 December 2026, with a buffer from 19 to 21 December.
- The system is a manual planning aid and has no automatic timetable generator.
- The application depends on Internet access and the hosting provider.
- The Free plan has usage, CPU and storage limits; exceeding a limit can interrupt service or require paid capacity.
- Email delivery is not active until an authorised service key and destination are configured.
- The analysis evidence has unresolved data and policy questions. This plan does not claim completed stakeholder validation that the analysis report marked pending.
- No custom domain, hardware purchase, supplier quote or staff labor price is included in the estimate.
- The project does not establish a university service level, support rota, retention period or approved backup policy.

# 20. References

1. Group 1. *[System Analysis Report: Lecture Timetable Management System](02-System-Analysis-Report.md)* (document 02). December 2026. Analysis baseline for the current process, stakeholders, problems, requirements and evidence limits.
2. Group 1. *FCET Lecture Timetable System Analysis Report*. Project analysis document, December 2026. Read only source reviewed for the background, current process, stakeholders, problems and evidence limitations.
3. Group 1. *Software Requirements Specification: Lecture Timetable Management System* (document 03). December 2026. Requirements, priorities, business rules and acceptance criteria.
4. Group 1. *System Design Report: Lecture Timetable Management System* (document 04). December 2026. Architecture, data model, security and workflow.
5. Group 1. *Test Report: Lecture Timetable Management System* (document 05). December 2026. Automated and manual test evidence and outstanding checks.
6. Group 1. *User Guide: Lecture Timetable Management System* (document 06). December 2026. Role based system instructions.
7. Cloudflare. [Workers pricing and usage limits](https://developers.cloudflare.com/workers/platform/pricing/). Accessed December 2026.
8. Cloudflare. [D1 platform limits](https://developers.cloudflare.com/d1/platform/limits/). Accessed December 2026.
9. Federal Republic of Nigeria. [Nigeria Data Protection Act 2023](https://ndpc.gov.ng/wp-content/uploads/2024/03/Nigeria_Data_Protection_Act_2023.pdf). Nigeria Data Protection Commission. Accessed December 2026.
10. FCET Lecture Timetable Management System source repository. README, design diagrams and project configuration. December 2026.
