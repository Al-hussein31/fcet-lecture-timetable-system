# Lecture Timetable Management System

::::: {.columns}

::: {.column width="43%"}
![](public/img/crest.png){width=1.15in}

:::

::: {.column width="57%"}
{{TEAM_TABLE}}
:::

:::::

# 1. Contents

- **Problem and plan** · slides 3 to 5
- **Requirements** · slide 6
- **UML design** · slides 7 to 17
- **Interface, build, tests and release** · slides 18 to 21
- **Live demo and discussion** · slides 22 to 25

# 2. The timetable problem

- Manual preparation makes clashes and missing courses hard to spot.
- Room capacity and lab needs complicate placement.
- Students and lecturers need one published version they can trust.
- Timetable officers need to revise schedules with approval history.

# 3. Group 1 responsibilities

- Project managers and planners coordinated scope, milestones and risks.
- Analysts and designers carried the rules into the models and Figma screens.
- Programmers built the browser application, Worker and data layer.
- Testers, deployment and documentation prepared evidence, the release plan and the submission pack.

# 4. Project plan

| Stage | Dates in December 2026 |
|-------|------------------------|
| Planning | 1 to 3 |
| Analysis and SRS, 02 System Analysis Report and 03 SRS | 4 to 6 |
| Design, Figma and diagrams | 7 to 9 |
| Development | 10 to 14 |
| Testing | 15 to 16 |
| Live deployment on Cloudflare | 17 |
| Final review and handover | 18 |
| Buffer | 19 to 21 |
| Submission deadline | 22 |

::: notes
The project uses iterative delivery with stage reviews. Estimated incremental pilot cost is ₦0 on the Cloudflare Free plan.
:::

# 5. Requirements baseline

- 30 functional requirements and 16 non-functional requirements.
- Block overlapping rooms, lecturers and student groups.
- Show suitability warnings and incomplete course coverage.
- Give students public access after publication.
- Verify lecturer accounts and generate 30- and 10-minute reminders.

# Our UML design: 9 diagrams in 3 groups

::::: {.columns}

::: {.column width="60%"}
![](docs/diagrams/uml/png/00-all-diagrams.png){width=5.2in}
:::

::: {.column width="40%"}
- **Structural** · class, object, component, deployment
- **Behavioural** · use case, activity, statechart
- **Interaction** · sequence, collaboration
:::

:::::

::: notes
The structural diagrams show the records, software parts and hosting. The behavioural diagrams show what people do and how versions change. The interaction diagrams follow one add-session request through the application.
:::

# Class diagram

::::: {.columns}

::: {.column width="60%"}
![](docs/diagrams/uml/png/01-class.png){width=5.2in}
:::

::: {.column width="40%"}
- **What it shows**\
  Timetable entities and their relationships.
- **Where we used it**\
  SQL tables and shared modules.
- **Why it matters**\
  One entry can serve several groups.
:::

:::::

::: notes
Point to the filled diamond between version and entry. The group link lets one session serve several groups, and the shared modules work with those same linked records.
:::

# Object diagram

::::: {.columns}

::: {.column width="60%"}
![](docs/diagrams/uml/png/02-object.png){width=5.2in}
:::

::: {.column width="40%"}
- **What it shows**\
  A seeded CMP 307 session.
- **Where we used it**\
  Published version v1 in the seed data.
- **Why it matters**\
  We can follow one lecture from SQL to the timetable.
:::

:::::

::: notes
Start with entry e1032 and follow its links to the course, lecturer, room and CMP 300L group. The public timetable can assemble Tuesday’s 13:00 session from those records.
:::

# Component diagram

::::: {.columns}

::: {.column width="60%"}
![](docs/diagrams/uml/png/03-component.png){width=5.2in}
:::

::: {.column width="40%"}
- **What it shows**\
  Browser, Worker, data and email.
- **Where we used it**\
  Editor and Worker share clash rules.
- **Why it matters**\
  Both sides apply the same checks.
:::

:::::

::: notes
Follow the browser request through the API client and router. Point out the shared rule module used by both the editor and the Worker.
:::

# Deployment diagram

::::: {.columns}

::: {.column width="60%"}
![](docs/diagrams/uml/png/04-deployment.png){width=5.2in}
:::

::: {.column width="40%"}
- **What it shows**\
  Devices, Cloudflare and Resend.
- **Where we used it**\
  Worker assets, D1 binding and minute trigger.
- **Why it matters**\
  Each connection has its own deployment check.
:::

:::::

::: notes
Browsers and the lobby display use HTTPS, while the Worker reaches D1 through its binding. The minute trigger invokes the reminder job, and configured delivery calls Resend.
:::

# Use case diagram

::::: {.columns}

::: {.column width="60%"}
![](docs/diagrams/uml/png/05-use-case.png){height=3.55in}
:::

::: {.column width="40%"}
- **What it shows**\
  Which roles perform each task.
- **Where we used it**\
  Public pages and Worker route permissions.
- **Why it matters**\
  Each role gets the access it needs.
:::

:::::

::: notes
Point to the unauthenticated public timetable and the committee review action. The route table enforces those permissions on the server.
:::

# Activity diagram

::::: {.columns}

::: {.column width="60%"}
![](docs/diagrams/uml/png/06-activity.png){height=3.55in}
:::

::: {.column width="40%"}
- **What it shows**\
  Draft preparation through publication.
- **Where we used it**\
  Editor, committee review and notices.
- **Why it matters**\
  Shows who acts after a clash or rejection.
:::

:::::

::: notes
Follow the hard clash branch back to placement and the rejection branch back to a new draft. Coverage gaps stay visible to reviewers, and a clash-free draft can still be submitted with gaps.
:::

# Statechart

::::: {.columns}

::: {.column width="60%"}
![](docs/diagrams/uml/png/07-statechart.png){width=5.2in}
:::

::: {.column width="40%"}
- **What it shows**\
  Six states for a timetable version.
- **Where we used it**\
  Version routes and status in D1.
- **Why it matters**\
  Approval is required before publication.
:::

:::::

::: notes
Start at Draft and follow the guard that blocks submission with hard clashes. Rejection keeps its comments, while a later publication supersedes the previous publication for that term.
:::

# Sequence diagram

::::: {.columns}

::: {.column width="60%"}
![](docs/diagrams/uml/png/08-sequence.png){height=3.55in}
:::

::: {.column width="40%"}
- **What it shows**\
  The add-session request in order.
- **Where we used it**\
  Entry route and shared clash checker.
- **Why it matters**\
  A hard clash stops the write.
:::

:::::

::: notes
Read down the lifelines to the two outcomes. A hard clash returns 409 before a save. The diagram labels success 201, and the current Worker returns 200 with an entry ID.
:::

# Collaboration diagram

::::: {.columns}

::: {.column width="60%"}
![](docs/diagrams/uml/png/09-collaboration.png){width=5.2in}
:::

::: {.column width="40%"}
- **What it shows**\
  Add-session messages grouped by link.
- **Where we used it**\
  Editor, Worker, checker and D1.
- **Why it matters**\
  Shows who owns each exchange.
:::

:::::

::: notes
This is the same request as the sequence diagram. Follow the numbered messages along the links to see which participant calls the checker and which one writes the batch.
:::

# See every diagram live

::::: {.columns}

::: {.column width="46%"}
![](docs/deliverables/src/media/uml-canvas-qr.png){width=2.85in}
:::

::: {.column width="54%"}
[Open the UML canvas in draw.io](https://viewer.diagrams.net/?highlight=0000ff&nav=1&lightbox=1&title=FCET%20UML%20diagrams#Uhttps%3A%2F%2Fraw.githubusercontent.com%2FAl-hussein31%2Ffcet-lecture-timetable-system%2Fmain%2Fdocs%2Fdiagrams%2Fuml%2Ffcet-uml.drawio)

Scan the code to open the same page on your phone.
:::

:::::

::: notes
Use the viewer link to open the shared canvas. Zoom in on any diagram, or scan the code to follow on your own device.
:::

# 17. Figma and interface

::::: {.columns}

::: {.column width="57%"}
![Published timetable design.](docs/design/screens/public-timetable-1440.png){width=4.9in}
:::

::: {.column width="43%"}
- Shared colour, type and spacing tokens.
- Desktop week grid, mobile day view and lobby board.
- [Figma screens and prototype](https://www.figma.com/design/kq0bWpFk5lS7kJkH5Kk4W4)
- [FigJam models](https://www.figma.com/board/zzLV7rpQFw7jciyKxHex2G)
:::

:::::

# 18. Build and safeguards

- Plain HTML, CSS and JavaScript with a D1 SQL schema.
- JSON API, PBKDF2 password hashing and expiring HttpOnly sessions.
- Server-side role checks and guarded draft and approval writes.
- Minute schedule, notification outbox and optional demo inbox redirect.

# 19. Test evidence

| Check | Observed |
|-------|----------|
| Automated suite, run 15 to 16 December | **181 passed**, 0 failed |
| Manual HTTP cases on local Worker and D1 | **29 passed**, 1 Not run |
| Approval and publication | Revision rejected, corrected, approved and published locally |
| Live deployment check, 17 December | Home, sign-in, public metadata, officer sign-in and dashboard responded |
| Email and remaining release checks | Outbox mode is active because no email service key is set; timed email, load and recovery checks remain Not run |

# 20. Deployment status

- Live on Cloudflare from **17 December 2026**: [timetable.lodenix.dev](https://timetable.lodenix.dev).
- The home page, sign-in page, public metadata, officer sign-in and officer dashboard passed a live smoke check.
- Email delivery remains in outbox mode until an email service key is configured.
- Full role acceptance, live email, load measurement and backup recovery remain open checks.

# 21. Live demo sequence

Live pilot: [timetable.lodenix.dev](https://timetable.lodenix.dev)

1. Open the live public timetable and show the published view.
2. Sign in as officer and show the dashboard.
3. Use an isolated local copy at `http://localhost:8787` for the full seeded workflow: refused clash, revision, committee approval and publication.
4. Show the lecturer view and staff Outbox on the local demo. Live email remains disabled until a provider key is configured.

# 22. Local demo accounts

| Role | Username or staff ID | Password |
|------|----------------------|----------|
| Officer | subdean | Officer#2026 |
| Committee | dap | Committee#2026 |
| HOD | hod.csc | Hod#2026 |
| Lecturer | AUI/FCET/0102 | Lecturer#2026 |
| Administrator | admin | Admin#2026 |
| Student | No account needed | |

# 23. Lessons from the project

- Validate scheduling policy and faculty data before relying on conflict checks.
- Share the same rules between the editor and the server.
- Test empty publications, locked entries and overlapping staff actions.
- Keep delivery evidence explicit. The local outbox supports a safe rehearsal.

# 24. Q and A

**Which decisions belong to the timetable officer?**

We can walk through a clash, a committee decision or a lecturer notification.
