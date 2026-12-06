# Handover: Plan 3 (documents) for Codex

Branch `feature/documents` (from `feature/server-build`), worktree `/Users/MAC/Work/personal/LTS_GROUP_1-docs`. House rules: `~/.agents/AGENTS.md` (follow the house writing rules, commit every finished document, never push main, no deploy, plain English).

## PRIVACY RULE (Hussein's decision, do not break)
The repo is PUBLIC. Member names and matric numbers live ONLY in `docs/private/team.md` (git-ignored). Finished `.docx`, `.pptx` and `.pdf` files in `docs/deliverables/` are git-ignored too and stay on this Mac.
- Never commit or push `docs/private/` or any finished document. Never copy names or matric numbers into committed files (Markdown sources, build script, handover, commit messages).
- The build script must read `docs/private/team.md` at build time and insert the cover-page member table and the Planning roles table. Committed sources use a placeholder such as `{{TEAM_TABLE}}`.
- Before every commit run `git diff --cached` and check no member name or matric number appears.

## Goal
Graded university deliverables as Word files (and one PowerPoint deck), built from Markdown sources so they can be rebuilt.

## Inputs (read first)
- Spec: `docs/superpowers/specs/2026-12-05-lecture-timetable-system-design.md` (section 18 lists deliverables; section 16 decisions).
- Team: `docs/private/team.md`.
- Old group documents (local, git-ignored, READ ONLY): `/Users/MAC/Work/personal/LTS_GROUP_1/FCET_Lecture_Timetable_System_Analysis_Report.docx` (the System Analysis: FR-01..FR-30, NFRs, feasibility, budget, risks; read with `pandoc -t markdown`) and `/Users/MAC/Work/personal/LTS_GROUP_1/FCET Lecture Timetable PlanningReport.pdf` (old Planning; its faculty name "Computing and Emerging Technologies" is WRONG; correct is "Faculty of Computing Engineering and Technology (FCET)").
- Code and docs: `src/`, `public/`, `db/schema.sql`, `docs/api-contract.md`, `docs/diagrams/*.mmd` and rendered `docs/diagrams/out/*.png`, screenshots `docs/design/screens/*.png`, `docs/design/qa-checklist.md`, `docs/design/figma-import.md`, `docs/superpowers/handover-plan-2.md` (review results), `README.md`.
- Figma: design https://www.figma.com/design/kq0bWpFk5lS7kJkH5Kk4W4 , diagrams https://www.figma.com/board/zzLV7rpQFw7jciyKxHex2G . GitHub: https://github.com/Al-hussein31/fcet-lecture-timetable-system
- University crest: `public/img/crest.png`. Brand colours: `public/css/tokens.css` (navy, crest green).

## Tools
pandoc (`/opt/homebrew/bin/pandoc`), LibreOffice (`soffice --headless --convert-to pdf` to check layout), Microsoft Word installed. No python-docx. Build a styled `docs/deliverables/src/reference.docx` (fonts, navy headings, table style, page numbers) and a script `scripts/build-docs.sh` that turns `docs/deliverables/src/*.md` into `docs/deliverables/*.docx` (deck to `.pptx` via pandoc with a reference.pptx). Check every output by converting to PDF and looking at the pages (render to PNG with `pdftoppm` if present, or `sips`).

## Deliverables (in this order, commit sources after each)
1. `01-Planning-Document.docx`: rewrite of the planning report. Correct faculty name; objectives; scope; SDLC model and why; roles from the team table; timeline (Design 8 to 12 Dec, Development 13 to 23 Dec, Testing 24 to 26 Dec, Deployment 27 to 28 Dec, Final review 29 Dec 2026; work started early on 5 Dec); budget aligned with the SRS feasibility section (Cloudflare free tier); risk register with mitigations.
2. `02-Software-Requirements-Specification.docx`: IEEE 830 style. Purpose, scope, definitions, overall description, users and roles, FR-01..FR-30 and NFRs (from the analysis, refined by the spec), context diagram, DFD level 0 and 1, use case diagram, logical ERD (images from docs/diagrams/out), constraints, assumptions, traceability matrix FR to screen to API route to test file.
3. `03-System-Design-Report.docx`: architecture, deployment, network, class, object, sequence (add session with clash check, approval, reminder), state (version lifecycle), activity, physical DB schema with data dictionary (every table and column in db/schema.sql), API summary, security design (PBKDF2, HttpOnly cookies, JSON-only writes, roles), UI design (design system, screenshots), Figma links.
4. `04-Test-Report.docx`: approach; run `npm test` and include the real summary (list test files and what each covers); manual test cases per FR with expected and actual, pass or fail ONLY from evidence you actually ran (you may run `npm run db:reset` and `npx wrangler dev` checks with curl); anything not run is marked "Not run"; review findings and fixes from handover-plan-2.md; acceptance criteria mapping.
5. `05-User-Guide.docx`: per role (student, lecturer, timetable officer, committee, HOD, admin), short steps with screenshots, demo accounts table from README, troubleshooting.
6. `06-Presentation-Deck.pptx`: 14 to 18 slides, whole SDLC story (problem, team, planning, analysis, design with Figma, build, testing, deployment plan, live demo plan with demo accounts, lessons, Q and A). Crest on the title slide.

Every document: cover page with crest, "Al-Hikmah University, Ilorin", "Faculty of Computing Engineering and Technology (FCET)", department only if the analysis document names one, document title, "Lecture Timetable Management System", "Group 1", member table (name, matric no., role) from the private file, "December 2026"; table of contents; numbered headings; figure captions; page numbers. Do not invent a course code, lecturer name, licence, or results. Deployment is NOT done yet: describe it as planned.

## Finish
Commit sources, reference files and the build script (message ends with your attribution line; no names in it). `git push origin feature/documents` (if git metadata is read-only, commit and push from a temporary clone, and never copy docs/private into it). Fill "Result" below with what was produced, where the files are, and anything uncertain.

## Result

All six deliverables were built in order. The finished files and their PDF review copies are local to `docs/deliverables/`.

| File | PDF review |
|---|---:|
| `01-Planning-Document.docx` | 4 pages |
| `02-Software-Requirements-Specification.docx` | 13 pages |
| `03-System-Design-Report.docx` | 19 pages |
| `04-Test-Report.docx` | 6 pages |
| `05-User-Guide.docx` | 9 pages |
| `06-Presentation-Deck.pptx` | 16 slides |

Each PDF was rendered to images and checked visually. The data dictionary was checked against all 138 columns in 19 SQL tables. The five Word sources, presentation source and reference templates are in `docs/deliverables/src/`. Run `scripts/build-docs.sh` from the checkout with Pandoc and Python 3.8 or newer. The script reads the ignored `docs/private/team.md` roster at build time. The exported documents, review PDFs and roster stay on this Mac.

`npm test` recorded 181 passes and zero failures. The local Worker and D1 checklist recorded 29 manual passes, zero failures and one case marked Not run. The local scheduled endpoint responded. Manual timing at both reminder offsets, live mail, faculty-scale performance, restore rehearsal and production checks remain open. Cloudflare deployment is planned. Figma links refer to the private design-phase files recorded in the Figma handover.

The linked worktree metadata was read-only. The six ordered source commits were created from a temporary clone on `feature/documents`. The staged diff and commit message passed the roster privacy check before each commit.
