# FCET Lecture Timetable Management System

Group 1 SDLC project for the Faculty of Computing Engineering and Technology (FCET), Al-Hikmah University, Ilorin.

The system helps the timetable officer build the faculty lecture timetable, catches clashes (room, lecturer, student group), sends it to the Timetable Committee for approval, publishes it for students without login, and emails lecturers before their lectures.

## Built with

Plain HTML, CSS and JavaScript. No frameworks and no build step. One Cloudflare Worker in plain
JavaScript (`src/`) serves the pages and the API, with a D1 (SQLite) database (`db/`) and a
Cron Trigger that sends lecture reminders every minute. The only tool needed is
[Wrangler](https://developers.cloudflare.com/workers/wrangler/), Cloudflare's command line.

## Run it on your computer

```bash
npm run db:reset   # create the local database and load the realistic sample data
npm start          # the whole system at http://localhost:8787
npm test           # unit and server tests with Node's built-in test runner (Node 22.5 or newer)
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

Emails: without an email service key every email is recorded on the staff **Outbox** page and
nothing is sent. To try the reminder job locally, run `wrangler dev --test-scheduled` and open
`http://localhost:8787/__scheduled`.

## Design preview (no server)

The design phase ran on sample data inside the browser, and that mode still works for design
reviews and Figma captures: `npm run preview:mock`, then add `?mock` to any address.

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

Screenshots of every screen are in `docs/design/screens/`. The Figma import steps are in `docs/design/figma-import.md`.

## Folder guide

| Folder | What is inside |
|---|---|
| `public/` | Every page the browser loads: HTML, CSS, JavaScript, fonts, images |
| `public/css/tokens.css` | All colours, fonts and spacing in one place |
| `public/js/shared/` | Logic used by both the browser and the server (time maths, clash rules, version diff) |
| `src/` | The Cloudflare Worker: `index.js` (every API route and its roles), `routes/`, `lib/`, `cron.js` (reminders) |
| `db/` | `schema.sql` (every table) and `seed.sql` (generated sample data) |
| `tests/` | Unit and server tests (`node --test`); the server tests run the real Worker against an in-memory SQLite database |
| `docs/` | Design, plans, diagrams and project documents |

## Credits

- University crest: Al-Hikmah University, Ilorin, used for this student project.
- Fonts: Instrument Sans and JetBrains Mono (SIL Open Font Licence), via Fontsource.
