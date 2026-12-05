/**
 * cron.js
 *
 * What it does: the reminder job. Cloudflare runs it every minute (wrangler.toml, [triggers]).
 * Using Lagos time it finds the lectures in the published timetable that start exactly 30 or
 * 10 minutes from now (the offsets are a setting), queues one reminder email per lecturer,
 * then delivers everything that is waiting (src/lib/email.js).
 *
 * Why "exactly N minutes from now": the job runs once a minute, so each lecture matches once
 * per offset. If a run is ever repeated, the notifications table's unique key (lecturer,
 * session, date, kind) stops a second copy, so nobody gets the same reminder twice.
 *
 * Reminders only go out between the current term's start and end dates.
 *
 * Used by: src/index.js (scheduled)
 * Implements: FR-26 (reminders before each lecture), NFR-15; spec section 12.
 */
import { loadState, loadEntries, sessionsOf, publishedVersion } from './lib/store.js';
import { emailStatements, deliverPending } from './lib/email.js';
import { lagosNow, DAY_NAMES, formatRange, toHHMM } from '../public/js/shared/time.js';

/**
 * Queue the reminders due at this minute.
 * @param {object} env bindings (env.DB)
 * @param {Date} now the moment the job runs
 * @returns {Promise<{queued: number}>}
 */
export async function runReminders(env, now) {
  const state = await loadState(env.DB);
  const today = lagosNow(now);
  const term = state.term;
  if (!term || today.isoDate < term.startDate || today.isoDate > term.endDate) return { queued: 0 };
  const v = publishedVersion(state);
  if (!v) return { queued: 0 };

  const sessions = sessionsOf(state, await loadEntries(env.DB, v.id), v.id).filter((s) => s.day === today.day && s.lecturer.id);
  const lecturerById = new Map(state.lecturers.map((l) => [l.id, l]));
  const mails = [];
  for (const offset of state.settings.reminderOffsets || [30, 10]) {
    for (const s of sessions.filter((x) => x.start === today.minutes + offset)) {
      const l = lecturerById.get(s.lecturer.id);
      if (!l || !l.active) continue;
      mails.push({
        lecturerId: l.id, kind: `reminder_${offset}`, entryId: s.id, versionId: v.id, forDate: today.isoDate, recipient: l.email,
        subject: `Reminder: ${s.course.code} starts at ${toHHMM(s.start)} in ${s.room.name}`,
        body: [
          `Dear ${l.name},`, '',
          `This is a reminder that your ${s.kind === 'practical' ? 'practical' : 'lecture'} starts in ${offset} minutes.`, '',
          `Course: ${s.course.code} ${s.course.title}`,
          `When: ${DAY_NAMES[s.day]}, ${formatRange(s.start, s.end)}`,
          `Venue: ${s.room.name}`,
          `Groups: ${s.groups.map((g) => g.label).join(', ')}`, '',
          'FCET Lecture Timetable System',
        ].join('\n'),
      });
    }
  }
  // INSERT OR IGNORE: a reminder already queued for this lecturer, session, date and kind is skipped.
  const before = await env.DB.prepare('SELECT COUNT(*) AS n FROM notifications').first('n');
  if (mails.length) await env.DB.batch(emailStatements(env.DB, mails));
  const after = await env.DB.prepare('SELECT COUNT(*) AS n FROM notifications').first('n');
  return { queued: after - before };
}

/**
 * One run of the job: queue what is due, then deliver what is waiting.
 * @param {object} env
 * @param {Date} now
 * @returns {Promise<void>}
 */
export async function runJob(env, now) {
  try {
    await runReminders(env, now);
  } finally {
    // Deliver even if queueing failed, so earlier emails (and retries) are not held up.
    await deliverPending(env.DB, env, (await loadState(env.DB)).settings);
  }
}
