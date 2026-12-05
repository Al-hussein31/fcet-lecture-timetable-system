/**
 * audit.js
 *
 * What it does: records who did what and when in the audit_log table (shown on the Audit page
 * and the dashboard). logStatement() returns the SQL statement so a route can put it in the
 * same batch as the change itself: either both are saved or neither is.
 *
 * Used by: src/routes/*.js
 * Implements: NFR-11 (every important action is traceable to a person).
 */
import { newId } from './ids.js';
import { lagosStamp } from '../../public/js/shared/time.js';

/**
 * The INSERT for one audit row.
 * @param {D1Database} db
 * @param {{id:string}|null} user who did it (null for the system or a public visitor)
 * @param {string} action for example 'version.publish'
 * @param {string} target what it was done to, in words: 'Version 3'
 * @param {string} details one short sentence
 * @returns {D1PreparedStatement}
 */
export function logStatement(db, user, action, target, details) {
  return db.prepare('INSERT INTO audit_log (id, user_id, action, target, details, at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(newId('au'), user?.id ?? null, action, String(target ?? ''), String(details ?? ''), lagosStamp());
}

/**
 * Record one action now.
 * @param {D1Database} db
 * @param {{id:string}|null} user
 * @param {string} action
 * @param {string} target
 * @param {string} details
 * @returns {Promise<void>}
 */
export async function log(db, user, action, target, details) {
  await logStatement(db, user, action, target, details).run();
}
