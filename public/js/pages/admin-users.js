/**
 * admin-users.js
 *
 * What it does: everyone who can sign in, with their role and account status.
 * Lecturer accounts that are still waiting for email confirmation can be activated by the
 * administrator (for example when the lecturer's email bounced); accounts can be disabled.
 * Passwords are never shown or stored in readable form (the server keeps salted hashes).
 *
 * Used by: admin/users.html (admin only)
 * Implements: FR-30 (role-based access), NFR-05, NFR-16 (verified accounts).
 */
import { api } from '../api.js';
import { renderLayout, pageHeader } from '../layout.js';
import { h, badge, toast, confirmBox, setContent } from '../ui.js';
import { createTable } from '../table.js';

const user = await api.requireUser('admin');
renderLayout({ area: 'staff', active: 'users', user });
const main = document.getElementById('main');
const ROLE = { admin: 'Administrator', officer: 'Timetable Officer', hod: 'Head of Department', committee: 'Committee member', lecturer: 'Lecturer' };

let users = await api.get('/api/users');
const pending = () => users.filter((u) => u.status === 'pending').length;
const sub = h('p', { class: 'page-sub' });
const host = h('div');
setContent(main, h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Users'), sub)), host);
const drawSub = () => { sub.textContent = `${users.length} accounts. ${pending()} waiting for email confirmation.`; };
drawSub();

/** Change a user's status, then reload. */
async function setStatus(u, status, message) {
  await api.put(`/api/users/${u.id}`, { status });
  toast(message);
  users = await api.get('/api/users'); table.setRows(users); drawSub();
}

const table = createTable(host, {
  columns: [
    { key: 'displayName', label: 'Name' },
    { key: 'username', label: 'Sign-in name', render: (r) => h('span', { class: 'mono text-sm' }, r.username) },
    { key: 'role', label: 'Role', render: (r) => ROLE[r.role] },
    { key: 'email', label: 'Email', render: (r) => h('span', { class: 'text-sm' }, r.email) },
    { key: 'status', label: 'Status', render: (r) => badge(r.status) },
  ],
  rows: users, searchKeys: ['displayName', 'username', 'email', 'role'], searchLabel: 'Search users',
  rowActions: (r) => [
    r.status === 'pending' ? h('button', { type: 'button', class: 'btn btn-secondary btn-sm', onclick: () => setStatus(r, 'active', `${r.displayName} activated`) }, 'Activate') : null,
    r.status === 'active' && r.id !== user.id ? h('button', { type: 'button', class: 'btn btn-ghost btn-sm btn-ghost-danger', onclick: async () => {
      if (await confirmBox(`Disable ${r.displayName}? They will not be able to sign in.`, { confirmLabel: 'Disable', danger: true })) setStatus(r, 'disabled', `${r.displayName} disabled`);
    } }, 'Disable') : null,
    r.status === 'disabled' ? h('button', { type: 'button', class: 'btn btn-ghost btn-sm', onclick: () => setStatus(r, 'active', `${r.displayName} enabled`) }, 'Enable') : null,
  ],
});
