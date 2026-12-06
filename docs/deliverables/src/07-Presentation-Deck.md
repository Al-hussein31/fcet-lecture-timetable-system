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
- **Requirements and design** · slides 6 to 9
- **Build, testing and release plan** · slides 10 to 12
- **Live demo and discussion** · slides 13 to 16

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

The project uses iterative delivery with stage reviews. Estimated incremental pilot cost is ₦0 on the Cloudflare Free plan.

# 5. Requirements baseline

- 30 functional requirements and 16 non-functional requirements.
- Block overlapping rooms, lecturers and student groups.
- Show suitability warnings and incomplete course coverage.
- Give students public access after publication.
- Verify lecturer accounts and generate 30- and 10-minute reminders.

# 6. Analysis and workflow

![Figure 1. System context. Draft → Submit → Approve → Publish.](docs/diagrams/out/01-context.png){width=8.15in}

::: notes
Rejection keeps comments and starts correction in a new draft.
:::

# 7. Technical design

![Figure 2. Browser, Cloudflare Worker, D1 and email service.](docs/diagrams/out/16-architecture.png){width=8.75in}

::: notes
The browser and Worker share the clash checker. The Worker validates writes and keeps version history with the timetable.
:::

# 8. Figma and interface

::::: {.columns}

::: {.column width="57%"}
![Figure 3. Published timetable design.](docs/design/screens/public-timetable-1440.png){width=4.9in}
:::

::: {.column width="43%"}
- Shared colour, type and spacing tokens.
- Desktop week grid, mobile day view and lobby board.
- [Figma screens and prototype](https://www.figma.com/design/kq0bWpFk5lS7kJkH5Kk4W4)
- [FigJam models](https://www.figma.com/board/zzLV7rpQFw7jciyKxHex2G)
:::

:::::

# 9. Build and safeguards

- Plain HTML, CSS and JavaScript with a D1 SQL schema.
- JSON API, PBKDF2 password hashing and expiring HttpOnly sessions.
- Server-side role checks and guarded draft and approval writes.
- Minute schedule, notification outbox and optional demo inbox redirect.

# 10. Test evidence

| Check | Observed |
|-------|----------|
| Automated suite, run 15 to 16 December | **181 passed**, 0 failed |
| Manual HTTP cases on local Worker and D1 | **29 passed**, 1 Not run |
| Approval and publication | Revision rejected, corrected, approved and published locally |
| Live deployment check, 17 December | Home, sign-in, public metadata, officer sign-in and dashboard responded |
| Email and remaining release checks | Outbox mode is active because no email service key is set; timed email, load and recovery checks remain Not run |

# 11. Deployment status

- Live on Cloudflare from **17 December 2026**: [timetable.lodenix.dev](https://timetable.lodenix.dev).
- The home page, sign-in page, public metadata, officer sign-in and officer dashboard passed a live smoke check.
- Email delivery remains in outbox mode until an email service key is configured.
- Full role acceptance, live email, load measurement and backup recovery remain open checks.

# 12. Live demo sequence

Live pilot: [timetable.lodenix.dev](https://timetable.lodenix.dev)

1. Open the live public timetable and show the published view.
2. Sign in as officer and show the dashboard.
3. Use an isolated local copy at `http://localhost:8787` for the full seeded workflow: refused clash, revision, committee approval and publication.
4. Show the lecturer view and staff Outbox on the local demo. Live email remains disabled until a provider key is configured.

# 13. Local demo accounts

| Role | Username or staff ID | Password |
|------|----------------------|----------|
| Officer | subdean | Officer#2026 |
| Committee | dap | Committee#2026 |
| HOD | hod.csc | Hod#2026 |
| Lecturer | AUI/FCET/0102 | Lecturer#2026 |
| Administrator | admin | Admin#2026 |
| Student | No account needed | |

# 14. Lessons from the project

- Validate scheduling policy and faculty data before relying on conflict checks.
- Share the same rules between the editor and the server.
- Test empty publications, locked entries and overlapping staff actions.
- Keep delivery evidence explicit. The local outbox supports a safe rehearsal.

# 15. Q and A

**Which decisions belong to the timetable officer?**

We can walk through a clash, a committee decision or a lecturer notification.
