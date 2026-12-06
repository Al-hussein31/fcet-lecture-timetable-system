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

| Stage | December 2026 |
|-------|---------------|
| Early start | 5 December |
| Design | 8 to 12 |
| Development | 13 to 23 |
| Testing | 24 to 26 |
| Deployment, planned | 27 to 28 |
| Final review | 29 |
| SDLC and budget | Iterative with stage reviews. ₦0 estimated incremental pilot cost on the Free plan. |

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
| Automated suite | **181 passed**, 0 failed |
| Manual HTTP cases on local Worker and D1 | **29 passed**, 1 Not run |
| Approval and publication | Revision rejected, corrected, approved and published locally |
| Timed email and release checks | Manual timing, live email and production checks Not run |

# 11. Planned deployment

- **27 to 28 December**, subject to release approval.
- Set the production D1 binding and verify the seeded pilot environment.
- Confirm safe email mode, scheduled trigger and the controlled demo inbox.
- Smoke-test role access, public publication and backup recovery.

# 12. Live demo sequence

1. Sign in as officer. Open the seeded draft and show a refused clash.
2. Create a revision of the published timetable for a clean walkthrough. Save a free session and submit.
3. Switch to the committee account and approve.
4. Switch back to the officer to publish. Check the anonymous timetable.
5. Sign in as lecturer and show the personal week. Use staff Outbox to show queued or recorded notices.

Rehearse on an isolated local copy at `http://localhost:8787`.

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
