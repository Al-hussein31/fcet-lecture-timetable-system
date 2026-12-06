/**
 * layout.js
 *
 * What it does: adds the same header, navigation and footer to every page, so the HTML files
 * only contain what is special about each page. The navigation shows only the links the
 * signed-in person's role is allowed to use (FR-30).
 *
 * Every page has a <main id="main"> element; this script puts the header before it and the
 * footer after it.
 *
 * Used by: every page script (call renderLayout first).
 * Implements: FR-30 (role-based navigation), NFR-01, NFR-10.
 */
import { h, icons } from './ui.js';
import { api } from './api.js';

/** Staff navigation. `roles` lists who sees each link. */
const STAFF_NAV = [
  { id: 'dashboard', label: 'Dashboard', href: '/admin/dashboard.html', roles: ['officer', 'admin', 'hod'] },
  { id: 'timetable', label: 'Timetable', href: '/admin/timetable.html', roles: ['officer', 'admin', 'hod'] },
  { id: 'review', label: 'Review', href: '/admin/review.html', roles: ['committee'] },
  { id: 'versions', label: 'Versions', href: '/admin/versions.html', roles: ['officer', 'admin', 'committee', 'hod'] },
  {
    id: 'records', label: 'Records', roles: ['officer', 'admin', 'hod'], children: [
      { id: 'structure', label: 'Departments and programmes', href: '/admin/structure.html', roles: ['officer', 'admin'] },
      { id: 'courses', label: 'Courses', href: '/admin/courses.html', roles: ['officer', 'admin'] },
      { id: 'lecturers', label: 'Lecturers', href: '/admin/lecturers.html', roles: ['officer', 'admin'] },
      { id: 'groups', label: 'Student groups', href: '/admin/groups.html', roles: ['officer', 'admin'] },
      { id: 'rooms', label: 'Rooms', href: '/admin/rooms.html', roles: ['officer', 'admin', 'hod'] },
    ],
  },
  { id: 'issues', label: 'Issues', href: '/admin/issues.html', roles: ['officer', 'admin'] },
  { id: 'outbox', label: 'Outbox', href: '/admin/outbox.html', roles: ['officer', 'admin'] },
  { id: 'settings', label: 'Settings', href: '/admin/settings.html', roles: ['admin'] },
  { id: 'users', label: 'Users', href: '/admin/users.html', roles: ['admin'] },
  { id: 'audit', label: 'Audit log', href: '/admin/audit.html', roles: ['admin', 'officer'] },
];

const LECTURER_NAV = [
  { id: 'my-timetable', label: 'My timetable', href: '/lecturer/my-timetable.html' },
  { id: 'profile', label: 'Profile', href: '/lecturer/profile.html' },
  { id: 'issues', label: 'Report an issue', href: '/lecturer/issues.html' },
];

const PUBLIC_NAV = [
  { id: 'timetable', label: 'Timetable', href: '/index.html' },
  { id: 'board', label: 'Now and next', href: '/board.html' },
];

/** Readable role names for the user menu. */
const ROLE_NAMES = { admin: 'Administrator', officer: 'Timetable Officer', hod: 'Head of Department', committee: 'Timetable Committee', lecturer: 'Lecturer' };

/** Build one nav link (or a Records dropdown). */
function navItem(item, active, role) {
  if (item.children) {
    const kids = item.children.filter((c) => !c.roles || c.roles.includes(role));
    if (!kids.length) return null;
    const isActive = kids.some((c) => c.id === active);
    return h('li', { class: 'nav-item' },
      h('details', { class: 'nav-menu' },
        h('summary', { class: `nav-link${isActive ? ' is-active' : ''}` }, item.label),
        h('ul', { class: 'nav-sub' }, kids.map((c) =>
          h('li', {}, h('a', { href: c.href, class: c.id === active ? 'is-active' : null, 'aria-current': c.id === active ? 'page' : null }, c.label))))));
  }
  return h('li', { class: 'nav-item' },
    h('a', { href: item.href, class: `nav-link${item.id === active ? ' is-active' : ''}`, 'aria-current': item.id === active ? 'page' : null }, item.label));
}

/**
 * Add the header, navigation and footer to the page.
 * @param {{area:'public'|'lecturer'|'staff', active?:string, user?:object|null, hideSignIn?:boolean}} o
 *   hideSignIn: true on the sign-in page itself, where a "Staff sign in" button would point to the same page
 */
export function renderLayout({ area, active, user = null, hideSignIn = false }) {
  const main = document.getElementById('main');

  let items = PUBLIC_NAV;
  if (area === 'lecturer') items = LECTURER_NAV;
  if (area === 'staff') items = STAFF_NAV.filter((i) => !i.roles || i.roles.includes(user?.role));

  const navList = h('ul', { class: 'nav-list', id: 'nav-list' }, items.map((i) => navItem(i, active, user?.role)));
  const menuButton = h('button', { type: 'button', class: 'btn-icon nav-toggle', 'aria-expanded': 'false', 'aria-controls': 'nav-list', 'aria-label': 'Menu', html: icons.menu,
    onclick: (e) => { const open = navList.classList.toggle('is-open'); e.currentTarget.setAttribute('aria-expanded', String(open)); } });

  const account = user
    ? h('div', { class: 'account' },
      h('span', { class: 'account-name' }, h('strong', {}, user.name), h('span', { class: 'account-role' }, ROLE_NAMES[user.role] || user.role)),
      h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onclick: () => api.logout() }, 'Sign out'))
    : hideSignIn ? null : h('a', { class: 'btn btn-secondary btn-sm', href: '/login.html' }, 'Staff sign in');

  const header = h('header', { class: `topbar topbar-${area}` },
    h('div', { class: 'topbar-inner' },
      h('a', { class: 'brand', href: area === 'staff' ? '/admin/dashboard.html' : area === 'lecturer' ? '/lecturer/my-timetable.html' : '/index.html' },
        h('img', { src: '/img/crest-64.png', alt: 'Al-Hikmah University crest', width: '40', height: '36' }),
        h('span', { class: 'brand-text' },
          h('span', { class: 'brand-name' }, 'Lecture Timetable'),
          h('span', { class: 'brand-sub' }, 'FCET, Al-Hikmah University'))),
      h('nav', { class: 'nav', 'aria-label': 'Main' }, navList),
      account,
      menuButton));

  const footer = h('footer', { class: 'footer' },
    h('div', { class: 'footer-inner' },
      h('span', {}, 'FCET Group 1 student project'),
      h('span', { class: 'muted' }, 'Faculty of Computing Engineering and Technology (FCET), Al-Hikmah University, Ilorin')));

  const skip = h('a', { class: 'skip-link', href: '#main' }, 'Skip to content');
  document.body.prepend(skip, header);
  main.after(footer);

  // Close the Records dropdown when clicking elsewhere.
  document.addEventListener('click', (e) => {
    for (const d of document.querySelectorAll('.nav-menu[open]')) if (!d.contains(e.target)) d.removeAttribute('open');
  });
}

/**
 * Standard page heading: title, an optional line under it and optional action buttons.
 * @param {string} title
 * @param {{sub?:string|Node, actions?:Node[]}} [o]
 * @returns {HTMLElement}
 */
export function pageHeader(title, o = {}) {
  return h('div', { class: 'page-head' },
    h('div', { class: 'page-head-text' }, h('h1', {}, title), o.sub ? h('p', { class: 'page-sub' }, o.sub) : null),
    o.actions?.length ? h('div', { class: 'page-actions' }, o.actions) : null);
}
