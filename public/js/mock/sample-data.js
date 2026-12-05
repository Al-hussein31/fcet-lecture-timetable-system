/**
 * sample-data.js
 *
 * What it is: realistic SAMPLE data for FCET, used to design, demo and test the system.
 *
 * IMPORTANT: every person here is fictional. The real lecturer-course allocation list is
 * private (analysis section 3.4), so no real names are used. Email addresses use the official
 * domain to look realistic, but the system never sends email to them (outbox or redirect mode).
 *
 * The faculty structure (2 departments, 4 programmes), the three lab names and the general
 * courses fixed by other faculties all come from the System Analysis interview.
 * Room capacities and course lists are realistic samples, to be replaced by faculty records.
 *
 * Who uses it:
 *   - scripts/make-sample-timetable.js builds the three timetable versions from it;
 *   - public/js/mock/mock-server.js answers the pages' requests from it (design phase);
 *   - Plan 2's seed generator turns it into SQL for the real database.
 *
 * Implements: sample data for FR-01 to FR-10 (records) and spec section 15.
 */

/** The current term. Weekly lectures repeat between these dates. */
export const term = {
  id: 't1', name: '2026/2027 First Semester', semester: 1,
  startDate: '2026-09-07', endDate: '2027-01-29', isCurrent: true,
};

/** Departments (analysis Appendix D). */
export const departments = [
  { id: 'd-cs', code: 'CSC', name: 'Computer Science' },
  { id: 'd-dst', code: 'DST', name: 'Data Science and Technology' },
];

/** Programmes under each department (analysis Appendix D). */
export const programmes = [
  { id: 'p-cmp', code: 'CMP', name: 'Computer Science', departmentId: 'd-cs' },
  { id: 'p-sen', code: 'SEN', name: 'Software Engineering', departmentId: 'd-cs' },
  { id: 'p-cyb', code: 'CYB', name: 'Cyber Security', departmentId: 'd-cs' },
  { id: 'p-ins', code: 'INS', name: 'Information Systems', departmentId: 'd-dst' },
];

/**
 * Student groups: one per programme and level, with the number of students.
 * The population decides which rooms are big enough (business rule 8).
 */
const POPULATIONS = {
  CMP: { 100: 160, 200: 120, 300: 100, 400: 80 },
  SEN: { 100: 110, 200: 90, 300: 70, 400: 55 },
  CYB: { 100: 95, 200: 80, 300: 60, 400: 40 },
  INS: { 100: 60, 200: 45, 300: 35, 400: 25 },
};
export const groups = programmes.flatMap((p) =>
  [100, 200, 300, 400].map((level) => ({
    id: `${p.code.toLowerCase()}-${level}`,   // for example "cmp-300"
    programmeId: p.id,
    programme: p.code,
    level,
    label: `${p.code} ${level}L`,              // for example "CMP 300L"
    population: POPULATIONS[p.code][level],
  })),
);

/**
 * Rooms: 9 lecture halls and the 3 labs named in the interview, plus one external venue.
 * The external venue covers general courses run by other faculties (business rule 13).
 * departmentId is the Dean/HOD's room allocation to a department (FR-09); null means shared.
 */
export const rooms = [
  { id: 'r01', name: 'FCET Auditorium', capacity: 250, type: 'hall', facilities: 'Projector, PA system, air conditioning', departmentId: null, isExternal: false },
  { id: 'r02', name: 'Lecture Theatre 1', capacity: 200, type: 'hall', facilities: 'Projector, PA system', departmentId: null, isExternal: false },
  { id: 'r03', name: 'Lecture Theatre 2', capacity: 180, type: 'hall', facilities: 'Projector, PA system', departmentId: null, isExternal: false },
  { id: 'r04', name: 'Lecture Hall A', capacity: 150, type: 'hall', facilities: 'Projector, whiteboard', departmentId: 'd-cs', isExternal: false },
  { id: 'r05', name: 'Lecture Hall B', capacity: 120, type: 'hall', facilities: 'Projector, whiteboard', departmentId: 'd-cs', isExternal: false },
  { id: 'r06', name: 'Lecture Hall C', capacity: 100, type: 'hall', facilities: 'Smart board', departmentId: 'd-cs', isExternal: false },
  { id: 'r07', name: 'Seminar Room 1', capacity: 80, type: 'hall', facilities: 'Projector, round tables', departmentId: 'd-dst', isExternal: false },
  { id: 'r08', name: 'Seminar Room 2', capacity: 70, type: 'hall', facilities: 'Projector', departmentId: 'd-dst', isExternal: false },
  { id: 'r09', name: 'Tutorial Room 3', capacity: 60, type: 'hall', facilities: 'Whiteboard', departmentId: null, isExternal: false },
  { id: 'r10', name: 'iLab (Internet Lab)', capacity: 120, type: 'lab', facilities: '120 networked PCs, projector', departmentId: null, isExternal: false },
  { id: 'r11', name: 'Cybernetic Lab', capacity: 80, type: 'lab', facilities: '80 PCs, networking kits, robotics benches', departmentId: 'd-cs', isExternal: false },
  { id: 'r12', name: 'Forensic Lab', capacity: 60, type: 'lab', facilities: '60 forensic workstations, write blockers', departmentId: 'd-cs', isExternal: false },
  { id: 'x01', name: 'University Main Auditorium', capacity: 1500, type: 'hall', facilities: 'Shared university venue', departmentId: null, isExternal: true },
];

/** Lecturers (all fictional). One is on sabbatical with no courses, to show empty states. */
const L = (n, title, first, last, departmentId, specialisation, extra = {}) => ({
  id: `l${String(n).padStart(2, '0')}`,
  staffId: `AUI/FCET/0${100 + n}`,
  title,
  name: `${title} ${first} ${last}`,
  email: `${first.toLowerCase()}.${last.toLowerCase()}@alhikmah.edu.ng`,
  departmentId,
  specialisation,
  onSabbatical: false,
  ...extra,
});
export const lecturers = [
  L(1, 'Prof.', 'Abdulrasheed', 'Olatunji', 'd-cs', 'Artificial Intelligence'),
  L(2, 'Dr.', 'Aminat', 'Yusuf', 'd-cs', 'Operating Systems'),
  L(3, 'Dr.', 'Ibrahim', 'Salihu', 'd-cs', 'Computer Networks'),
  L(4, 'Dr.', 'Folasade', 'Adebayo', 'd-cs', 'Software Architecture'),
  L(5, 'Dr.', 'Musa', 'Abubakar', 'd-cs', 'Algorithms'),
  L(6, 'Mr.', 'Tunde', 'Ogunleye', 'd-cs', 'Programming Languages'),
  L(7, 'Mrs.', 'Khadijat', 'Bello', 'd-cs', 'Databases'),
  L(8, 'Dr.', 'Chinedu', 'Okafor', 'd-cs', 'Offensive Security'),
  L(9, 'Dr.', 'Halimat', 'Abdulkadir', 'd-cs', 'Digital Forensics'),
  L(10, 'Mr.', 'Emeka', 'Nwosu', 'd-cs', 'Cryptography'),
  L(11, 'Dr.', 'Zainab', 'Lawal', 'd-dst', 'Information Systems'),
  L(12, 'Mr.', 'Abdulwasiu', 'Alabi', 'd-dst', 'Data Analytics'),
  L(13, 'Mrs.', 'Rukayat', 'Oyelami', 'd-dst', 'Management Information Systems'),
  L(14, 'Dr.', 'Yakubu', 'Danjuma', 'd-dst', 'Enterprise Systems'),
  L(15, 'Mr.', 'Samuel', 'Adeyemi', 'd-cs', 'Web Technologies'),
  L(16, 'Mrs.', 'Maryam', 'Ishola', 'd-cs', 'Human Computer Interaction'),
  L(17, 'Dr.', 'Olusegun', 'Akinwale', 'd-cs', 'Compilers and Numerical Computing'),
  L(18, 'Mr.', 'Habeeb', 'Raji', 'd-cs', 'Computer Graphics'),
  L(19, 'Dr.', 'Nkechi', 'Eze', 'd-cs', 'Software Quality'),
  L(20, 'Mr.', 'Sodiq', 'Ajibola', 'd-cs', 'DevOps'),
  L(21, 'Mrs.', 'Fatimah', 'Suleiman', 'd-cs', 'Object-Oriented Programming'),
  L(22, 'Dr.', 'Kehinde', 'Oladipo', 'd-cs', 'Project Management'),
  L(23, 'Mr.', 'Ahmed', 'Garba', 'd-cs', 'Mobile Computing'),
  L(24, 'Mrs.', 'Bilikis', 'Adewale', 'd-cs', 'Security Governance'),
  L(25, 'Mr.', 'Yusuf', 'Olanrewaju', 'd-cs', 'Computer Systems'),
  L(26, 'Dr.', 'Adaeze', 'Obi', 'd-dst', 'E-Commerce and Decision Support'),
  L(27, 'Mr.', 'Jamiu', 'Oseni', 'd-cs', 'Theory of Computation'),
  L(28, 'Prof.', 'Mohammed', 'Kolawole', 'd-cs', 'Secure Software', { onSabbatical: true }),
];

/**
 * How many theory and practical hours a course gets, from its credit units and type.
 * These follow the interview's guideline (analysis 8.1). The system stores the result on each
 * course, so the faculty can override any single course without changing this rule.
 *
 * @param {number} units credit units (1 to 3)
 * @param {'theory'|'practical'|'mixed'} type
 * @returns {{theoryHours:number, practicalHours:number}}
 */
function hoursFor(units, type) {
  if (type === 'practical') return { theoryHours: 0, practicalHours: 3 };          // fully practical: about 3 hours
  if (type === 'mixed') return units === 3 ? { theoryHours: 2, practicalHours: 1 }  // 3 units: 2 theory + 1 practical
    : { theoryHours: 1, practicalHours: 1 };                                         // 2 units: 1 theory + 1 practical
  return { theoryHours: units, practicalHours: 0 };                                  // theory: 1 hour per unit
}

/*
 * The course list in one readable table.
 * Columns: code, title, credit units, type, programmes taking it, lecturer id.
 * A course listed with several programmes is shared: those groups sit in the same lecture.
 */
const COURSE_TABLE = [
  // 100 level
  ['CMP 101', 'Introduction to Computer Science', 3, 'theory', ['CMP'], 'l18'],
  ['CMP 103', 'Introduction to Problem Solving', 2, 'theory', ['CMP'], 'l27'],
  ['CMP 105', 'Introduction to Web Technologies', 2, 'theory', ['CMP'], 'l15'],
  ['SEN 101', 'Introduction to Software Engineering', 2, 'theory', ['SEN'], 'l04'],
  ['SEN 103', 'Fundamentals of Programming', 3, 'mixed', ['SEN'], 'l21'],
  ['SEN 105', 'Software Engineering Tools Lab', 1, 'practical', ['SEN'], 'l20'],
  ['CYB 101', 'Introduction to Cyber Security', 2, 'theory', ['CYB'], 'l24'],
  ['CYB 103', 'Computer Hardware Fundamentals', 2, 'mixed', ['CYB'], 'l25'],
  ['CYB 105', 'Introduction to Linux', 2, 'mixed', ['CYB'], 'l25'],
  ['INS 101', 'Introduction to Information Systems', 2, 'theory', ['INS'], 'l13'],
  ['INS 103', 'Digital Literacy and Productivity Tools', 2, 'mixed', ['INS'], 'l12'],
  ['INS 105', 'Principles of Management', 2, 'theory', ['INS'], 'l13'],
  // 200 level
  ['CMP 201', 'Computer Programming I', 3, 'theory', ['CMP', 'SEN'], 'l06'],
  ['CMP 203', 'Discrete Structures', 3, 'theory', ['CMP'], 'l05'],
  ['CMP 205', 'Computer Architecture and Organisation', 2, 'theory', ['CMP', 'CYB'], 'l02'],
  ['CMP 207', 'Programming Laboratory I', 1, 'practical', ['CMP'], 'l06'],
  ['CMP 209', 'Data Structures', 3, 'theory', ['CMP'], 'l27'],
  ['SEN 201', 'Object-Oriented Programming', 3, 'mixed', ['SEN'], 'l21'],
  ['SEN 203', 'Software Requirements Engineering', 2, 'theory', ['SEN'], 'l16'],
  ['SEN 205', 'Software Design Patterns', 2, 'theory', ['SEN'], 'l23'],
  ['CYB 201', 'Principles of Cryptography', 3, 'theory', ['CYB'], 'l10'],
  ['CYB 203', 'Network Fundamentals', 2, 'mixed', ['CYB'], 'l03'],
  ['CYB 205', 'Operating Systems Security', 2, 'theory', ['CYB'], 'l25'],
  ['INS 201', 'Systems Analysis and Design', 3, 'theory', ['INS'], 'l11'],
  ['INS 205', 'Database Systems I', 3, 'mixed', ['INS'], 'l07'],
  ['INS 207', 'Business Process Management', 2, 'theory', ['INS'], 'l13'],
  ['INS 209', 'Statistics for Data Analysis', 3, 'theory', ['INS'], 'l12'],
  // 300 level
  ['CMP 301', 'Operating Systems', 3, 'theory', ['CMP'], 'l02'],
  ['CMP 303', 'Analysis of Algorithms', 3, 'theory', ['CMP', 'SEN'], 'l05'],
  ['CMP 305', 'Computer Networks', 3, 'theory', ['CMP', 'CYB'], 'l03'],
  ['CMP 307', 'Database Management Systems', 3, 'mixed', ['CMP'], 'l07'],
  ['CMP 309', 'Numerical Methods', 2, 'theory', ['CMP'], 'l17'],
  ['SEN 301', 'Software Architecture and Design', 3, 'theory', ['SEN'], 'l04'],
  ['SEN 303', 'Software Testing and Quality Assurance', 2, 'mixed', ['SEN'], 'l19'],
  ['SEN 305', 'Web Application Development', 2, 'mixed', ['SEN'], 'l15'],
  ['SEN 307', 'DevOps and Continuous Delivery', 2, 'mixed', ['SEN'], 'l20'],
  ['CYB 301', 'Ethical Hacking and Penetration Testing', 3, 'mixed', ['CYB'], 'l08'],
  ['CYB 303', 'Digital Forensics', 3, 'mixed', ['CYB'], 'l09'],
  ['CYB 305', 'Security Policies and Governance', 2, 'theory', ['CYB'], 'l24'],
  ['CYB 307', 'Secure Software Development', 2, 'mixed', ['CYB'], 'l08'],
  ['INS 301', 'Enterprise Information Systems', 3, 'theory', ['INS'], 'l14'],
  ['INS 303', 'Data Mining and Business Intelligence', 2, 'mixed', ['INS'], 'l12'],
  ['INS 305', 'IT Project Management', 2, 'theory', ['INS', 'SEN'], 'l22'],
  ['INS 307', 'Systems Integration', 2, 'theory', ['INS'], 'l14'],
  // 400 level
  ['CMP 401', 'Research Methodology', 2, 'theory', ['CMP', 'SEN', 'CYB', 'INS'], 'l27'],
  ['CMP 403', 'Artificial Intelligence', 3, 'theory', ['CMP'], 'l01'],
  ['CMP 405', 'Compiler Construction', 3, 'theory', ['CMP'], 'l17'],
  ['CMP 407', 'Computer Graphics', 2, 'mixed', ['CMP'], 'l18'],
  ['CMP 409', 'Data Science and Machine Learning', 3, 'mixed', ['CMP'], 'l01'],
  ['SEN 401', 'Software Project Management', 3, 'theory', ['SEN'], 'l22'],
  ['SEN 403', 'Mobile Application Development', 2, 'mixed', ['SEN'], 'l23'],
  ['SEN 405', 'Human Computer Interaction', 2, 'theory', ['SEN', 'INS'], 'l16'],
  ['SEN 407', 'Software Maintenance and Evolution', 2, 'theory', ['SEN'], 'l19'],
  ['CYB 401', 'Malware Analysis', 3, 'mixed', ['CYB'], 'l08'],
  ['CYB 403', 'Cloud Security', 2, 'theory', ['CYB'], 'l10'],
  ['CYB 405', 'Incident Response and Management', 2, 'theory', ['CYB'], 'l09'],
  ['CYB 407', 'Cyber Law and Digital Rights', 2, 'theory', ['CYB'], 'l24'],
  ['INS 401', 'Information Systems Audit and Control', 3, 'theory', ['INS'], 'l11'],
  ['INS 403', 'E-Commerce Systems', 2, 'theory', ['INS'], 'l26'],
  ['INS 405', 'Decision Support Systems', 2, 'mixed', ['INS'], 'l26'],
  ['INS 407', 'Knowledge Management', 2, 'theory', ['INS'], 'l26'],
];

/*
 * General courses run by other faculties. Their times are FIXED by those faculties
 * (business rule 5), so FCET must build its timetable around them. They take place in the
 * University Main Auditorium and the lecturer comes from the other faculty.
 * Columns: code, title, units, level, fixed slots [day, "HH:MM", "HH:MM"].
 */
const GENERAL_TABLE = [
  ['GST 111', 'Communication in English', 2, 100, [[1, '08:00', '10:00']]],
  ['MTH 101', 'Elementary Mathematics I', 3, 100, [[2, '08:00', '10:00'], [4, '08:00', '09:00']]],
  ['PHY 101', 'General Physics I', 2, 100, [[3, '10:00', '12:00']]],
  ['GST 212', 'Philosophy, Logic and Human Existence', 2, 200, [[2, '14:00', '16:00']]],
  ['ENT 211', 'Entrepreneurship and Innovation', 2, 200, [[4, '14:00', '16:00']]],
  ['ENT 312', 'Venture Creation', 2, 300, [[3, '14:00', '16:00']]],
];

/** "08:30" to 510 (kept local so this file has no imports and loads anywhere). */
const mins = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** Turn "CMP 301" into the id "c-cmp301". */
const courseId = (code) => `c-${code.replace(' ', '').toLowerCase()}`;

/** The department that owns a course is the department of its first programme. */
const deptOf = (progCode) => programmes.find((p) => p.code === progCode).departmentId;

export const courses = [
  ...COURSE_TABLE.map(([code, title, units, type, progs]) => ({
    id: courseId(code), code, title, creditUnits: units, sessionType: type,
    level: Number(code.split(' ')[1][0]) * 100, semester: 1,
    ...hoursFor(units, type),
    programmeCodes: progs, departmentId: deptOf(progs[0]),
    isGeneral: false, maxStudents: null,
  })),
  ...GENERAL_TABLE.map(([code, title, units, level, slots]) => ({
    id: courseId(code), code, title, creditUnits: units, sessionType: 'theory',
    level, semester: 1, theoryHours: units, practicalHours: 0,
    programmeCodes: ['CMP', 'SEN', 'CYB', 'INS'], departmentId: null,
    isGeneral: true, maxStudents: null,
    fixedSlots: slots.map(([day, s, e]) => ({ day, start: mins(s), end: mins(e) })),
  })),
];

/** Lecturer-course allocations for this term (FR-06). */
export const allocations = COURSE_TABLE.map(([code, , , , , lecturerId]) => ({
  id: `a-${courseId(code).slice(2)}`, courseId: courseId(code), lecturerId, termId: term.id,
}));

/**
 * Settings (spec section 10). These are SAMPLE values: the analysis (8.3) says the faculty
 * must confirm them, so the system stores them as settings instead of hard-coding them.
 */
export const settings = {
  teachingDays: [1, 2, 3, 4, 5],
  saturdayEnabled: false,
  dayStart: 480,          // 08:00
  dayEnd: 1080,           // 18:00
  step: 30,               // grid steps of 30 minutes
  breaks: [],
  blocked: [{ day: 5, start: 750, end: 840, label: "Jumu'ah prayer" }], // Friday 12:30 to 14:00
  creditGuideline: {
    1: { theoryHours: 1, practicalHours: 0, fullyPracticalHours: 3 },
    2: { theoryHours: 2, practicalHours: 0, mixed: { theoryHours: 1, practicalHours: 1 } },
    3: { theoryHours: 3, practicalHours: 0, mixed: { theoryHours: 2, practicalHours: 1 } },
  },
  reminderOffsets: [30, 10],
  emailDomain: 'alhikmah.edu.ng',
  emailMode: 'redirect',
  demoInbox: 'demo inbox (set on the live site)',
  demoAccounts: true,
  samplesNote: 'Sample values, to be confirmed by the faculty.',
};

/**
 * User accounts. Plain demo passwords are listed here ONLY for the demo accounts panel.
 * The real server (Plan 2) stores salted PBKDF2 hashes, never plain passwords.
 */
export const users = [
  { id: 'u-admin', username: 'admin', password: 'Admin#2026', displayName: 'System Administrator', email: 'ict.admin@alhikmah.edu.ng', role: 'admin', lecturerId: null, departmentId: null, status: 'active' },
  { id: 'u-officer', username: 'subdean', password: 'Officer#2026', displayName: 'Dr. Rasheed Adebisi', email: 'rasheed.adebisi@alhikmah.edu.ng', role: 'officer', lecturerId: null, departmentId: null, status: 'active' },
  { id: 'u-hod', username: 'hod.csc', password: 'Hod#2026', displayName: 'Prof. Abdulrasheed Olatunji', email: 'abdulrasheed.olatunji@alhikmah.edu.ng', role: 'hod', lecturerId: null, departmentId: 'd-cs', status: 'active' },
  { id: 'u-dap', username: 'dap', password: 'Committee#2026', displayName: 'Prof. Saidat Oyeleke', email: 'saidat.oyeleke@alhikmah.edu.ng', role: 'committee', lecturerId: null, departmentId: null, status: 'active' },
  { id: 'u-com2', username: 'committee2', password: 'Committee#2026', displayName: 'Dr. Ayodele Bankole', email: 'ayodele.bankole@alhikmah.edu.ng', role: 'committee', lecturerId: null, departmentId: null, status: 'active' },
  ...['l02', 'l06', 'l07', 'l08', 'l15'].map((id) => {
    const l = lecturers.find((x) => x.id === id);
    return { id: `u-${id}`, username: l.staffId, password: 'Lecturer#2026', displayName: l.name, email: l.email, role: 'lecturer', lecturerId: id, departmentId: l.departmentId, status: 'active' };
  }),
  (() => {
    const l = lecturers.find((x) => x.id === 'l19');
    return { id: 'u-l19', username: l.staffId, password: 'Lecturer#2026', displayName: l.name, email: l.email, role: 'lecturer', lecturerId: 'l19', departmentId: l.departmentId, status: 'pending' };
  })(),
];

/** The accounts shown in the "Demo accounts" panel on the login page (one per role). */
export const demoAccounts = [
  { role: 'officer', username: 'subdean', password: 'Officer#2026', label: 'Timetable Officer (Sub-Dean)' },
  { role: 'committee', username: 'dap', password: 'Committee#2026', label: 'Timetable Committee (Chair)' },
  { role: 'hod', username: 'hod.csc', password: 'Hod#2026', label: 'Head of Department' },
  { role: 'lecturer', username: 'AUI/FCET/0102', password: 'Lecturer#2026', label: 'Lecturer (Dr. Aminat Yusuf)' },
  { role: 'admin', username: 'admin', password: 'Admin#2026', label: 'System Administrator' },
];

/**
 * Sample emails already recorded by the system (FR-26 to FR-28). Times are Lagos time.
 * The reminder texts quote times and rooms from the generated version 1. If the generator
 * changes, check them again (npm run sample prints the timetable sizes).
 */
export const notifications = [
  { id: 'n1', lecturerId: 'l02', kind: 'published', recipient: 'aminat.yusuf@alhikmah.edu.ng', subject: 'Timetable published: 2026/2027 First Semester (version 1)', body: 'The faculty timetable has been published. You have 3 teaching sessions each week: CMP 301 and CMP 205. Open My timetable to see days, times and venues.', scheduledFor: '2026-11-14T10:05', sentAt: '2026-11-14T10:05', status: 'sent' },
  { id: 'n2', lecturerId: 'l06', kind: 'published', recipient: 'tunde.ogunleye@alhikmah.edu.ng', subject: 'Timetable published: 2026/2027 First Semester (version 1)', body: 'The faculty timetable has been published. Open My timetable to see your sessions for CMP 201 and CMP 207.', scheduledFor: '2026-11-14T10:05', sentAt: '2026-11-14T10:05', status: 'sent' },
  { id: 'n3', lecturerId: 'l02', kind: 'reminder_30', recipient: 'aminat.yusuf@alhikmah.edu.ng', subject: 'In 30 minutes: CMP 301 Operating Systems', body: 'Reminder: CMP 301 Operating Systems starts at 09:00 in Lecture Hall C (CMP 300L).', scheduledFor: '2026-11-30T08:30', sentAt: '2026-11-30T08:30', status: 'sent' },
  { id: 'n4', lecturerId: 'l02', kind: 'reminder_10', recipient: 'aminat.yusuf@alhikmah.edu.ng', subject: 'In 10 minutes: CMP 301 Operating Systems', body: 'Reminder: CMP 301 Operating Systems starts at 09:00 in Lecture Hall C (CMP 300L).', scheduledFor: '2026-11-30T08:50', sentAt: '2026-11-30T08:50', status: 'sent' },
  { id: 'n5', lecturerId: 'l08', kind: 'reminder_30', recipient: 'chinedu.okafor@alhikmah.edu.ng', subject: 'In 30 minutes: CYB 301 Ethical Hacking and Penetration Testing', body: 'Reminder: CYB 301 practical starts at 13:00 in Forensic Lab (CYB 300L).', scheduledFor: '2026-12-02T12:30', sentAt: null, status: 'failed', error: 'Email service timed out. Will retry.' },
  { id: 'n6', lecturerId: 'l19', kind: 'verify', recipient: 'nkechi.eze@alhikmah.edu.ng', subject: 'Activate your timetable account', body: 'Click the link to confirm this is your university email and activate your account. The link expires in 24 hours.', scheduledFor: '2026-12-03T16:20', sentAt: '2026-12-03T16:20', status: 'sent' },
  { id: 'n7', lecturerId: 'l07', kind: 'reminder_30', recipient: 'khadijat.bello@alhikmah.edu.ng', subject: 'In 30 minutes: CMP 307 Database Management Systems', body: 'Reminder: CMP 307 practical starts at 13:00 in iLab (Internet Lab) (CMP 300L).', scheduledFor: '2026-12-09T12:30', sentAt: null, status: 'queued' },
];

/** Sample issue reports (FR-29), from all three sources. */
export const issues = [
  { id: 'i1', source: 'lecturer', userId: 'u-l07', reporterName: 'Mrs. Khadijat Bello', courseCode: 'INS 205', message: 'INS 205 practical is in a room without enough working PCs. Please move it to iLab or Forensic Lab.', status: 'resolved', response: 'Moved to a lab with working PCs from version 1. Thank you.', createdAt: '2026-11-17T09:12' },
  { id: 'i2', source: 'student', userId: null, reporterName: 'Course rep, CYB 300L', programme: 'CYB', level: 300, courseCode: 'CYB 305', message: 'CYB 305 is missing from our timetable printout for Thursday. Is it still holding?', status: 'open', response: null, createdAt: '2026-12-02T18:40' },
  { id: 'i3', source: 'staff_recorded', userId: 'u-officer', reporterName: 'SEN 200L course rep (in person)', programme: 'SEN', level: 200, courseCode: 'CMP 201', message: 'SEN 200L students say CMP 201 is too far from SEN 203 on Tuesday; they need 10 minutes to walk between buildings.', status: 'in_review', response: null, createdAt: '2026-12-03T11:05' },
  { id: 'i4', source: 'student', userId: null, reporterName: '', programme: 'INS', level: 100, courseCode: null, message: 'Please can the timetable show which lectures are in the Main Auditorium? New students do not know the building.', status: 'open', response: null, createdAt: '2026-12-04T20:15' },
];

/** Sample audit trail (NFR-11). */
export const audit = [
  { id: 'au1', userId: 'u-officer', action: 'version.create', target: 'Version 1', details: 'Created first draft for 2026/2027 First Semester', at: '2026-11-03T09:00' },
  { id: 'au2', userId: 'u-officer', action: 'version.submit', target: 'Version 1', details: 'Submitted with 0 clashes, 100% coverage', at: '2026-11-10T15:30' },
  { id: 'au3', userId: 'u-dap', action: 'version.approve', target: 'Version 1', details: 'Approved', at: '2026-11-13T11:20' },
  { id: 'au4', userId: 'u-officer', action: 'version.publish', target: 'Version 1', details: 'Published. 27 lecturers notified', at: '2026-11-14T10:05' },
  { id: 'au5', userId: 'u-officer', action: 'version.revise', target: 'Version 2', details: 'Revision created from version 1', at: '2026-11-20T08:45' },
  { id: 'au6', userId: 'u-officer', action: 'version.submit', target: 'Version 2', details: 'Submitted with 0 clashes', at: '2026-11-24T14:10' },
  { id: 'au7', userId: 'u-dap', action: 'version.reject', target: 'Version 2', details: 'Rejected with comments', at: '2026-11-26T10:30' },
  { id: 'au8', userId: 'u-officer', action: 'version.revise', target: 'Version 3', details: 'Revision created from version 1', at: '2026-12-01T09:15' },
  { id: 'au9', userId: 'u-hod', action: 'room.assign', target: 'Cybernetic Lab', details: 'Assigned to Computer Science', at: '2026-12-02T12:00' },
  { id: 'au10', userId: 'u-admin', action: 'user.verify', target: 'AUI/FCET/0108', details: 'Lecturer account activated', at: '2026-12-02T16:45' },
];
