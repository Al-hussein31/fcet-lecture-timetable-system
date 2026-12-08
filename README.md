<p align="center">
  <img src="public/img/crest.png" alt="Al-Hikmah University crest" width="120">
</p>

<h1 align="center">FCET Lecture Timetable Management System</h1>

<p align="center">Plan, review, and publish a clash-checked faculty timetable.</p>

<p align="center">
  <img src="https://img.shields.io/badge/tests-181%20passing-2ea44f" alt="181 tests passing">
  <img src="https://img.shields.io/badge/Cloudflare-Workers-F38020?logo=cloudflare&logoColor=white" alt="Cloudflare Workers">
  <img src="https://img.shields.io/badge/Cloudflare-D1-F38020?logo=cloudflare&logoColor=white" alt="Cloudflare D1">
  <img src="https://img.shields.io/badge/JavaScript-plain%20JS%20%7C%20no%20frameworks-F7DF1E?logo=javascript&logoColor=222" alt="Plain JavaScript, no frameworks">
  <img src="https://img.shields.io/badge/runtime%20dependencies-0-2ea44f" alt="Zero runtime dependencies">
  <img src="https://img.shields.io/badge/Node.js-22.5%2B-339933?logo=nodedotjs&logoColor=white" alt="Node.js 22.5 or newer">
</p>

<p align="center">
  <strong><a href="https://timetable.lodenix.dev">Live demo</a></strong>
  &nbsp;|&nbsp; <a href="https://github.com/Al-hussein31/fcet-lecture-timetable-system">GitHub repository</a>
  &nbsp;|&nbsp; <a href="https://www.figma.com/design/kq0bWpFk5lS7kJkH5Kk4W4">Figma design</a>
  &nbsp;|&nbsp; <a href="https://www.figma.com/board/zzLV7rpQFw7jciyKxHex2G">FigJam diagrams</a>
  &nbsp;|&nbsp; <a href="docs/api-contract.md">API contract</a>
</p>

## Table of contents

- [About](#about)
- [Screenshots](#screenshots)
- [Features](#features)
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Project structure](#project-structure)
- [Testing](#testing)
- [Project documents](#project-documents)
- [Design materials and diagrams](#design-materials-and-diagrams)
- [UML diagrams](#uml-diagrams)
- [Roadmap](#roadmap)
- [Credits](#credits)

## About

Planning a faculty timetable means fitting courses, student groups, lecturers, rooms, and teaching hours together. Manual changes can create double bookings or leave required teaching unscheduled. This system gives staff one workflow to build a timetable, check clashes and course coverage, submit a version for committee review, and publish the approved timetable. Students can browse the published timetable without signing in, and lecturers receive timetable updates and lecture reminders by email.

The project is for the Faculty of Computing Engineering and Technology (FCET) at Al-Hikmah University, Ilorin. This is the Group 1 SDLC project for the faculty.

**Project group:** Group 1, FCET.

## Screenshots

| Public timetable | Room board |
| --- | --- |
| <img src="docs/design/screens/public-timetable-1440.png" alt="Public timetable with programme and level filters" width="480"> | <img src="docs/design/screens/board-1920.png" alt="Room board showing current and next bookings" width="480"> |

| Timetable officer dashboard | Committee review |
| --- | --- |
| <img src="docs/design/screens/staff-dashboard-1440.png" alt="Timetable officer dashboard with clashes, coverage, room use, and activity" width="480"> | <img src="docs/design/screens/staff-review-1440.png" alt="Committee review page for a submitted timetable version" width="480"> |

| Lecturer timetable |
| --- |
| <img src="docs/design/screens/lecturer-my-timetable-1440.png" alt="Lecturer view of today's class and weekly timetable" width="480"> |

## Features

### Students

- Browse the published timetable by programme and level, room, or lecturer without an account.
- View the room board to see current and upcoming room bookings.
- Print or save the timetable as a PDF and report a timetable problem.

### Lecturers

- View their own published teaching week, assigned courses, and current or upcoming lectures.
- Receive email notifications when a timetable is published or their sessions change, plus scheduled pre-lecture reminders.
- Report an issue about a session.

### Timetable officer

- Maintain departments, programmes, courses, lecturers, student groups, rooms, and course allocations.
- Create and revise timetable versions, add or move sessions, and review clashes, warnings, and course coverage.
- Submit a clash-free draft to the committee, then publish it after approval.
- Triage student and lecturer reports, check the email outbox, and review the audit log.

### Committee

- Review submitted timetable versions alongside clash checks, warnings, and course coverage.
- Approve a submission or reject it with comments for the timetable officer.

### HOD

- View the staff dashboard, timetable versions, and faculty records.
- Assign rooms to their own department or return department rooms to shared use.

### Admin

- Manage user account status and roles.
- Configure teaching days and hours, blocked periods, grid steps, reminder offsets, email mode, and the demo account panel.
- Review the audit log.

## Architecture

![Architecture diagram showing the browser, Cloudflare Worker, D1 database, shared clash checks, and reminder job](docs/diagrams/out/16-architecture.png)

The Cloudflare Worker in `src/` serves the static pages and handles the `/api/` routes. Cloudflare D1 stores timetable, account, and settings data. A Cron Trigger runs `src/cron.js` every minute to check the published timetable for reminders that are due and process the email queue. The browser editor and Worker both use `public/js/shared/clash.js` for the room, lecturer, and student-group clash rules, so hard clashes block saves and submission consistently.

## Tech stack

| Area | Technology | Use |
| --- | --- | --- |
| Browser interface | HTML, CSS, plain JavaScript | Static pages and client-side interactions, with no framework |
| Application server | Cloudflare Workers | Serves static assets and the JSON API |
| Database | Cloudflare D1 (SQLite) | Stores accounts, timetable records, versions, settings, and notifications |
| Scheduled work | Cloudflare Cron Triggers | Runs lecture reminders every minute |
| Local development | Wrangler | Runs the Worker and local D1 database |
| Scripts and tests | Node.js 22.5 or newer | Runs project scripts and Node's built-in test runner |
| Runtime dependencies | None | `package.json` contains scripts and no runtime packages |

## Getting started

**Live system:** [timetable.lodenix.dev](https://timetable.lodenix.dev). The application is live on Cloudflare.

You need Node.js 22.5 or newer and the [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/) available in your shell.

Create and seed the local database, then start the application at `http://localhost:8787`:

```bash
npm run db:reset   # create the local database and load the realistic sample data
npm start          # the whole system at http://localhost:8787
```

Keep `npm start` running. From a second terminal, run the unit and server tests with Node's built-in test runner (Node 22.5 or newer):

```bash
npm test
```

Sign in with a demo account (shown on the sign-in page):

| Role | Staff ID / username | Password |
|---|---|---|
| Timetable Officer (Sub-Dean) | `subdean` | `Officer#2026` |
| Timetable Committee (Chair) | `dap` | `Committee#2026` |
| Head of Department | `hod.csc` | `Hod#2026` |
| Lecturer (Dr. Aminat Yusuf) | `AUI/FCET/0102` | `Lecturer#2026` |
| System Administrator | `admin` | `Admin#2026` |

These are demo accounts for graders. The administrator can hide the panel in Settings.

Without an email service key, every email is recorded on the staff **Outbox** page and nothing is sent. To try the reminder job locally, run `wrangler dev --test-scheduled` and open `http://localhost:8787/__scheduled`.

### Design preview (no server)

The design phase ran on sample data inside the browser, and that mode still works for design reviews and Figma captures: run `npm run preview:mock`, then add `?mock` to any address.

| Add to the address | What it does |
|---|---|
| `?as=officer` (or `committee`, `hod`, `lecturer`, `admin`) | Opens the page signed in as that demo role |
| `?reset` | Starts again from the original sample data |
| `?scenario=review` | Puts version 2 in front of the Timetable Committee, to demo approval |
| `?server` | Back to the real server for this tab |

`?at=2026-12-07T10:15` works in both modes on the board and My timetable: pretend it is that time (Lagos).

Other commands:

```bash
npm run sample                      # rebuild the sample timetable from public/js/mock/sample-data.js
npm run seed                        # rebuild db/seed.sql from the same sample data
bash scripts/render-diagrams.sh     # turn docs/diagrams/*.mmd into SVG and PNG (needs Google Chrome)
```

## Project structure

```text
.
├── db/                 D1 schema and sample seed data
├── docs/               API contract, design materials, SDLC plans, and diagrams
├── public/             HTML pages, CSS, browser JavaScript, fonts, and images
│   ├── admin/          Staff pages for timetable and records management
│   ├── css/            Stylesheets and design tokens
│   ├── img/            University crest and interface images
│   ├── js/             Page modules, mock preview, and shared browser logic
│   └── lecturer/       Lecturer pages
├── scripts/            Sample data and diagram generation scripts
├── src/                Cloudflare Worker application
│   ├── lib/            Database, session, email, audit, and response helpers
│   ├── routes/         API route handlers
│   ├── cron.js          Scheduled lecture reminder job
│   └── index.js         Worker entry point and route access checks
├── tests/              Unit, browser-module, and Worker/API tests
├── package.json        Project commands
└── wrangler.toml       Worker, D1, assets, and Cron configuration
```

## Testing

Run the full suite with `npm test`. It uses Node's built-in test runner and covers shared timetable rules, browser modules, and Worker/API behavior with an in-memory D1 test helper. The latest result recorded in the [design QA checklist](docs/design/qa-checklist.md) is 181 passing tests.

## Project documents

- **Rebuildable Markdown sources:** [01 Planning Document](docs/deliverables/src/01-Planning-Document.md), [02 System Analysis Report](docs/deliverables/src/02-System-Analysis-Report.md), [03 Software Requirements Specification](docs/deliverables/src/03-Software-Requirements-Specification.md), [04 System Design Report](docs/deliverables/src/04-System-Design-Report.md), [05 Test Report](docs/deliverables/src/05-Test-Report.md), [06 User Guide](docs/deliverables/src/06-User-Guide.md) and [07 Presentation Deck](docs/deliverables/src/07-Presentation-Deck.md). Run [`scripts/build-docs.sh`](scripts/build-docs.sh) to build the Word and PowerPoint files locally.
- The finished `.docx`, `.pptx` and `.pdf` files are kept off GitHub on purpose. The member list in `docs/private/team.md` is also kept off GitHub on purpose; the build script reads it locally when preparing deliverables.
- **API:** [API contract](docs/api-contract.md), which documents routes, roles, request bodies, and response shapes.

## Design materials and diagrams

- **Design:** [design QA checklist](docs/design/qa-checklist.md), [Figma import guide](docs/design/figma-import.md), and [design screenshots](docs/design/screens/).
- **Diagram sources:** [Mermaid source files](docs/diagrams/) and rendered PNG/SVG files in `docs/diagrams/out/`.

The Mermaid source diagrams present in the repository are: [01 context](docs/diagrams/01-context.mmd), [02 DFD level 0](docs/diagrams/02-dfd-level0.mmd), [03 DFD level 1 P1](docs/diagrams/03-dfd-level1-p1.mmd), [04 DFD level 1 P2](docs/diagrams/04-dfd-level1-p2.mmd), [05 DFD level 1 P3](docs/diagrams/05-dfd-level1-p3.mmd), [06 use case](docs/diagrams/06-use-case.mmd), [07 logical ERD](docs/diagrams/07-erd-logical.mmd), [08 database schema](docs/diagrams/08-db-schema.mmd), [09 class](docs/diagrams/09-class.mmd), [10 object](docs/diagrams/10-object.mmd), [11 add-session sequence](docs/diagrams/11-seq-add-session.mmd), [12 approval sequence](docs/diagrams/12-seq-approval.mmd), [13 reminder sequence](docs/diagrams/13-seq-reminder.mmd), [14 version state](docs/diagrams/14-state-version.mmd), [15 prepare activity](docs/diagrams/15-activity-prepare.mmd), [16 architecture](docs/diagrams/16-architecture.mmd), [17 deployment](docs/diagrams/17-deployment.mmd), and [18 network](docs/diagrams/18-network.mmd). Diagram rendering uses the checked-in [Mermaid config](docs/diagrams/mermaid-config.json) and [Puppeteer config](docs/diagrams/puppeteer-config.json). The crest cutout helper is [cutout-crest.py](docs/design/source/cutout-crest.py).

## UML diagrams

<img src="docs/diagrams/uml/png/00-all-diagrams.png" alt="Thumbnail of the nine UML diagrams on one draw.io canvas" width="640">

- [View the whole canvas (no sign-in)](https://viewer.diagrams.net/?highlight=0000ff&nav=1&lightbox=1&title=FCET%20UML%20diagrams#Uhttps%3A%2F%2Fraw.githubusercontent.com%2FAl-hussein31%2Ffcet-lecture-timetable-system%2Fmain%2Fdocs%2Fdiagrams%2Fuml%2Ffcet-uml.drawio)
- [Open the canvas in the draw.io editor](https://app.diagrams.net/#Uhttps%3A%2F%2Fraw.githubusercontent.com%2FAl-hussein31%2Ffcet-lecture-timetable-system%2Fmain%2Fdocs%2Fdiagrams%2Fuml%2Ffcet-uml.drawio)
- [View the source file on GitHub](https://github.com/Al-hussein31/fcet-lecture-timetable-system/blob/main/docs/diagrams/uml/fcet-uml.drawio)

- [Class](docs/diagrams/uml/png/01-class.png)
- [Object](docs/diagrams/uml/png/02-object.png)
- [Component](docs/diagrams/uml/png/03-component.png)
- [Deployment](docs/diagrams/uml/png/04-deployment.png)
- [Use case](docs/diagrams/uml/png/05-use-case.png)
- [Activity](docs/diagrams/uml/png/06-activity.png)
- [Statechart](docs/diagrams/uml/png/07-statechart.png)
- [Sequence](docs/diagrams/uml/png/08-sequence.png)
- [Collaboration](docs/diagrams/uml/png/09-collaboration.png)

## Roadmap

| Phase | Dates | Status |
|-------|-------|--------|
| Planning | 1 to 3 December 2026 | Done |
| Analysis and SRS | 4 to 6 December 2026 | Done, [02 System Analysis Report](docs/deliverables/src/02-System-Analysis-Report.md) and [03 Software Requirements Specification](docs/deliverables/src/03-Software-Requirements-Specification.md) |
| Design, Figma and diagrams | 7 to 9 December 2026 | Done |
| Development | 10 to 14 December 2026 | Done |
| Testing | 15 to 16 December 2026 | Done |
| Live deployment on Cloudflare | 17 December 2026 | Done, live at [timetable.lodenix.dev](https://timetable.lodenix.dev) |
| Final review and handover | 18 December 2026 | Done |
| Buffer | 19 to 21 December 2026 | Complete |
| Submission deadline | 22 December 2026 | Complete |

Live email delivery remains in outbox mode until an email service key is configured.

## Credits

- University crest: Al-Hikmah University, Ilorin, used for this student project.
- Fonts: Instrument Sans and JetBrains Mono (SIL Open Font Licence), via Fontsource.
