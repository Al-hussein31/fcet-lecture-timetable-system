/**
 * email.js
 *
 * What it does: puts an email in the notifications table (the "outbox"). Every email the
 * system writes, sent or not, is kept there, so the Outbox page can show exactly what was
 * said to whom and when.
 *
 * Used by: src/routes/auth.js (activation link), src/routes/versions.js (published, changed),
 *          src/cron.js (reminders)
 * Implements: FR-26, FR-27, FR-28, spec section 12.
 */
import { newId } from './ids.js';
import { lagosStamp } from '../../public/js/shared/time.js';

/**
 * Queue one email. The table's unique key (lecturer, session, date, kind) makes a repeat of
 * the same reminder a no-op, so the every-minute job can never send it twice.
 * @param {D1Database} db
 * @param {{lecturerId?:string|null, kind:string, entryId?:string|null, versionId?:string|null,
 *          forDate?:string|null, recipient:string, subject:string, body:string}} mail
 * @returns {Promise<{inserted: boolean, id: string}>}
 */
export async function queueEmail(db, mail) {
  const id = newId('n');
  const r = await db.prepare(
    `INSERT OR IGNORE INTO notifications
       (id, lecturer_id, kind, entry_id, version_id, for_date, subject, body, recipient, scheduled_for, status, attempts)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'queued', 0)`,
  ).bind(id, mail.lecturerId ?? null, mail.kind, mail.entryId ?? null, mail.versionId ?? null, mail.forDate ?? null,
    mail.subject, mail.body, mail.recipient, lagosStamp()).run();
  return { inserted: r.meta.changes > 0, id };
}

/**
 * Queue many emails at once (for example one per lecturer after publishing), using as few SQL
 * statements as possible: D1 allows 100 values per statement, so rows go in groups of 10.
 * @param {D1Database} db
 * @param {object[]} mails same fields as queueEmail()
 * @returns {Promise<number>} how many were queued
 */
export async function queueEmails(db, mails) {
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
  if (statements.length) await db.batch(statements);
  return mails.length;
}
