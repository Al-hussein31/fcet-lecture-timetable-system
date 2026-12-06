# Figma: what is there and how it was made

Two Figma files hold the design phase. Both are private drafts in Hussein's Figma account
(team "AL -Hussein", Starter plan).

| File | Link | What it holds |
|---|---|---|
| Design file | [Figma design](https://www.figma.com/design/kq0bWpFk5lS7kJkH5Kk4W4) | Cover and guide, design system, all key screens, clickable prototype |
| FigJam board | [FigJam diagrams](https://www.figma.com/board/zzLV7rpQFw7jciyKxHex2G) | The 18 analysis and design diagrams |

The Starter plan allows 3 pages per design file, so the design file uses exactly three.

## Design file

**Cover and guide**
- Cover (navy, crest, programme colours). To make it the file thumbnail: right-click the
  Cover frame in Figma, choose "Set as thumbnail" (this cannot be done through the API).
- "How to use this file" guide.

**Design system**
- Variable collection "FCET tokens": 35 colours (`color/...`), 8 spacing steps (`space/s-1` to
  `s-8`) and 3 radii (`radius/r-1` to `r-3`), each with its CSS name as the web code syntax,
  for example `var(--c-brand)`. Values come from `public/css/tokens.css`.
- 11 text styles (Display, Heading 1 to 3, Body, Body strong, Small, Caption, Mono / code,
  Mono / time, Board / clock) in Instrument Sans and JetBrains Mono.
- Components, every colour and radius bound to the variables:
  - **Button**: Style = Primary, Secondary, Ghost, Danger; text property Label.
  - **Status badge**: 12 statuses with the plain-English labels the system uses.
  - **Lecture card**: Programme (CMP, SEN, CYB, INS, GEN) x State (Default, Clash, Check, Lab),
    20 variants, text properties Code, Title, Room, Lecturer.
- "Component examples" frame built from instances, and the live styleguide page.

**Screens** (captured from the working pages, editable layers, named `Area / Screen / Device`)
- Public: timetable (desktop and phone), Now and next board (TV at 10:15, and Sunday with no
  lectures), sign in (desktop and phone), lecturer registration, activation link expired.
- Lecturer: My timetable (desktop and phone), Report an issue.
- Staff: dashboard, timetable editor, versions, committee review, courses, rooms (HOD view),
  issues inbox, settings.
- Prototype flows (press Present on the Screens page):
  1. Student views the timetable (timetable, then the board).
  2. Lecturer signs in and reports an issue.
  3. Officer works on the draft (dashboard, editor, versions, back to the dashboard).
  4. Committee approves a version.

## FigJam board

Two labelled areas:
- **Analysis (SRS)**: 01 context, 02 DFD level 0, 03 to 05 DFD level 1, 06 use case, 07 logical ERD.
- **Design**: 08 database schema, 09 class, 10 object, 11 to 13 sequence, 14 state, 15 activity,
  16 architecture, 17 deployment, 18 network.

All are editable FigJam diagrams except 09 (class) and 10 (object), which FigJam's diagram
tool does not support; those are the rendered images from `docs/diagrams/out/`.
The Mermaid sources stay the source of truth in `docs/diagrams/*.mmd`.

## Adding or refreshing a screen

Screens were captured with Figma's `generate_figma_design` tool through the Figma MCP
connector: each page was loaded in an exact-width frame (a small helper page, since removed)
and Figma's capture script is injected from the browser (the HTML files are not changed).

Not captured yet (can be added the same way, or with the capture toolbar Figma shows in the
browser after a capture): lecturer profile, departments and programmes, lecturers, student
groups, outbox, users, audit log, and phone sizes of the staff pages.

Start the design preview with `npm run preview:mock` and add `?mock` (or `?reset` to start from the sample data) to a page address.
`?as=officer` (or committee, hod, lecturer, admin) opens a page as that demo role.
