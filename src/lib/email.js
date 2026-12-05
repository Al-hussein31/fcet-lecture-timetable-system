/**
 * email.js
 *
 * What it does: puts an email in the notifications table (the "outbox"). Every email the
 * system writes, sent or not, is kept there, so the Outbox page can show exactly what was
 * said to whom and when.
 *
 * deliverPending() then sends what is waiting, according to the email mode (spec section 12):
 *   outbox    nothing leaves the system; the email is marked "outbox" and shown on the page.
 *             Also used whenever the RESEND_API_KEY secret is missing.
 *   redirect  every email really goes out, but to ONE demo inbox (DEMO_INBOX secret), with the
 *             intended recipient in the subject. Keeps real staff safe during the demo.
 *   live      sent to the real recipient. Only for a real deployment with real data.
 * Sending uses Resend's HTTP API. A failed send is retried by the next run, up to 3 attempts.
 *
 * Used by: src/routes/auth.js (activation link), src/routes/versions.js (published, changed),
 *          src/cron.js (reminders), src/routes/notifications.js (the mode shown on the Outbox page)
 * Implements: FR-26, FR-27, FR-28, spec section 12.
 */
import { newId } from './ids.js';
import { lagosStamp } from '../../public/js/shared/time.js';

/**
 * Prepare outbox writes for the transaction that creates the emails. The reminder unique key
 * makes repeated reminders a no-op. D1 allows 100 values per statement, so each holds 10 rows.
 * @param {D1Database} db
 * @param {{lecturerId?:string, kind:string, entryId?:string, versionId?:string,
 *          forDate?:string, recipient:string, subject:string, body:string}[]} mails
 * @returns {D1PreparedStatement[]}
 */
export function emailStatements(db, mails) {
  const now = lagosStamp();
  const statements = [];
  for (let i = 0; i < mails.length; i += 10) {
    const chunk = mails.slice(i, i + 10);
    statements.push(db.prepare(
      `INSERT OR IGNORE INTO notifications
         (id, lecturer_id, kind, entry_id, version_id, for_date, subject, body, recipient, scheduled_for, status, attempts)
       VALUES ${chunk.map(() => "(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'queued', 0)").join(', ')}`,
    ).bind(...chunk.flatMap((m) => [newId('n'), m.lecturerId ?? null, m.kind, m.entryId ?? null, m.versionId ?? null,
      m.forDate ?? null, m.subject, m.body, m.recipient, now])));
  }
  return statements;
}

/** At most this many emails per run: each send is one outgoing request, and Workers limit those. */
const SEND_LIMIT = 20;

/**
 * The mode really in force: outbox whenever the key is missing, whatever the setting says,
 * and outbox in redirect mode when there is no demo inbox to redirect to.
 * @param {object} env
 * @param {object} settings
 * @returns {'outbox'|'redirect'|'live'}
 */
export function effectiveMode(env, settings) {
  if (!env.RESEND_API_KEY) return 'outbox';
  if (settings.emailMode === 'redirect' && !env.DEMO_INBOX) return 'outbox';
  return settings.emailMode === 'live' || settings.emailMode === 'redirect' ? settings.emailMode : 'outbox';
}

/**
 * Send (or file in the outbox) the emails that are waiting, and retry failed ones.
 * @param {D1Database} db
 * @param {object} env needs RESEND_API_KEY, DEMO_INBOX, EMAIL_FROM to really send
 * @param {object} settings from loadState()
 * @returns {Promise<{sent: number, failed: number, outbox: number}>}
 */
export async function deliverPending(db, env, settings) {
  const mode = effectiveMode(env, settings);
  const now = lagosStamp();
  if (mode === 'outbox') {
    // Nothing leaves the system: file everything waiting in the outbox, in one statement.
    const r = await db.prepare("UPDATE notifications SET status = 'outbox', sent_at = ? WHERE status = 'queued'").bind(now).run();
    return { sent: 0, failed: 0, outbox: r.meta.changes };
  }
  const rows = (await db.prepare(
    "SELECT * FROM notifications WHERE status IN ('queued', 'failed') AND attempts < 3 ORDER BY rowid LIMIT ?",
  ).bind(SEND_LIMIT).all()).results;
  let sent = 0;
  let failed = 0;
  const updates = [];
  for (const n of rows) {
    const to = mode === 'redirect' ? env.DEMO_INBOX : n.recipient;
    const subject = mode === 'redirect' ? `[for: ${n.recipient}] ${n.subject}` : n.subject;
    let error = null;
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': `notification/${n.id}`,
        },
        body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], subject, text: n.body }),
      });
      if (!res.ok) error = `Resend answered ${res.status} ${res.statusText || ''}`.trim();
    } catch (err) {
      error = `Could not reach Resend: ${String(err?.message || err).slice(0, 200)}`;
    }
    if (error) failed++; else sent++;
    updates.push(error
      ? db.prepare("UPDATE notifications SET status = 'failed', attempts = attempts + 1, error = ? WHERE id = ? AND status IN ('queued', 'failed') AND attempts = ?").bind(error, n.id, n.attempts)
      : db.prepare("UPDATE notifications SET status = 'sent', attempts = MAX(attempts, ?), error = NULL, sent_at = ? WHERE id = ? AND status IN ('queued', 'failed')").bind(n.attempts + 1, now, n.id));
  }
  if (updates.length) await db.batch(updates);
  return { sent, failed, outbox: 0 };
}
