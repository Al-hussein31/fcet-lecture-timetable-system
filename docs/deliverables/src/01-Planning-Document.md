% Planning Document

{{TEAM_TABLE}}

{{CONTENTS}}

# 1. Project overview

FCET currently prepares and distributes timetables through a manual process. Checking shared rooms, lecturer availability and student groups becomes harder when a timetable changes. A revised copy can also reach some recipients later than others.

Group 1 will build a browser-based Lecture Timetable Management System for Al-Hikmah University, Ilorin. The system will support the timetable officer's decisions, record committee approval and give students and lecturers a single published timetable to consult.

## 1.1 Objectives

1. Maintain departments, programmes, courses, allocations, student groups and rooms with accountable access.
2. Detect overlapping rooms, lecturers and groups before a draft can be saved or submitted. Flag room capacity, room suitability and incomplete course coverage for review.
3. Support approval, publication and revision with a traceable history.
4. Make the published timetable available to students without an account. Give verified lecturers their own teaching view and generate publication, change and lecture reminder alerts.
5. Demonstrate the workflow with fictional records and prepare documents that the team can rebuild.

# 2. Scope and success measures

| Included | Outside this project |
|---|---|
| FCET departments and programmes, with fixed slots supplied by other faculties | Timetabling other faculties and negotiating access to borrowed rooms |
| Manual session placement with clash checks, room guidance and coverage feedback | Automatic timetable generation and spreadsheet integration |
| Committee approval, publication, history, public timetable and lobby board | Student accounts and holiday exception scheduling |
| Lecturer registration, own timetable, alert processing and issue reporting | Live university mail to fictional accounts and regular faculty operations |

The acceptance demonstration should show a refused clash, committee approval, the change from draft to public timetable and a lecturer's own view. The test report records which checks were actually completed. Production deployment is planned and requires release approval.

# 3. Development approach

Use an iterative SDLC with stage reviews. The group keeps a planning and requirements baseline, demonstrates the HTML prototype before wiring the server, and tests each implementation increment before handing it over. Short iterations let the committee workflow, room rules and mobile timetable be tried early. Stage reviews give the group clear checkpoints for grading and final acceptance.

The major milestones are approved scope and requirements, a reviewed UI and data design, a working local build, an evidence-backed test report and a reviewed release plan. Planning and analysis are the starting baseline. The group began work early on 5 December 2026. The dates below are the agreed schedule.

| Phase | December 2026 | Exit evidence |
|---|---|---|
| Planning and analysis baseline | Planning 2 to 3, analysis 4 to 7 | Scope, risks and requirements agreed for design |
| Design | 8 to 12 | Figma prototype, diagrams, API and schema design |
| Development | 13 to 23 | Working local Worker, D1 data and screens |
| Testing | 24 to 26 | Automated results and manual acceptance evidence |
| Deployment, planned | 27 to 28 | Release approval, environment setup and smoke checks |
| Final review | 29 | Submission pack and demonstration rehearsal |

# 4. Team responsibilities

The project managers own handovers and milestone decisions. Each workstream maintains its own outputs and gives the next workstream a short review of open decisions. Deployment prepares the release checklist for approval. Documentation checks that the reports, guide and demonstration tell the same story.

{{TEAM_ROLES}}

# 5. Handover and release readiness

The team will rehearse with seeded sample data, confirm the expected approval path and capture the final test evidence. Faculty operation is conditional on verified policies and records, a named administrator, an approved mail mode and a reviewed backup and restore procedure. The deployment workstream will complete production checks only after release approval.

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

# 6. Feasibility and budget

The pilot uses HTML, CSS and JavaScript, an SQL database and the group's existing machines. The planned host is Cloudflare Workers with Static Assets, D1 and a scheduled trigger. Local demonstrations can use the email outbox. With provider configuration, redirect mode is planned to send only to the approved demo inbox.

| Item | Pilot cash estimate | Assumption |
|---|---:|---|
| Workers, static assets and D1 | ₦0 | Pilot stays within Free plan allowances |
| Local email processing | ₦0 | Use the built-in outbox; paid delivery is outside the estimate |
| Development and training | ₦0 incremental | Team contribution, existing devices and short role walkthroughs |
| Custom domain, paid services and ongoing support | Uncosted | Confirm separately if required for faculty operation |
| Estimated incremental pilot cash total | ₦0 | Existing devices, connectivity and team time are assumed available |

No supplier quotes or operating charges have been confirmed. The estimate shares the SRS feasibility assumptions. Before faculty adoption, confirm data owners, support time, backup policy, network availability and the expected usage against service allowances.

Hosting assumptions use the published [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) and [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/).


# 7. Risk register

| Risk | Likelihood / impact | Mitigation and owner |
|---|---|---|
| Outdated courses, allocations or group sizes | Medium / High | Analyst and officer confirm records with faculty data owners before each term. |
| Incorrect room data or scarce rooms | Medium / High | Designer and officer verify capacities and facilities with HODs; arrange external rooms through faculty approval. |
| Unclear breaks, prayer periods or workload rules | High / High | Analyst documents agreed policy; admin keeps settings configurable and labels pilot values as samples. |
| Unauthorised access or unverified registration | Medium / High | Programmer enforces scoped roles, approved roster email, activation and audit logging. |
| Email delivery failure | Medium / Medium | Deployment team checks mode and statuses, uses safe outbox or redirect, and reviews retry failures. |
| Low adoption or insufficient role training | Medium / Medium | Planner schedules role walkthroughs and hands over the user guide. |
| Hosting limits or a timetable reset | Medium / High | Deployment team monitors allowances, plans exports and rehearses recovery on a separate local database. |
| Missed approval or release date | Medium / Medium | Project managers keep a local demonstration ready and use the final review to settle release decisions. |
