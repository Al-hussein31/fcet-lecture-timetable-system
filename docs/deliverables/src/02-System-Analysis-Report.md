% System Analysis Report

{{TEAM_TABLE}}

{{CONTENTS}}

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

**Document Control**

| Item | Description |
| --- | --- |
| Project title | Lecture Timetable Management System |
| Faculty | Faculty of Computing Engineering and Technology (FCET), Al-Hikmah University |
| Project group | Group 1 |
| Document | System Analysis Report |
| Prepared by | System Analysis Team (two system analysts) |
| Primary information source | Interview with the Sub-Dean / Faculty Timetable Officer |
| Supporting source | Review of the currently released faculty timetable, prepared manually |
| Status | Analysis draft based on information gathered; items marked for confirmation require stakeholder validation |
| Analysis period | 4 to 6 December 2026 |
| Prepared for | System Design Team |
| Report date | December 2026 |

# 1. Introduction

The Lecture Timetable Management System is a proposed computerised system for supporting the preparation, validation, approval, publication and updating of lecture timetables within the Faculty of Computing Engineering and Technology (FCET), Al-Hikmah University.

The system analysis stage examines how the faculty timetable is currently prepared, identifies the people and information involved, establishes the challenges experienced by the timetable officer, and specifies what the proposed system is expected to do. The output of this document is intended to guide the System Design Team. It describes the required system behaviour and information; detailed interface design, database implementation and programming decisions are outside the scope of this analysis document.

## 1.1 Purpose of the Report

- Document the current manual timetable preparation process.

- Record the findings obtained from the Sub-Dean / Timetable Officer.

- Identify stakeholders, their responsibilities and their access needs.

- Define the functional and non-functional requirements of the proposed system.

- Describe the business rules, data requirements, process flows and major system use cases.

- Provide a clear analysis baseline for the System Design Team.

## 1.2 Project Aim

To analyse and specify a flexible Lecture Timetable Management System that will make faculty timetable preparation easier, reduce scheduling errors and clashes, support approval and publication, and provide lecturers with personal teaching schedules and lecture alerts.

## 1.3 Project Objectives

1.  Provide a central system for maintaining faculty departments, programmes, courses, lecturers, student groups and lecture venues.

2.  Support the preparation and editing of lecture timetables by authorised timetable personnel.

3.  Support authorised timetable personnel in selecting suitable venues by considering the maximum number of students taking each course, room capacity, facilities and whether a session is theoretical or practical; the system should not assign a room automatically without these inputs and authorised review.

4.  Detect or warn about lecturer, student-group, room and scheduling conflicts before a timetable is finalised.

5.  Support timetable submission to the timetable committee for approval.

6.  Allow students to view the approved timetable without signing in.

7.  Allow lecturers to sign in and view only the courses and teaching sessions allocated to them.

8.  Provide timely alerts to lecturers before their scheduled lectures.

9.  Allow authorised users to revise and republish timetables when necessary.

## 1.4 Scope of the Proposed System

The system is intended for FCET and its departments and programmes. It covers academic information required for timetable preparation, room allocation, timetable creation and validation, approval workflow, publication, lecturer-specific timetable viewing, alerts and authorised updates.

The system does not determine academic course allocation policy or replace the authority of the Dean, HODs, Sub-Dean/Timetable Officer or timetable committee. It supports the workflow and records decisions made by authorised personnel.

# 2. Preliminary Investigation

## 2.1 Background of the Investigation

The preliminary investigation was carried out to understand how FCET prepares and distributes its lecture timetable and to determine whether a computerised system could address the difficulties experienced in the existing process. The investigation focused on the timetable preparation responsibilities, information required, room allocation, scheduling rules, approval, publication and communication with lecturers and students.

## 2.2 Current Timetable Preparation Overview

- The faculty timetable is currently prepared manually.

- The Sub-Dean is responsible for preparing the faculty timetable.

- The timetable is prepared twice in an academic session.

- According to the interviewee, preparing a complete faculty timetable takes approximately two months.

- The timetable committee, chaired by the Director of Academic Planning, is responsible for approving the timetable.

- After preparation, the timetable is compiled and distributed as a PDF through the faculty platform for students and lecturers to access.

## 2.3 Preliminary Investigation Findings

The interview established that timetable preparation requires information about departments and programmes, course lists, lecturer-course allocations, student populations, available lecture rooms and laboratories, credit units, practical requirements, student levels and general courses scheduled by other faculties.

## 2.4 Preliminary Problem Areas

- Timetable preparation is time-consuming and cumbersome.

- The manual process is prone to human error.

- Lecture clashes may occur and require prevention or correction.

- There is no automated lecture alert system for lecturers.

- Room allocation requires the timetable officer to consider capacity, room type and the nature of each session.

These issues are based on the interviewee's description. The proposed system should be validated against actual operational cases during subsequent review and testing.

# 3. Investigation Methodology

## 3.1 Interview

The primary requirements-gathering method was an interview with the Sub-Dean, who is responsible for preparing the FCET faculty timetable. The interview covered the existing timetable process, roles, information requirements, course and lecturer allocation, room allocation, scheduling rules, timetable distribution, challenges and expected improvements.

## 3.2 Document Review

The analysis team reviewed the currently released FCET timetable. The timetable had been prepared manually by the Sub-Dean. The review provided supporting evidence of the existing timetable format and publication output. The course allocation list was not made available because it contains information considered private. The interviewee indicated that a list of courses would be provided. The course allocation list is therefore not treated as a reviewed document.

## 3.3 Observation

No direct observation has yet been documented. The team should observe one actual timetable revision session before final submission and complete the observation record below. Do not describe an observation as completed until it has taken place. Record the date, duration, participants by role (not unnecessary personal details), revision trigger, steps performed, information consulted, clash checks, approval route and communication of changes.

## 3.4 Limitations of the Investigation

- The detailed lecturer-course allocation list was not released due to privacy considerations.

- The analysis is based mainly on the timetable officer's explanation and the released timetable reviewed by the team.

- The room inventory was discussed with the analysis team and may be used as the current basis for analysis; detailed capacities and facilities should still be entered into the system when verified by the faculty.

- Some detailed scheduling policies and the committee's handling of revisions or rejected drafts remain to be confirmed.

## 3.5 Additional Stakeholder Validation (Pending)

Before final approval of this analysis, the team should conduct short structured interviews or questionnaires with at least one HOD, two lecturers and one course representative or student. Record the date, stakeholder role, questions asked, key findings and any requirement changes. These consultations have not yet been represented as completed evidence.

# 4. Stakeholder Identification and Analysis

Stakeholders are people or groups who use the system, provide information to it, approve its output or are affected by the timetable it produces.

| **Stakeholder** | **Role / Responsibility** | **Proposed system access** |
| --- | --- | --- |
| Sub-Dean / Timetable Officer | Prepares and manages the faculty timetable; enters or updates timetable information; resolves scheduling issues. | Authorised timetable-management account with create, edit, validate and submit permissions. |
| Timetable Committee | Reviews and approves or rejects the prepared timetable; chaired by the Director of Academic Planning. | Approval access to review submitted timetable and record approval or rejection. |
| Dean / HODs | Responsible for assigning or coordinating lecture rooms for departments, according to the interview; provide or confirm departmental academic information. | Authorised access to provide or update department-level information and room allocations, subject to permissions. |
| Administrator(s) | Support system administration and timetable operations; maintain records and assist with allocations as authorised. | Administrative login with role-based permissions. |
| Lecturers | Teach allocated courses; may report timetable or course-allocation issues; need to see their own teaching schedules. | Secure lecturer login using staff identity; view assigned courses and personal timetable; receive lecture alerts. |
| Students | Use the published timetable and may identify missing or incorrect course entries for reporting. | Public/read-only timetable viewing; no student login is required by the stated requirement. |

## 4.1 Role and Authority Clarifications

The Sub-Dean prepares the timetable, while the timetable committee chaired by the Director of Academic Planning approves it. The Dean or HOD is involved in allocating lecture rooms to departments; the timetable officer/administrator then allocates rooms to individual courses or sessions. The exact division of data-entry permissions between the Sub-Dean and other administrators should be confirmed before design.

## 4.2 Lecturer Profile Information

- Staff ID (unique identifier).

- Lecturer's name.

- Courses allocated to the lecturer.

- Personal teaching timetable showing course, day, time and venue.

- Official university email address, supplied by the lecturer during registration, for system notifications.

# 5. Existing System Analysis

## 5.1 Description of the Existing System

The existing FCET timetable process is manual. The Sub-Dean gathers the academic and scheduling information needed for the faculty, prepares the timetable, and compiles the completed timetable for distribution as a PDF through the faculty platform. The timetable is prepared twice in a session, and the interviewee estimated that a complete faculty timetable takes about two months to prepare.

## 5.2 Existing System Process

1.  Obtain the list of departments and programmes within the faculty.

2.  Obtain the courses offered by each programme/department.

3.  Obtain lecturer-course allocation information to identify the lecturer responsible for each course.

4.  Obtain student population information, including the maximum number of students taking a course.

5.  Identify available lecture halls and practical laboratories, including their capacity and facilities.

6.  Consider course credit units, student levels, practical/theoretical requirements and general courses fixed by other faculties.

7.  Manually prepare the timetable and allocate suitable days, times and venues.

8.  Check that courses are captured and avoid timetable and venue clashes.

9.  Compile the completed timetable into a PDF and publish it through the faculty platform.

10. Receive complaints or correction requests from lecturers or course representatives and make necessary changes.

## 5.3 Existing System Inputs

- Faculty departments and their programmes.

- Course lists for each programme, including course codes/titles and credit units.

- Indication of whether a course includes practical sessions.

- Lecturer-course allocation information.

- Student population or maximum enrolment for each course/group.

- Available rooms and laboratories, their capacities and facilities.

- General courses and fixed lecture times supplied by other faculties.

- Student level and other scheduling restrictions.

## 5.4 Existing System Processing

The timetable officer manually combines the information, considers the scheduling rules, assigns days and time periods, selects rooms and checks for clashes. Course allocation is based on the lecturer's area of specialisation. A lecturer may teach courses across different departments.

## 5.5 Existing System Outputs

- A completed faculty lecture timetable.

- A PDF version of the timetable distributed through the faculty platform.

- Teaching schedule information used by lecturers and students.

- Revised timetable information when changes are made.

## 5.6 Existing Communication and Updates

Lecturers or course representatives may approach the administrator/timetable officer to explain a timetable problem or request a correction. Students can view the timetable and check whether courses are missing or whether the published schedule is correct. The interviewee described lecturer reminders as largely manual at present; there is no automated lecture alert system.

## 5.7 Existing System Limitations

- Preparation takes approximately two months.

- Manual preparation is cumbersome and can be prone to errors.

- Clashes may occur if all relevant course, room, lecturer and shared-course information is not considered correctly.

- Room suitability and capacity checks require manual attention.

- Lecturers do not receive automated reminders before scheduled lectures.

- Timetable changes and the distribution of updated versions depend on manual communication and republication.

# 6. Problem Analysis

## 6.1 Statement of the Problem

The current manual process used to prepare the FCET lecture timetable requires substantial time and effort. The timetable officer must combine course, programme, lecturer, student-population, room and scheduling information while considering shared courses and practical requirements. Because the process is manual, it is susceptible to errors and timetable or venue clashes. In addition, lecturers do not have an automated alert mechanism to remind them of upcoming teaching sessions.

## 6.2 Identified Problems and Proposed System Responses

| **Identified problem** | **Effect on current operation** | **Required system response** |
| --- | --- | --- |
| Time-consuming preparation | A complete faculty timetable takes about two months. | Provide structured academic records, reusable data and easier timetable entry/editing. |
| Cumbersome manual work | The officer must manually combine many types of information. | Provide a central interface for maintaining and selecting courses, lecturers, rooms and groups. |
| Human errors / missing courses | A course may be omitted or incorrect details may be entered. | Provide required-field checks, course coverage checks and validation warnings. |
| Lecture clashes | Two sessions may overlap for the same student group or lecturer. | Detect overlapping sessions and warn/block conflicting entries. |
| Room double-booking | The same venue may be assigned to different sessions at the same time. | Check room availability before saving a timetable entry. |
| Unsuitable room allocation | Room capacity or practical facilities may not match the session. | Show room capacity and type/facilities during allocation. |
| No automated lecturer alerts | Lecturers may need manual reminders. | Generate alerts before a lecturer's scheduled session. |

## 6.3 Root Causes

- Dependence on manual compilation and checking.

- Scheduling information is distributed across different lists or people.

- Several constraints must be considered simultaneously.

- Room allocation depends on capacity and session type.

- Shared/general courses fixed by other faculties create additional scheduling constraints.

- No automated alert process is currently available.

## 6.4 Expected Improvements

The interviewee expects a correct and well-organised timetable with minimal or no errors, easier allocation of lectures and venues, and an alert facility for lecturers. The proposed system should reduce manual effort while retaining the flexibility required by the faculty's actual scheduling practices.

## 6.5 Problem-to-Requirement Traceability

| **Problem (Section 6.2)** | **Related functional requirements** |
| --- | --- |
| Time-consuming preparation | FR-01 to FR-14 |
| Cumbersome manual work | FR-01 to FR-14 |
| Human errors / missing courses | FR-11, FR-14, FR-18 |
| Lecture clashes | FR-15, FR-16, FR-17 |
| Room double-booking | FR-15 |
| Unsuitable room allocation | FR-08, FR-09, FR-10, FR-14 |
| No automated lecturer alerts | FR-26, FR-27, FR-28 |

# 7. Requirements Gathering and Analysis

## 7.1 Sources of Requirements

- Interview with the Sub-Dean / Faculty Timetable Officer.

- Review of the currently released manually prepared FCET timetable.

- Course list to be supplied by the timetable officer, when available.

## 7.2 Information Required by the System

| **Information** | **Description / Use** |
| --- | --- |
| Departments | FCET departments, including Computer Science and Data Science and Technology. |
| Programmes | Programmes under each department. As described in the interview: Computer Science, Cybersecurity and Software Engineering under Computer Science; Information Systems (INS) under Data Science and Technology. Confirm official programme names and abbreviations. |
| Courses | Course code, title, programme/department, credit units and whether theoretical, practical or mixed. |
| Lecturers | Staff ID, name and lecturer-course allocations. |
| Course allocations | Mapping of lecturers to courses; a lecturer may teach across departments. |
| Student groups / population | Programme, level and maximum number of students taking a course or group. |
| Rooms | Lecture hall/lab name, capacity, type and facilities. |
| Academic schedule constraints | Days/times, student levels, credit units, general courses and fixed times set by other faculties. |
| Timetable records | Day, start time, end time, course, lecturer, student group, room and publication/approval status. |

## 7.3 Requirements from the Interview

- The system must be flexible rather than forcing every course into one rigid time pattern.

- Authorised administration should be able to assign rooms to departments where permitted by the faculty's allocation process.

- The timetable officer/administrator should be able to assign rooms to individual courses.

- Course time allocation should take credit units into account, but should also consider the theoretical/practical nature of the course and the lecturer's approved teaching arrangement.

- The system must consider student population and room capacity.

- The system must account for general courses whose times are fixed by other faculties.

- Lecturers must be able to log in and see their allocated courses and personal teaching timetable.

- Students must be able to view the published timetable without logging in.

- The timetable must pass through an approval process before it is treated as approved/published.

- Lecturers should receive email notifications for new or updated timetables affecting them, plus two lecture reminders: 30 minutes and 10 minutes before each scheduled lecture.

## 7.4 Requirements Prioritisation

| **Priority** | **Requirements** |
| --- | --- |
| Essential | Maintain departments/programmes/courses; lecturer-course allocation; room records; create/edit timetable; conflict checking; approval status; publish timetable; student read-only access; lecturer login and personal timetable; lecturer registration verification. |
| Important | Automated lecturer alerts; room suitability guidance; timetable revision history; course coverage checks; configurable credit/practical scheduling rules. |
| To confirm | Detailed committee rejection/resubmission workflow; exact capacities/facilities for each room; whether students can submit correction reports; exact approval/rejection workflow and revision rules. |

## 7.5 Feasibility Study

Operational feasibility: The system reflects the existing roles of the Sub-Dean, Administrator, Committee and Lecturers. Successful adoption will require role-specific training, accurate source data, agreed scheduling rules and an identified system administrator.

Economic feasibility: The system may reduce repeated manual preparation, correction and distribution effort. A cost estimate cannot yet be stated because hosting, development, maintenance and email-service costs have not been collected. The faculty should compare these costs with the staff time and disruption associated with the current manual process.

Technical feasibility: The proposed browser-based system is technically achievable using a standard web application, relational database, role-based authentication and an email service. Final technology choices, hosting capacity, backup arrangements and integration requirements must be confirmed by the design team.

## 7.6 Preliminary Risk Register

| **Risk** | **Likelihood / impact** | **Mitigation / response** |
| --- | --- | --- |
| Incomplete or outdated course/lecturer data | Medium / High | Require authorised data owners, validation and a pre-semester data review. |
| Incorrect room capacity or facility information | Medium / High | Verify room inventory and capacity with HOD/Facilities before configuration. |
| Unverified lecturer self-registration | Medium / High | Use email confirmation or approved staff ID list; log verification status. |
| Email delivery failure | Medium / Medium | Record delivery status, retry failures and provide in-system notice where feasible. |
| Unauthorised access or data exposure | Medium / High | Role-based access, secure password hashing, least privilege and audit logs. |
| Stakeholder resistance or limited training | Medium / Medium | Involve users in validation, provide short training and a simple user guide. |
| Unclear Friday/break/workload rules | High / High | Obtain written faculty policy before scheduling validation is finalised. |

# 8. Business Rules and Scheduling Policies

The following rules were reported by the Sub-Dean. Where the interviewee described a guideline rather than an absolute rule, the system should allow authorised configuration rather than hard-coding a rigid policy.

1.  All courses offered by the relevant FCET departments and programmes should be captured before a timetable is finalised.

2.  Scheduling should consider the student level taking each course.

3.  Scheduling should consider the course credit units.

4.  General courses shared with other faculties must be considered.

5.  Where another faculty has fixed the time for a shared/general course, the FCET timetable must respect that fixed time.

6.  Course allocation to lecturers is based on the lecturer's specialisation.

7.  A lecturer may be allocated courses across more than one department.

8.  Room allocation must consider the maximum student population for the course or group.

9.  Room allocation must consider whether the session is theoretical, practical or mixed.

10. A room must not be assigned to two different sessions at overlapping times.

11. A lecturer should not be assigned to overlapping teaching sessions.

12. The same student group should not be scheduled for two courses at the same time.

13. Where all faculty rooms are occupied, the faculty may request additional space from the school or arrange use of space belonging to another faculty, subject to approval.

14. The Dean/HOD is responsible for assigning or coordinating rooms for departments; the timetable officer/administrator allocates rooms to individual courses, subject to the faculty's authorised process.

15. The timetable is prepared twice in an academic session, according to the interview.

## 8.1 Indicative Credit-Unit and Session-Duration Guidelines

The interviewee gave the following indicative arrangements. These are not absolute system rules because the duration and split may depend on the nature of the course and the lecturer's preferred teaching arrangement. The system should therefore allow authorised users to adjust session duration and theory/practical split.

| **Course pattern** | **Guideline reported in interview** | **System treatment** |
| --- | --- | --- |
| 1-credit course | Normally 1 hour. If entirely practical, it may require about 3 hours. | Default suggestion may be 1 hour; allow authorised override to 3 hours for fully practical courses. |
| 2-credit course | Normally 2 hours. A possible split is 1 hour theory and 1 hour practical. | Allow total duration and theory/practical split to be configured. |
| 3-credit course | Normally 3 hours. A suggested split is 2 hours theory and 1 hour practical. | Allow total duration and split to be configured. |

Important: These durations should be confirmed against the university's official academic timetable policy before they are implemented as validation rules. The system should store the actual approved duration for each scheduled session.

## 8.2 Room Suitability Rules

- The room capacity should be sufficient for the expected student population.

- Practical sessions should be assigned to an appropriate laboratory or room with the required facilities.

- The interview identified approximately nine lecture halls and about three laboratories: Cybernetic Lab, Forensic Lab and iLab/Internet Lab. The analysis team has confirmed that the room information can be used as recorded.

- Room type and facilities should be recorded so that the timetable officer can select a suitable venue.

- If no suitable faculty venue is available, an authorised user may record an approved external/shared venue arrangement.

## 8.3 Scheduling Structure to Be Confirmed

The system shall support a configurable weekly scheduling grid. The following values are policy inputs and must be confirmed by the faculty before they are enforced: teaching days; daily start and end times; period length; break periods; Friday prayer block; permitted practical-session blocks; maximum consecutive teaching hours; and maximum weekly teaching workload per lecturer. No exact hours or workload limits are assumed in this analysis. The design should store these as configurable constraints rather than hard-coded values.

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

# 9. Functional Requirements

Functional requirements describe the services and actions the proposed system must provide.

| **ID** | **Functional requirement** |
| --- | --- |
| FR-01 | The system shall allow authorised administrators to create, view, update and deactivate faculty departments. |
| FR-02 | The system shall allow authorised administrators to maintain programmes under each department. |
| FR-03 | The system shall allow authorised administrators to add and update courses, including course code, title, programme, credit units and session type. |
| FR-04 | The system shall record whether a course is theoretical, practical or a combination of both. |
| FR-05 | The system shall maintain lecturer profiles containing a unique staff ID, lecturer name and official university email address. |
| FR-06 | The system shall record lecturer-course allocations and permit a lecturer to be associated with courses in different departments. |
| FR-07 | The system shall maintain student groups by programme and level, including the expected or maximum population for a course/group. |
| FR-08 | The system shall maintain lecture halls and laboratories, including name, capacity, room type and facilities. |
| FR-09 | The system shall support authorised allocation or assignment of rooms to departments. |
| FR-10 | The system shall allow the timetable officer/authorised administrator to assign rooms to individual courses or sessions. |
| FR-11 | The system shall allow authorised users to create, edit, save and review timetable entries. |
| FR-12 | Each timetable entry shall record the course, lecturer, student group, venue, day, start time and end time. |
| FR-13 | The system shall support flexible session durations and theory/practical splits rather than enforcing one fixed duration for every course. |
| FR-14 | The system shall consider credit units, student level, course type, student population and shared/general-course fixed times during timetable preparation. |
| FR-15 | The system shall detect or warn about room overlaps before a timetable entry is saved or submitted. |
| FR-16 | The system shall detect or warn about overlapping sessions for the same lecturer. |
| FR-17 | The system shall detect or warn about overlapping sessions for the same student group. |
| FR-18 | The system shall identify courses from the supplied course list that have not yet been scheduled. |
| FR-19 | The system shall allow a timetable to be submitted to the timetable committee for approval. |
| FR-20 | The system shall allow the authorised Timetable Committee to approve or reject a submitted timetable version, record comments, return rejected versions for correction and permit resubmission while retaining version history. |
| FR-21 | The system shall prevent an unapproved timetable from being labelled as approved. |
| FR-22 | The system shall allow authorised users to publish an approved timetable for student and lecturer viewing. |
| FR-23 | The system shall provide public/read-only timetable viewing for students without requiring student login. |
| FR-24 | The system shall allow lecturers to register with their staff ID, official university email address and a password created by them, then sign in using staff ID and password to view their allocated courses and personal teaching timetable. |
| FR-25 | The system shall display the lecturer’s staff ID, name, official university email address and allocated courses on the lecturer profile. |
| FR-26 | The system shall send two email reminders to the lecturer’s registered official university email address for each scheduled lecture: 30 minutes and 10 minutes before the lecture. Each reminder shall include the course, time and venue. |
| FR-27 | The system shall allow authorised users to revise a timetable and publish an updated version; affected lecturers shall receive an email describing changes to their allocated courses. |
| FR-28 | The system shall retain timetable publication and revision information and notify affected lecturers by email when a new timetable is published or an update changes their allocated courses. |
| FR-29 | The system shall allow lecturers or authorised users to report or record timetable issues for review. |
| FR-30 | The system shall provide role-based access so that users can perform only the actions permitted for their roles. |

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

# 10. Non-Functional Requirements

Non-functional requirements describe the quality attributes and operating conditions expected of the system. The following are proposed requirements and should be agreed with the project supervisor and stakeholders.

| **ID** | **Non-functional requirement** |
| --- | --- |
| NFR-01 Usability | The interface should be simple and understandable for timetable officers and administrators who may not have advanced technical skills. |
| NFR-02 Performance | Common actions such as opening a timetable, viewing a lecturer's schedule and checking a proposed session should complete within an acceptable response time under normal faculty usage. |
| NFR-03 Reliability | The system should save timetable information consistently and minimise loss of entered data. |
| NFR-04 Availability | The system should be accessible when authorised users need to prepare, review or view the timetable, subject to university hosting and network availability. |
| NFR-05 Security | Administrative and lecturer accounts must be protected by authentication; access must be controlled by role. |
| NFR-06 Privacy | Lecturer and administrative information must not be exposed to unauthorised users. Students should see only published timetable information. |
| NFR-07 Data integrity | The system should validate required fields and maintain valid links between courses, lecturers, groups, rooms and timetable entries. |
| NFR-08 Maintainability | Academic data such as departments, programmes, rooms and course records should be updateable without changing the application code. |
| NFR-09 Flexibility | Authorised users should be able to adjust session durations, practical/theory splits and room assignments to reflect approved faculty arrangements. |
| NFR-10 Compatibility | The system should be usable on commonly available modern web browsers and desktop/mobile devices, subject to the final implementation decision. |
| NFR-11 Auditability | Important actions such as timetable submission, approval, rejection, publication and revision should be traceable by user and date/time. |
| NFR-12 Backup and recovery | The system should support regular data backup and restoration procedures established by the system administrator. |
| NFR-13 Performance | The timetable page shall load within 3 seconds for at least 95% of requests under the agreed normal faculty load. |
| NFR-14 Performance | A clash-check operation shall complete within 5 seconds for a timetable containing up to the maximum agreed faculty dataset. |
| NFR-15 Reliability | The system shall send timetable-change and scheduled lecture alerts within 1 minute of the configured trigger, subject to email-service availability. |
| NFR-16 Security | The system shall require verified lecturer registration before account activation; unverified accounts shall not access personal timetable data. |

# 11. System Requirements Specification (SRS)

## 11.1 System Overview

The proposed system is a role-based timetable management application for FCET. It centralises the academic information used to prepare a timetable, supports scheduling and conflict validation, provides an approval workflow, publishes approved timetables and gives lecturers access to their personal schedules and alerts.

## 11.2 User Classes

- Timetable Officer: prepares, edits, validates and submits faculty timetables.

- Administrator: maintains permitted records and supports timetable operations.

- Dean/HOD: provides or manages department-level information and room allocations according to assigned permissions.

- Timetable Committee Member: reviews and approves or rejects submitted timetables.

- Lecturer: registers with staff ID, official university email address and a password created by the lecturer; signs in using staff ID and password to view allocated courses and personal teaching timetable and receives email notifications.

- Student/Public Viewer: views the approved published timetable without signing in.

## 11.3 Core System Modules

| **Module** | **Main responsibilities** |
| --- | --- |
| Academic Structure Management | Departments, programmes, courses, levels and credit units. |
| Lecturer and Course Allocation | Lecturer profiles, specialisations and course assignments. |
| Room Management | Lecture halls/labs, capacity, room type, facilities and department allocation. |
| Timetable Preparation | Create, edit and save timetable entries. |
| Scheduling Validation | Check course coverage, lecturer/room/student-group clashes and room suitability. |
| Approval Management | Submit timetable, record committee approval/rejection and status. |
| Publication and Viewing | Publish approved timetable; provide student read-only view and lecturer personal view. |
| Lecturer Alerts | Generate reminders for upcoming teaching sessions. |
| Administration and Audit | Manage user roles, permissions and important activity records. |

## 11.4 Data Requirements

The system must store the entities and relationships described in Section 15. At minimum, it must retain department/programme/course records, lecturer records and course allocations, student-group population, room details, timetable entries, approval decisions, user accounts and alert records.

For performance planning, the design team should note the approximate scale indicated by the interview: about twelve faculty venues (nine lecture halls and three laboratories); total course, lecturer and student-group counts are to be confirmed from faculty records (see Section 17.3).

## 11.5 External Interfaces

- User interface: browser-based pages for authorised administrators, committee members and lecturers, plus a public timetable viewing page.

- Notification interface: the system shall send email notifications to the official university email address provided by each lecturer. It shall notify affected lecturers when a new timetable is published or when a change affects their allocated courses. It shall also send two reminders for each scheduled lecture: 30 minutes and 10 minutes before the lecture, including the course, time and venue.

- Data interface: authorised users enter or update academic records. Any import from spreadsheets or other university systems is a possible future enhancement and is not confirmed as a current requirement.

## 11.6 Processing Requirements

1.  An authorised user enters or updates the academic and room information.

2.  The timetable officer selects the relevant session, courses, lecturers, student groups and available rooms.

3.  The system supports venue selection by displaying relevant student-population, room-capacity, room-facility and session-type information; the authorised timetable officer makes the allocation decision.

4.  The system checks for room, lecturer and student-group overlaps and flags missing course entries.

5.  The timetable officer corrects identified issues and submits the timetable for approval.

6.  The committee records approval or rejection.

7.  After approval, an authorised user publishes the timetable.

8.  Students view the published timetable; lecturers sign in to view their personal schedule and receive alerts.

## 11.7 Acceptance Criteria

- An authorised user can maintain the faculty's departments, programmes, courses, lecturers, allocations and rooms.

- A timetable entry cannot be silently saved with a conflicting room, lecturer or student-group booking; the system must at least issue a clear warning and require authorised resolution.

- The system can identify courses in the course list that are missing from the draft timetable.

- The committee can record approval or rejection of a submitted timetable.

- Students can view the approved timetable without creating an account.

- A lecturer can sign in and see only the teaching schedule associated with that lecturer's account.

- Lecturer alerts are generated according to the agreed alert timing and channel.

- An authorised user can revise and republish a timetable while preserving its status/history.

# 12. Context Diagram

The context diagram shows the proposed system as one process and identifies the external people or groups that exchange information with it.

![Figure 12.1: Context Diagram.](docs/deliverables/src/media/analysis/media/image1.png){width=6.25in}

The main external entities are the Sub-Dean/Timetable Officer, Dean/HODs, Timetable Committee, Lecturers, Students and System Administrator. The system receives academic data, room allocations, timetable entries and approval decisions, and provides draft/approved timetables, personal teaching schedules, published timetable information and lecturer alerts.

# 13. Data Flow Diagrams

## 13.1 Level 0 Data Flow Diagram

The Level 0 DFD decomposes the system into major processes: maintaining academic information, creating and validating the timetable, and approving/publishing the timetable.

![Figure 13.1: Level 0 Data Flow Diagram.](docs/deliverables/src/media/analysis/media/image8.png){width=6.25in}

## 13.2 Level 1 Process Decomposition (Textual)

| **Process** | **Sub-processes** | **Main data stores** |
| --- | --- | --- |
| 1.0 Manage Academic Information | 1.1 Maintain departments/programmes; 1.2 Maintain courses; 1.3 Maintain lecturers and course allocations; 1.4 Maintain student groups/population; 1.5 Maintain rooms and facilities. | D1 Academic Data; D3 User Data |
| 2.0 Create and Validate Timetable | 2.1 Select academic session; 2.2 Select course and student group; 2.3 Assign lecturer; 2.4 Select day/time; 2.5 Select room; 2.6 Check overlaps and suitability; 2.7 Check course coverage. | D1 Academic Data; D2 Timetable Data |
| 3.0 Approve and Publish Timetable | 3.1 Submit draft; 3.2 Review by committee; 3.3 Record approval/rejection; 3.4 Publish approved version; 3.5 Generate lecturer schedules and alerts; 3.6 Publish revisions. | D2 Timetable Data; D3 User and Alert Data |

## 13.3 Key Data Flows

- Academic information flows from authorised administrative users into the academic records.

- Room and department allocation information flows from the Dean/HOD or authorised administrator.

- Course, lecturer and student-group information is used by the timetable preparation process.

- A draft timetable is sent to the committee for review.

- Approval or rejection information is returned to the system.

- Approved timetable data is made available to students and lecturers.

- Lecturer-specific session data is used to generate personal timetables, timetable-change emails and two pre-lecture reminder emails.

# 14. Use Case Diagram and Descriptions

The use case diagram identifies the main actions each category of user performs with the system.

![Figure 14.1: Use Case Diagram.](docs/deliverables/src/media/analysis/media/image3.png){width=6.25in}

## 14.1 Use Case Descriptions

| **Use case** | **Primary actor** | **Description** | **Expected result** |
| --- | --- | --- | --- |
| UC-01 Maintain Academic Structure | Administrator / authorised timetable officer | Add or update departments, programmes and courses. | The records are saved and available for timetable preparation. |
| UC-02 Maintain Lecturer Records | Administrator | Register or update lecturer name and staff ID. | Lecturer profile is stored. |
| UC-03 Allocate Courses to Lecturers | Authorised administrator / timetable officer | Assign courses to lecturers based on approved course allocation and specialisation. | Course allocation is recorded; lecturers can see their allocated courses. |
| UC-04 Maintain Rooms | Administrator / authorised Dean or HOD | Record rooms, capacity, room type and facilities; assign rooms to departments where authorised. | Room inventory and department allocation are updated. |
| UC-05 Create Timetable | Sub-Dean / Timetable Officer | Select courses, groups, lecturers, days, times and rooms. | A draft timetable is created. |
| UC-06 Validate Timetable | Sub-Dean / Timetable Officer | Run checks for missing courses, room clashes, lecturer clashes, student-group clashes and room suitability. | The system displays conflicts and warnings for correction. |
| UC-07 Submit Timetable for Approval | Sub-Dean / Timetable Officer | Submit a completed draft to the committee. | The timetable status changes to submitted/pending approval. |
| UC-08 Approve or Reject Timetable | Timetable Committee | Review the submitted timetable and record approval or rejection. | Decision and comments/status are recorded. |
| UC-09 Publish Timetable | Authorised timetable officer / administrator | Publish an approved timetable. | The approved timetable becomes available to viewers. |
| UC-10 View Published Timetable | Student | Open and view the approved faculty timetable without signing in. | Published timetable is displayed in read-only form. |
| UC-11 View Personal Teaching Timetable | Lecturer | Sign in using lecturer account and open personal timetable. | Only sessions allocated to that lecturer are displayed. |
| UC-12 Receive Lecture Alert | Lecturer | Receive a reminder before a scheduled lecture. | The alert identifies course, time and venue. |
| UC-13 Revise Timetable | Sub-Dean / authorised administrator | Edit an existing timetable in response to an approved change or reported issue. | A revised timetable version is saved and, after approval where required, republished. |

# 15. Entity Relationship Diagram and Data Description

The ERD below is a proposed logical data model based on the information gathered. It identifies the main entities needed to support timetable preparation. The System Design Team may refine keys, attributes and relationships during database design.

![Figure 15.1: Entity Relationship Diagram.](docs/deliverables/src/media/analysis/media/image4.png){width=6.25in}

## 15.1 Main Entities and Suggested Attributes

| **Entity** | **Suggested attributes** |
| --- | --- |
| DEPARTMENT | department_id (PK), department_name |
| PROGRAMME | programme_id (PK), department_id (FK), programme_name, programme_code |
| COURSE | course_id (PK), programme_id (FK), course_code, course_title, credit_units, session_type |
| LECTURER | lecturer_id (PK), staff_id (unique), lecturer_name |
| COURSE_ALLOCATION | allocation_id (PK), course_id (FK), lecturer_id (FK), academic_session |
| STUDENT_GROUP | group_id (PK), programme_id (FK), level, population |
| ROOM | room_id (PK), room_name, capacity, room_type, facilities, department_id (optional FK) |
| TIMETABLE_ENTRY | entry_id (PK), course_id (FK), lecturer_id (FK), group_id (FK), room_id (FK), day, start_time, end_time, session_type, status |
| TIMETABLE_VERSION | version_id (PK), academic_session, version_number, created_by, created_at, status |
| APPROVAL | approval_id (PK), version_id (FK), committee_member, decision, decision_date, comments |
| USER_ACCOUNT | user_id (PK), username, password_hash, role, linked_lecturer_id (optional FK), active_status |
| NOTIFICATION | notification_id (PK), lecturer_id (FK), entry_id (optional FK), version_id (optional FK), message, scheduled_send_time, sent_status |

## 15.2 Relationship Explanations

- One department can contain many programmes; each programme belongs to one department.

- One programme can offer many courses; each course is associated with the relevant programme in the initial model. If courses are shared across programmes, the design should use a many-to-many COURSE_PROGRAMME link instead.

- One lecturer can be allocated many courses, and a course may have one or more allocated lecturers if faculty policy permits; COURSE_ALLOCATION records the assignment.

- One programme can have multiple student groups/levels.

- One room can be used for many timetable entries at different times, but not for overlapping entries.

- One lecturer can have many timetable entries at different times, but not overlapping teaching entries.

- One student group can have many timetable entries at different times, but not overlapping entries.

- One timetable version can have many timetable entries and approval records.

- One lecturer can receive many notifications, each associated with a scheduled timetable entry and/or the timetable version that triggered it.

## 15.3 Important Data Validation

- Staff ID must be unique for each lecturer.

- Course code should be unique within the relevant academic catalogue or session.

- Credit units must be a valid positive value.

- Room capacity must be a positive number.

- End time must be later than start time.

- Timetable entries must reference existing courses, lecturers, groups and rooms.

- Overlapping room, lecturer and student-group allocations must be detected.

- Only approved timetable versions should be published as official.

# 16. Input, Process and Output Analysis

| **Category** | **Examples** |
| --- | --- |
| Inputs | Department/programme list; course list; credit units; practical/theory classification; lecturer records and course allocations; student population; room inventory/capacity/facilities; fixed general-course times; academic session and timetable constraints. |
| Processes | Maintain records; allocate rooms; create timetable entries; calculate or suggest durations; validate course coverage; detect clashes; submit for approval; approve/reject; publish; generate lecturer schedules and alerts. |
| Outputs | Draft timetable; conflict and missing-course reports; room allocation list; approved faculty timetable; public timetable view; lecturer-specific timetable; lecture alerts; approval and revision history. |

# 17. Assumptions, Constraints and Outstanding Clarifications

## 17.1 Assumptions

- The faculty will provide accurate and updated course, programme, lecturer allocation, student population and room information.

- The Timetable Committee, chaired by the Director of Academic Planning, will approve the prepared timetable.

- Students will access only published timetable information and will not need system accounts.

- Lecturers will register using their staff ID, official university email address and a password they create; subsequent login will use staff ID and password.

- The system will support flexible scheduling rather than enforcing every duration rule as fixed.

- The approximate room inventory reported during the interview will be verified before configuration.

## 17.2 Constraints

- The project is limited to FCET as described in the current project scope.

- Private lecturer-course allocation records may not be available to the analysis team; access must follow university privacy requirements.

- The system depends on the accuracy and timely availability of information supplied by authorised faculty personnel.

- Email notifications depend on lecturers providing valid official university email addresses and on the availability of the university email service.

- Use of rooms belonging to other faculties requires coordination and approval outside the system.

## 17.3 Outstanding Clarifications Before Design Is Finalised (Unresolved Items Only)

10. Resolved: the faculty name and department/programme structure are recorded in Appendix D. This item is removed from the outstanding clarification list.

11. Record or verify the capacity and facilities of each room before the design team finalises room-suitability data. Room allocation must be based on the maximum number of students taking each course and the type of session; the system should support the authorised officer's decision rather than assign a room automatically without this information.

12. Confirm whether a course can have multiple lecturers or multiple class groups in one academic session.

13. Confirm whether a course may be shared across programmes/departments and how shared-course records should be represented.

14. Confirm the official policy for credit-unit duration and practical/theory split. The interviewee described these as flexible guidelines.

15. Confirm who has authority to assign rooms to departments and which users may enter or change those allocations in the system.

16. Resolved for requirements baseline: the Timetable Committee, chaired by the Director of Academic Planning, approves or rejects a submitted version. The detailed comments, correction and resubmission workflow is now specified in FR-20; confirm operational details with the Committee.

17. Resolved: lecturer reminders are specified as email alerts 30 minutes and 10 minutes before each lecture, sent to the official university email address. This item is removed from the outstanding clarification list.

18. The proposed lecturer login method has been specified: staff ID and a password created by the lecturer. During registration, the lecturer also provides an official university email address for notifications. The design team should define a secure password-handling and account-verification process.

19. Confirm whether students can submit timetable correction reports or whether complaints must continue to go through course representatives/lecturers.

20. Confirm how timetable versions are identified and whether old versions should remain viewable for reference.

Collect and verify baseline counts for the current semester: total courses, lecturers, student groups, usable rooms/laboratories and recorded timetable clashes. These values are intentionally left unreported until confirmed by faculty records.

## 17.4 Observation Status

Observation is not included as a completed method because the team has not stated that it directly observed the timetable officer preparing a timetable. The team may add an observation report later if it observes the process. Document review is appropriate because the team reviewed the released timetable, but the private course allocation list was not reviewed.

# 18. System Analysis Conclusion and Handover

The analysis established that FCET currently prepares its faculty lecture timetable manually. The Sub-Dean is responsible for preparing the timetable, while the timetable committee chaired by the Director of Academic Planning approves it. The timetable is prepared twice in an academic session and takes approximately two months to complete. The process requires information about departments, programmes, courses, lecturer-course allocations, student populations, rooms, credit units, practical requirements, student levels and general courses fixed by other faculties.

The main challenges identified during the interview are the time and effort required for manual preparation, the possibility of errors and lecture clashes, the need to make room allocation easier, and the absence of automated alerts for lecturers. The proposed system is therefore expected to centralise the relevant information, support flexible timetable preparation, validate room/lecturer/student-group conflicts, support committee approval, publish approved timetables, provide students with read-only access, and give lecturers personal schedules and alerts.

This document forms the System Analysis deliverable for Group 1. It is intended to be handed over to the System Design Team as the basis for designing the system architecture, database schema, interfaces and detailed technical solution. Any outstanding items listed in Section 17.3 should be confirmed with the relevant FCET stakeholders before the design is treated as final.

# 19. Appendix A: Interview Record Summary

| **Topic** | **Information obtained** |
| --- | --- |
| Interviewee | Sub-Dean / Faculty Timetable Officer. |
| Preparation responsibility | Sub-Dean prepares the faculty timetable. |
| Approval responsibility | Timetable committee chaired by Director of Academic Planning. |
| Frequency and duration | Twice per academic session; approximately two months to prepare a complete faculty timetable. |
| Current method | Manual preparation; released timetable is compiled and shared as PDF through faculty platform. |
| Departments/programmes | Department of Computer Science: Computer Science (CMP), Software Engineering (SEN), Cyber Security (CYB). Department of Data Science and Technology: Information Systems (INS). |
| Rooms | About nine lecture halls and three laboratories: Cybernetic Lab, Forensic Lab and iLab/Internet Lab. |
| Lecturer allocation | Based on lecturer specialisation; a lecturer may teach across departments. |
| Room allocation | Dean/HOD assigns or coordinates rooms for departments; timetable officer/administrator assigns rooms to individual courses. |
| Room suitability | Student population, room capacity, facilities and whether the session is theoretical or practical. |
| Scheduling constraints | Student level, credit units, complete course coverage, shared/general courses and fixed times from other faculties. |
| Changes and complaints | Lecturers or course representatives may approach the administrator/timetable officer. |
| Challenges | Time-consuming, cumbersome, prone to errors and clashes; no automated lecturer alerts. |
| Expected improvement | More accurate timetable, easier course/venue allocation and lecturer alerts. |

# 20. Appendix B: Document Review Record

Document reviewed: the currently released FCET faculty lecture timetable, prepared manually by the Sub-Dean. Purpose of review: to understand the existing timetable output and how it is presented for distribution. The lecturer-course allocation list was not reviewed because it was not released due to privacy concerns. A course list was expected to be shared separately.

# 21. Appendix C: Note on Diagrams

The diagrams in this report are analysis-level representations. The System Design Team may refine them after confirming the outstanding requirements. The ERD is a logical starting model rather than a final physical database design. The DFD is a Level 0 overview supported by a textual Level 1 decomposition.

# 22. Appendix D: Terminology and Updated Faculty Structure

Terminology: In a formal interview report, 'interviewer' means the person or team asking the questions, and 'interviewee' means the person answering them. Both terms are correct. For clarity in this project, the report should primarily identify the participants by their roles: the System Analysts conducted the interview, and the Sub-Dean / Faculty Timetable Officer provided the information. The terms interviewer and interviewee may still be used when describing the research method.

Updated faculty structure supplied by the System Analysis Team: Faculty of Computing Engineering and Technology (FCET). The faculty has two departments: Department of Computer Science and Department of Data Science and Technology. Under the Department of Computer Science are CMP, SEN and CYB. Under the Department of Data Science and Technology is Information Systems (INS). The formal classification of CMP, SEN and CYB should be confirmed from official faculty records before the final database structure is designed.

Lecturer notification requirements: Lecturers shall register using their staff ID, official university email address and a password they create. They shall subsequently sign in using staff ID and password. The system shall email the lecturer's official university email address when a new timetable is published or when an update affects the lecturer's allocated courses. For each scheduled lecture, the system shall send two reminders: 30 minutes before and 10 minutes before the lecture. Each reminder shall include the course, time and venue.

# 23. Appendix E: Glossary

| **Term** | **Meaning** |
| --- | --- |
| Academic session | The university-defined academic period for which a timetable is prepared. |
| Clash | An overlapping assignment involving the same lecturer, student group or room. |
| Course allocation | The recorded assignment of a lecturer to a course. |
| DFD | Data Flow Diagram; shows how data moves between entities, processes and data stores. |
| ERD | Entity Relationship Diagram; shows data entities, keys and relationships. |
| Timetable entry | A scheduled teaching session with a course, lecturer, group, room, day and time. |
| Timetable version | A separately identifiable draft or published revision of a timetable. |
| Verification | A check that a lecturer account belongs to an authorised staff member. |
| Crow’s-foot notation | ERD notation used to show one, many and optional relationship cardinalities. |

# 24. Appendix F: Level 1 Data Flow Diagrams

## Process 1.0: Maintain Academic Information

![Figure 13.2: Level 1 DFD: Maintain Academic Information.](docs/deliverables/src/media/analysis/media/image9.png){width=6.25in}

## Process 2.0: Create and Validate Timetable

![Figure 13.3: Level 1 DFD: Create and Validate Timetable.](docs/deliverables/src/media/analysis/media/image10.png){height=7.1in}

## Process 3.0: Review, Approve and Publish

![Figure 13.4: Level 1 DFD: Review, Approve and Publish.](docs/deliverables/src/media/analysis/media/image11.png){height=7.1in}
