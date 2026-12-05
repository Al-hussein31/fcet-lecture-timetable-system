# Figma import guide

How the design-phase screens and diagrams get into Figma. The screens are real HTML pages, so
Figma receives exactly what the code shows. Nothing is designed twice.

## Before you start

1. Start the preview on the Mac: `npm run dev` in the project folder. It serves `public/` at
   `http://localhost:8080`.
2. Open each page once with `?reset` (for example `http://localhost:8080/index.html?reset`) so
   the sample data is fresh.

## Route A (preferred): Claude puts the screens into Figma

Needs a one-time sign-in by Hussein:

1. In Claude Code, type `/mcp`, choose **figma**, choose **Authenticate**, and allow access in
   the browser window that opens. (If the Figma tools still do not appear, restart Claude Code.)
2. Tell Claude: "Figma is connected, do the import."

Claude then:

1. Creates the file **FCET Lecture Timetable System** (`create_new_file`).
2. Builds the design system with `use_figma`: colour variables named exactly as in
   `public/css/tokens.css` (`c-brand`, `c-navy`, `c-crest-green`, programme colours ...), text
   styles in Instrument Sans and JetBrains Mono, spacing and radius variables.
3. Captures every screen below with `generate_figma_design` at 1440 px and the key ones at
   390 px, onto pages named Styleguide, Public, Lecturer, Staff.
4. Places the 18 diagrams from `docs/diagrams/out/*.svg` on a page named Diagrams.
5. Checks the fonts and colours in Figma against the live pages and reports what it fixed.

## Route B (manual): html.to.design plugin

1. Open Figma desktop, sign in, create the file **FCET Lecture Timetable System**.
2. Install the **html.to.design** plugin (Figma Community) and its browser extension.
   Figma's servers cannot reach `localhost`, so local pages are imported through the extension:
   open the page in the browser, click the extension, choose "Send to Figma".
3. Import each URL below at 1440 px wide, and the phone ones at 390 px, onto these pages:
   Styleguide, Public, Lecturer, Staff.
4. Create a page **Diagrams** and drag in the 18 SVG files from `docs/diagrams/out/`.

## Screens, in Figma order

`?as=` signs in as a demo role (design preview only). Add `&reset` if the data looks changed.

| Figma page | Screen | URL | Also at 390 px |
|---|---|---|---|
| Styleguide | Design system | `/styleguide.html` | yes |
| Public | Timetable | `/index.html?programme=SEN&level=300` | yes |
| Public | Report a problem (open the dialog) | `/index.html?programme=CYB&level=300` |  |
| Public | Now and next board (TV, 1920 px) | `/board.html?at=2026-12-07T10:15` | yes |
| Public | Board, no lectures | `/board.html?at=2026-12-06T10:00` |  |
| Public | Sign in | `/login.html` | yes |
| Public | Register | `/register.html` |  |
| Public | Link expired | `/verify.html?token=expired` |  |
| Lecturer | My timetable | `/lecturer/my-timetable.html?as=lecturer&at=2026-12-07T08:35` | yes |
| Lecturer | Profile | `/lecturer/profile.html?as=lecturer` |  |
| Lecturer | Report an issue | `/lecturer/issues.html?as=lecturer` |  |
| Staff | Dashboard | `/admin/dashboard.html?as=officer` |  |
| Staff | Timetable editor | `/admin/timetable.html?as=officer` | yes |
| Staff | Editor, add session dialog | click an empty slot in the editor |  |
| Staff | Versions | `/admin/versions.html?as=officer` |  |
| Staff | Committee review | `/admin/review.html?as=committee&scenario=review` |  |
| Staff | Departments and programmes | `/admin/structure.html?as=officer` |  |
| Staff | Courses | `/admin/courses.html?as=officer` |  |
| Staff | Lecturers | `/admin/lecturers.html?as=officer` |  |
| Staff | Student groups | `/admin/groups.html?as=officer` |  |
| Staff | Rooms (HOD view) | `/admin/rooms.html?as=hod` |  |
| Staff | Issues | `/admin/issues.html?as=officer` |  |
| Staff | Outbox | `/admin/outbox.html?as=officer` |  |
| Staff | Settings | `/admin/settings.html?as=admin` |  |
| Staff | Users | `/admin/users.html?as=admin` |  |
| Staff | Audit log | `/admin/audit.html?as=admin` |  |

Screenshots of all of these are already in `docs/design/screens/` for documents and slides.
