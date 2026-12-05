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
