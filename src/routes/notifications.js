/**
 * notifications.js (routes)
 *
 * What it does: the Outbox page's data: every email the system has written, newest first,
 * and the email mode really in force. keyMissing tells the page to explain that no email
 * service key is set, so emails are only recorded, not sent.
 *
 * Used by: admin/outbox.html
 * Implements: FR-26 to FR-28 (visible record of every notification), NFR-15.
 */
import { effectiveMode } from '../lib/email.js';
import { notificationShape } from './me.js';

/** GET /api/notifications */
export async function list(ctx) {
  const state = await ctx.state();
  const rows = (await ctx.db.prepare('SELECT * FROM notifications ORDER BY scheduled_for DESC, rowid DESC LIMIT 300').all()).results;
  return { mode: effectiveMode(ctx.env, state.settings), keyMissing: !ctx.env.RESEND_API_KEY, items: rows.map(notificationShape) };
}
