# FCET Lecture Timetable Management System

Group 1 SDLC project for the Faculty of Computing Engineering and Technology (FCET), Al-Hikmah University, Ilorin.

The system helps the timetable officer build the faculty lecture timetable, catches clashes (room, lecturer, student group), sends it to the Timetable Committee for approval, publishes it for students without login, and emails lecturers before their lectures.

## Built with

Plain HTML, CSS and JavaScript. No frameworks and no build step. The server part (added in Plan 2) is a single Cloudflare Worker in plain JavaScript with a D1 (SQL) database.

## Run it on your computer

```bash
npm run dev     # serves the public/ folder at http://localhost:8080
npm test        # runs the unit tests with Node's built-in test runner
```

## Design-phase demo tips

The pages currently run on realistic sample data inside the browser (no server yet). Add these to any page address:

| Add to the address | What it does |
|---|---|
| `?as=officer` (or `committee`, `hod`, `lecturer`, `admin`) | Opens the page signed in as that demo role |
| `?reset` | Starts again from the original sample data |
| `?scenario=review` | Puts version 2 in front of the Timetable Committee, to demo approval |
| `?at=2026-12-07T10:15` | On the board and My timetable: pretend it is that time (Lagos) |

Other commands:

```bash
npm run sample                      # rebuild the sample timetable from public/js/mock/sample-data.js
bash scripts/render-diagrams.sh     # turn docs/diagrams/*.mmd into SVG and PNG (needs Google Chrome)
```

Screenshots of every screen are in `docs/design/screens/`. The Figma import steps are in `docs/design/figma-import.md`.

## Folder guide

| Folder | What is inside |
|---|---|
| `public/` | Every page the browser loads: HTML, CSS, JavaScript, fonts, images |
| `public/css/tokens.css` | All colours, fonts and spacing in one place |
| `public/js/shared/` | Logic used by both the browser and the server (time maths, clash rules) |
| `tests/` | Unit tests (`node --test`) |
| `docs/` | Design, plans, diagrams and project documents |

## Credits

- University crest: Al-Hikmah University, Ilorin, used for this student project.
- Fonts: Instrument Sans and JetBrains Mono (SIL Open Font Licence), via Fontsource.
