/**
 * sessions.js
 *
 * What it does: remembers who is signed in. Signing in creates a random 32-byte token; the
 * browser keeps it in a cookie, the database keeps only its SHA-256 hash. On every request the
 * cookie is hashed and looked up. Sessions last 8 hours.
 *
 * Cookie flags and why:
 *   HttpOnly      page scripts cannot read it, so injected script cannot steal it
 *   Secure        only sent over HTTPS
 *   SameSite=Lax  not sent on form posts from other sites (with the JSON-only rule in
 *                 src/index.js this blocks cross-site request forgery)
 *
 * Used by: src/index.js (every request), src/routes/auth.js
 * Implements: NFR-05, NFR-16 (secure sign-in), spec section 7.
 */
import { randomToken, sha256 } from './passwords.js';

export const COOKIE = 'lts_session';
const HOURS = 8;
const FLAGS = 'HttpOnly; Secure; SameSite=Lax; Path=/';

/**
 * The value of one cookie from the request, or null.
 * @param {Request} request
 * @param {string} name
 * @returns {string|null}
 */
function readCookie(request, name) {
  const header = request.headers.get('Cookie') || '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return null;
}

/**
 * Start a session for a user who has just proved their password.
 * @param {D1Database} db
 * @param {string} userId
 * @returns {Promise<string>} the Set-Cookie header value
 */
export async function createSession(db, userId) {
  const token = randomToken();
  const expires = new Date(Date.now() + HOURS * 3600 * 1000).toISOString();
  await db.batch([
    // Tidy up this user's expired sessions while we are here.
    db.prepare('DELETE FROM sessions WHERE user_id = ? AND expires_at < ?').bind(userId, new Date().toISOString()),
    db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').bind(await sha256(token), userId, expires),
  ]);
  return `${COOKIE}=${token}; ${FLAGS}; Max-Age=${HOURS * 3600}`;
}

/** The Set-Cookie value that removes the cookie from the browser. */
export const clearCookie = () => `${COOKIE}=; ${FLAGS}; Max-Age=0`;

/**
 * Who is signed in for this request, or null. Expired sessions and accounts that are no
 * longer active count as signed out.
 * @param {D1Database} db
 * @param {Request} request
 * @returns {Promise<{id, name, role, lecturerId, departmentId}|null>}
 */
export async function readUser(db, request) {
  const token = readCookie(request, COOKIE);
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return null;
  const hash = await sha256(token);
  const row = await db.prepare(
    `SELECT s.expires_at, u.id, u.display_name, u.role, u.lecturer_id, u.department_id, u.status
       FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`,
  ).bind(hash).first();
  if (!row) return null;
  if (row.expires_at < new Date().toISOString()) {
    await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(hash).run();
    return null;
  }
  if (row.status !== 'active') return null;
  return { id: row.id, name: row.display_name, role: row.role, lecturerId: row.lecturer_id, departmentId: row.department_id };
}

/**
 * End the session in this request's cookie (sign out).
 * @param {D1Database} db
 * @param {Request} request
 * @returns {Promise<void>}
 */
export async function endSession(db, request) {
  const token = readCookie(request, COOKIE);
  if (token) await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run();
}
