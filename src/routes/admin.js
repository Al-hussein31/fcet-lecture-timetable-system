/**
 * admin.js (routes)
 *
 * What it does: the administrator's tools: settings (the teaching week, blocked times,
 * reminder times, email), user accounts (enable, disable, change role) and the audit log.
 * Settings are checked one by one, so a typing mistake cannot break the timetable grid.
 *
 * Used by: admin/settings.html, admin/users.html, admin/audit.html
 * Implements: FR-30, NFR-08 (rules are settings, not code), NFR-11; spec section 10.
 */
import { fail } from '../lib/respond.js';
import { logStatement } from '../lib/audit.js';
import { teachingDaysOf } from '../../public/js/shared/time.js';

const isInt = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;

/**
 * Every setting an admin may change, with its check. A check returns an error message, or
 * nothing when the value is fine.
 */
const SETTING_RULES = {
  teachingDays: (v) => (Array.isArray(v) && v.every((d) => isInt(d, 1, 7)) ? null : 'Choose valid teaching days.'),
  saturdayEnabled: (v) => (typeof v === 'boolean' ? null : 'Saturday must be on or off.'),
  dayStart: (v) => (isInt(v, 0, 1439) ? null : 'The day must start at a valid time.'),
  dayEnd: (v) => (isInt(v, 1, 1440) ? null : 'The day must end at a valid time.'),
  step: (v) => ([15, 30, 60].includes(v) ? null : 'Grid steps must be 15, 30 or 60 minutes.'),
  breaks: (v) => (Array.isArray(v) ? null : 'Breaks must be a list.'),
  blocked: (v) => (Array.isArray(v) && v.length <= 20 && v.every((b) => b && isInt(b.day, 1, 7) && isInt(b.start, 0, 1439) && isInt(b.end, 1, 1440) && b.end > b.start && typeof b.label === 'string' && b.label.length <= 60)
    ? null : 'Each blocked period needs a day, a start before its end, and a short label.'),
  reminderOffsets: (v) => (Array.isArray(v) && v.length >= 1 && v.length <= 2 && v.every((m) => isInt(m, 1, 180)) ? null : 'Reminder times must be between 1 and 180 minutes.'),
  emailDomain: (v) => (typeof v === 'string' && /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(v) ? null : 'Enter an email domain such as alhikmah.edu.ng.'),
  emailMode: (v) => (['outbox', 'redirect', 'live'].includes(v) ? null : 'Email mode must be outbox, redirect or live.'),
  demoAccounts: (v) => (typeof v === 'boolean' ? null : 'The demo accounts panel must be on or off.'),
};

/** GET /api/settings: everything except the demo password list. */
export async function getSettings(ctx) {
  const { demoAccountList, ...settings } = (await ctx.state()).settings;
  return settings;
}

/** PUT /api/settings: save the settings that were sent, after checking every one. */
export async function putSettings(ctx) {
  const current = (await ctx.state()).settings;
  const changes = Object.entries(ctx.body);
  for (const [key, value] of changes) {
    const rule = SETTING_RULES[key];
    if (!rule) throw fail(400, `Unknown setting: ${key}.`);
    const problem = rule(value);
    if (problem) throw fail(400, problem);
  }
  const next = { ...current, ...ctx.body };
  if (!teachingDaysOf(next).length) throw fail(400, 'Choose at least one teaching day.');
  if (next.dayStart >= next.dayEnd) throw fail(400, 'The teaching day must end after it starts.');
  if (!changes.length) return { ok: true };
  await ctx.db.batch([
    ...changes.map(([key, value]) => ctx.db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind(key, JSON.stringify(value))),
    logStatement(ctx.db, ctx.user, 'settings.edit', 'Settings', changes.map(([k]) => k).join(', ')),
  ]);
  return { ok: true };
}

/** GET /api/users: accounts without passwords, hashes or tokens. */
export async function listUsers(ctx) {
  const rows = (await ctx.db.prepare(
    'SELECT id, username, display_name, email, role, lecturer_id, department_id, status, email_verified_at, created_at FROM users ORDER BY role, display_name',
  ).all()).results;
  return rows.map((u) => ({ id: u.id, username: u.username, displayName: u.display_name, email: u.email, role: u.role,
    lecturerId: u.lecturer_id, departmentId: u.department_id, status: u.status, emailVerifiedAt: u.email_verified_at, createdAt: u.created_at }));
}

/** PUT /api/users/:id: change status or role. Disabling signs the person out everywhere. */
export async function putUser(ctx) {
  const u = await ctx.db.prepare('SELECT * FROM users WHERE id = ?').bind(ctx.params.id).first();
  if (!u) throw fail(404, 'User not found.');
  const status = ctx.body.status ?? u.status;
  const role = ctx.body.role ?? u.role;
  if (!['pending', 'active', 'disabled'].includes(status)) throw fail(400, 'Choose a status from the list.');
  if (!['admin', 'officer', 'hod', 'committee', 'lecturer'].includes(role)) throw fail(400, 'Choose a role from the list.');
  // Stop the administrator locking themselves out.
  if (u.id === ctx.user.id && (status !== 'active' || role !== 'admin')) throw fail(400, 'You cannot disable your own account or remove your own admin role.');
  const statements = [
    ctx.db.prepare('UPDATE users SET status = ?, role = ? WHERE id = ?').bind(status, role, u.id),
    logStatement(ctx.db, ctx.user, 'user.edit', u.username, `Status ${status}, role ${role}`),
  ];
  if (status !== 'active' || role !== u.role) statements.push(ctx.db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(u.id));
  await ctx.db.batch(statements);
  return { ok: true };
}

/** GET /api/audit: the latest 500 actions, newest first, with the person's name. */
export async function audit(ctx) {
  const rows = (await ctx.db.prepare(`SELECT a.*, COALESCE(u.display_name, 'System') AS user_name FROM audit_log a
                                        LEFT JOIN users u ON u.id = a.user_id ORDER BY a.at DESC, a.rowid DESC LIMIT 500`).all()).results;
  return rows.map((a) => ({ id: a.id, userId: a.user_id, action: a.action, target: a.target, details: a.details, at: a.at, userName: a.user_name }));
}
