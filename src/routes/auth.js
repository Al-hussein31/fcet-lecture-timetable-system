/**
 * auth.js (routes)
 *
 * What it does: signing in and out, "who am I", the demo accounts panel, and lecturer
 * self-registration with an emailed activation link.
 *
 * Registration rules (spec section 7):
 *   1. the staff ID must be on the faculty's lecturer list (the approved staff ID list)
 *   2. the email must be the one on the staff record and use the official domain
 *   3. the account starts as "pending" and a single-use link valid for 24 hours is emailed
 *   4. opening the link activates the account; pending accounts cannot sign in
 *
 * Used by: login.html, register.html, verify.html, and every page (me)
 * Implements: FR-24, FR-25, FR-30, NFR-05, NFR-16.
 */
import { fail, json } from '../lib/respond.js';
import { newId } from '../lib/ids.js';
import { hashPassword, verifyPassword, randomToken, sha256 } from '../lib/passwords.js';
import { createSession, clearCookie, endSession } from '../lib/sessions.js';
import { logStatement, saveGuarded } from '../lib/audit.js';
import { emailStatements, deliverPending } from '../lib/email.js';
import { lagosStamp } from '../../public/js/shared/time.js';

/** Used when the username does not exist, so a wrong username takes as long as a wrong password. */
const DUMMY = { hash: '0'.repeat(64), salt: '0'.repeat(32) };

/** POST /api/auth/login */
export async function login(ctx) {
  const username = String(ctx.body.username ?? '').trim();
  const password = String(ctx.body.password ?? '');
  const u = await ctx.db.prepare('SELECT * FROM users WHERE username = ?').bind(username).first();
  const ok = await verifyPassword(password, u?.password_hash ?? DUMMY.hash, u?.salt ?? DUMMY.salt);
  // One message for both mistakes, so nobody can find out which staff IDs exist.
  if (!u || !ok) throw fail(401, 'Staff ID or password is not correct.');
  if (u.status === 'pending') throw fail(403, 'Your account is waiting for email confirmation. Check your university email for the activation link.');
  if (u.status === 'disabled') throw fail(403, 'This account has been disabled. Contact the faculty administrator.');
  const cookie = await createSession(ctx.db, u.id);
  const user = { id: u.id, name: u.display_name, role: u.role, lecturerId: u.lecturer_id, departmentId: u.department_id };
  return json({ user }, 200, { 'Set-Cookie': cookie });
}

/** POST /api/auth/logout */
export async function logout(ctx) {
  await endSession(ctx.db, ctx.request);
  return json({ ok: true }, 200, { 'Set-Cookie': clearCookie() });
}

/** GET /api/auth/me: the signed-in user, or null. */
export async function me(ctx) {
  return { user: ctx.user };
}

/** GET /api/auth/demo-accounts: one account per role for graders, unless switched off. */
export async function demoAccounts(ctx) {
  const s = (await ctx.state()).settings;
  return s.demoAccounts ? (s.demoAccountList || []) : [];
}

/**
 * Confirm that the submitted address is the one approved for this lecturer.
 * @param {string} submitted
 * @param {string} listed
 * @param {string} domain
 * @returns {string} the normalized roster address
 */
export function registrationEmail(submitted, listed, domain) {
  const email = submitted.trim().toLowerCase();
  const approved = listed.trim().toLowerCase();
  if (!email.endsWith(`@${domain.toLowerCase()}`) || !/^[^@\s]+@[^@\s]+$/.test(email)) {
    throw fail(400, `Use your official university email (ending @${domain}).`);
  }
  if (email !== approved) throw fail(400, 'Use the email on the faculty list for your staff ID.');
  return approved;
}

/** POST /api/auth/register: a lecturer creates their account (pending until the email link). */
export async function register(ctx) {
  const db = ctx.db;
  const staffId = String(ctx.body.staffId ?? '').trim().toUpperCase();
  const password = String(ctx.body.password ?? '');
  const state = await ctx.state();
  const domain = state.settings.emailDomain;

  const lecturer = state.lecturers.find((l) => l.staffId.toUpperCase() === staffId && l.active);
  if (!lecturer) throw fail(400, 'This staff ID is not on the faculty list. Ask the timetable officer to add you first.');
  const existing = await db.prepare('SELECT id, status, verify_token_hash FROM users WHERE lecturer_id = ?').bind(lecturer.id).first();
  if (existing && existing.status !== 'pending') throw fail(409, 'An account already exists for this staff ID. Sign in instead.');
  const email = registrationEmail(String(ctx.body.email ?? ''), lecturer.email, domain);
  if (password.length < 8) throw fail(400, 'Choose a password of at least 8 characters.');

  const { hash, salt } = await hashPassword(password);
  const token = randomToken();
  const tokenHash = await sha256(token);
  const expires = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
  // Still pending (for example the first link expired): update that account and send a new link.
  const id = existing?.id ?? newId('u');
  const save = existing
    ? db.prepare('UPDATE users SET email = ?, password_hash = ?, salt = ?, verify_token_hash = ?, verify_expires_at = ? WHERE id = ?')
      .bind(email, hash, salt, tokenHash, expires, id)
    : db.prepare(`INSERT INTO users (id, username, display_name, email, password_hash, salt, role, lecturer_id, department_id, status, verify_token_hash, verify_expires_at, created_at)
                  VALUES (?, ?, ?, ?, ?, ?, 'lecturer', ?, ?, 'pending', ?, ?, ?)`)
      .bind(id, lecturer.staffId, lecturer.name, email, hash, salt, lecturer.id, lecturer.departmentId, tokenHash, expires, lagosStamp());
  const link = `${new URL(ctx.request.url).origin}/verify.html?token=${token}`;
  const mail = {
    lecturerId: lecturer.id, kind: 'verify', recipient: email, subject: 'Activate your timetable account',
    body: `Dear ${lecturer.name},\n\nPlease confirm this is your university email to activate your FCET timetable account:\n${link}\n\nThe link works once and expires in 24 hours. If you did not register, ignore this email.`,
  };
  const stillEligible = 'EXISTS (SELECT 1 FROM lecturers WHERE id = ? AND active = 1 AND LOWER(TRIM(email)) = ?)';
  const guard = existing ? {
    condition: `${stillEligible} AND EXISTS (SELECT 1 FROM users WHERE id = ? AND status = 'pending' AND verify_token_hash IS ?)`,
    values: [lecturer.id, email, id, existing.verify_token_hash],
  } : {
    condition: `${stillEligible} AND NOT EXISTS (SELECT 1 FROM users WHERE lecturer_id = ? OR username = ?)`,
    values: [lecturer.id, email, lecturer.id, lecturer.staffId],
  };
  await saveGuarded(db, [
    logStatement(db, { id }, 'user.register', lecturer.staffId, 'Registered, waiting for email confirmation', guard),
    save,
    ...emailStatements(db, [mail]),
  ], fail(409, 'The staff record or account changed. Check your details and try again.'));
  // Send it now, after the answer goes back, instead of waiting for the next minute's job.
  ctx.waitUntil(deliverPending(db, ctx.env, state.settings));
  return { ok: true };
}

/** POST /api/auth/verify: the activation link from the email. */
export async function verify(ctx) {
  const token = String(ctx.body.token ?? '');
  if (!/^[0-9a-f]{64}$/.test(token)) throw fail(400, 'This link is not valid. It may have been used already.');
  const tokenHash = await sha256(token);
  const invalid = fail(400, 'This link is not valid. It may have been used already.');
  const u = await ctx.db.prepare("SELECT * FROM users WHERE verify_token_hash = ? AND status = 'pending'").bind(tokenHash).first();
  if (!u) throw invalid;
  const now = new Date().toISOString();
  if (u.verify_expires_at <= now) throw fail(410, 'This link has expired. Register again to get a new link.');
  await saveGuarded(ctx.db, [
    logStatement(ctx.db, { id: u.id }, 'user.verify', u.username, 'Email confirmed, account activated', {
      condition: `EXISTS (SELECT 1 FROM users u JOIN lecturers l ON l.id = u.lecturer_id
        WHERE u.id = ? AND u.status = 'pending' AND u.verify_token_hash = ? AND u.verify_expires_at > ?
          AND l.active = 1 AND LOWER(TRIM(l.email)) = LOWER(TRIM(u.email)))`,
      values: [u.id, tokenHash, now],
    }),
    ctx.db.prepare("UPDATE users SET status = 'active', email_verified_at = ?, verify_token_hash = NULL, verify_expires_at = NULL WHERE id = ?").bind(lagosStamp(), u.id),
  ], invalid);
  return { ok: true, name: u.display_name };
}
