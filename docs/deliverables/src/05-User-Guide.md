% User Guide

{{TEAM_TABLE}}

{{CONTENTS}}

# 1. Access the live system or local demo

The live pilot is at [https://fcet-timetable.husseinyahaya640.workers.dev](https://fcet-timetable.husseinyahaya640.workers.dev). It was smoke checked on 6 December 2026. Live data and access may differ from the local seeded demo.

With the local Worker running, open [http://localhost:8787](http://localhost:8787). To set up a fresh demo database, run `npm run db:reset` from the repository and then `npm start`. The reset replaces local timetable data with the fictional sample. Use it only on a disposable demo database.

Students can open the public timetable directly. Staff and lecturers choose **Sign in**, then enter the relevant staff ID or username and password. Use these accounts on the seeded local demo. They are listed in the project README and in the demo panel when enabled.

| Demo role | Staff ID or username | Password |
|-----------|----------------------|----------|
| Student | No account needed | |
| Timetable officer | `subdean` | `Officer#2026` |
| Timetable Committee | `dap` | `Committee#2026` |
| Head of Department | `hod.csc` | `Hod#2026` |
| Lecturer | `AUI/FCET/0102` | `Lecturer#2026` |
| System administrator | `admin` | `Admin#2026` |

![Figure 1. Sign-in form and demo account panel.](docs/design/screens/login-1440.png){width=4.6in}

Sign out to switch roles. The screenshots show demo data.

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

# 2. Student

1. Open **Timetable** and select your programme and level. You can also switch to a room or lecturer view.
2. On a phone, choose a day. Select a lecture card for the course, time, room and teaching group details.
3. Use **Print or save as PDF** for a copy. Check the published version and date when comparing it with a saved copy.
4. Open **Now and next** to see which lectures are in progress or coming up in each room.
5. Choose **Report a problem** or open a lecture and choose **Report a problem with this lecture**. Select your programme and level and describe the issue. Your name is optional. Staff receive the report as unverified.

![Figure 2. Public timetable after selecting a programme and level.](docs/design/screens/public-timetable-1440.png){width=6.65in}

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

# 3. Lecturer

1. Choose **Sign in**. Use your staff ID and password. To create your account, open lecturer registration and enter the staff ID and official email recorded by the faculty. Follow the activation link before signing in. In a local outbox demo, ask an authorised operator for the demo activation link.
2. Open **My timetable**. Check today's lectures and the next lecture, browse your week and review **My courses this term**. Use **Print my week** for a copy.
3. Open **Profile** to check your staff ID, official email and allocations. Ask the timetable officer to correct roster or allocation details.
4. Open **Report an issue**, select one of your lectures if relevant, describe the problem and send. Return to the same page for replies and **Emails sent to you**.

![Figure 3. Lecturer timetable, next lecture and allocated courses.](docs/design/screens/lecturer-my-timetable-1440.png){width=6.65in}

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

# 4. Timetable officer

1. In **Dashboard**, check clashes and coverage. Use **Records** to maintain courses, lecturer allocations, student groups and rooms before placing sessions.
2. Open **Timetable**, select a draft and choose **Add session** or click an empty slot. Select the course, groups, lecturer, day, times and room. Look for a free room with suitable facilities and capacity. Choose **Add session**.
3. Open a session to edit it, or drag it to a new slot. In **Problems**, fix **Clashes** and review **Warnings** and **Unscheduled**. Fixed external sessions are locked.
4. Go to **Versions** and choose **Submit for approval** on the draft. If the committee rejects it, read the comments, choose **Create revision** and resubmit the corrected draft.
5. On an approved version, choose **Publish** and confirm. Check the public timetable for the new version and use **Outbox** to see what happened to notices.
6. In **Issues**, open reports, record an issue brought by a course rep, reply and update status.

![Figure 4. Versions screen for submission, review history and publication.](docs/design/screens/staff-versions-1440.png){width=6.65in}

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

# 5. Timetable Committee

1. Sign in with the committee account and open **Review**. You can also find a submitted version under **Versions** and choose **Review this version**.
2. Check the counts for clashes, warnings and unscheduled courses. Expand the warning list and browse the timetable using the group or room filters.
3. Choose **Approve** or **Reject**. Include comments when rejecting so the officer knows what to correct.
4. Check **Versions** for the recorded decision. The timetable officer or administrator publishes an approved version.

![Figure 5. Committee review, warnings, timetable and decision buttons.](docs/design/screens/staff-review-1440.png){width=6.65in}

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

# 6. Head of Department

1. Sign in as HOD and open **Records**, then **Rooms**.
2. Check the room's capacity, type and current department. In the **Department** column, choose your department for a shared room. Choose **Shared** to release a room your department holds.
3. A room held by another department shows its holder. Ask the timetable officer to coordinate changes that cross department boundaries.
4. Use **Dashboard**, **Timetable** and **Versions** to review preparation and scheduling. Your timetable view is read-only.

![Figure 6. HOD room list and department assignment control.](docs/design/screens/staff-rooms-hod-1440.png){width=6.65in}

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

# 7. System administrator

1. Open **Users** to review roles and account status. Use the available edit action to update an authorised user's role or status.
2. Open **Settings** to set teaching days and hours, grid step, blocked periods, reminder offsets, official email domain and demo panel. Choose **Save settings**.
3. For seeded fictional data, use **Outbox only**, or **Redirect** when the demo inbox is configured. Open **Outbox** to check the effective mode and each notice's status.
4. Open **Audit log** to review who changed a record or advanced a timetable. Use **Records** and **Versions** for authorised maintenance and publication tasks.

![Figure 7. Administrator settings for teaching days, blocked periods and email.](docs/design/screens/staff-settings-1440.png){height=6.5in}

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

# 8. Troubleshooting

| What you see | What to check or do |
|--------------|---------------------|
| Local site does not open | Confirm `npm start` is running and open the local address printed by Wrangler. |
| No lectures or no published version | Check the programme, level and day. An officer can check if the term has a published version. |
| Sign-in fails | Check the staff ID or username and password. For a new lecturer account, verify your email first. If signed out automatically, sign in again. |
| Verification link has expired | Return to lecturer registration with the same approved staff ID and roster email to request a new link. In a local demo, inspect the latest outbox message. |
| A button is unavailable | Check your signed-in role and the selected version status. Approvals require a submitted version and committee access. Editing requires a draft. |
| Save or submission is refused | Read the named clash in **Problems**. Choose a different slot, lecturer, room or group as appropriate and retry. Warnings can be reviewed separately. |
| Room cannot be assigned | As HOD, select a shared room or one held by your department. Escalate cross-department changes to the officer. |
| Email has not arrived | Ask authorised staff to check **Outbox** for mode, status and failures. Outbox mode records the message locally, and redirect mode sends to the demo inbox. |
| The public view still shows the old timetable | Confirm the new version is actually **Published** and reload the public page. Approval alone keeps the earlier publication visible. |
