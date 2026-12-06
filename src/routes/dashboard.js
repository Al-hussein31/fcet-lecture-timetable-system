/**
 * dashboard.js (routes)
 *
 * What it does: the numbers on the staff dashboard: the newest version and its clash count,
 * how much of the required teaching is scheduled, how busy each room is, recent activity and
 * open problem reports.
 *
 * Used by: admin/dashboard.html (officer, admin, HOD)
 * Implements: FR-11, FR-18 (coverage), NFR-11 (recent activity from the audit log).
 */
import { checkSessions } from '../../public/js/shared/clash.js';
import { checkContext, publishedVersion } from '../lib/store.js';
import { versionSessions } from './versions.js';
import { teachingDaysOf } from '../../public/js/shared/time.js';

/** GET /api/dashboard */
export async function dashboard(ctx) {
  const state = await ctx.state();
  const termVersions = state.versions.filter((v) => v.termId === state.term?.id);
  const current = termVersions[0] ?? null;               // newest first
  const pub = publishedVersion(state);
  const sessions = current ? await versionSessions(ctx, state, current.id) : [];
  const check = checkSessions(sessions, checkContext(state));

  // Coverage: required teaching minutes this semester against what is missing.
  const offered = state.courses.filter((c) => c.semester === state.term?.semester && c.active);
  const required = offered.reduce((n, c) => n + (c.theoryHours + c.practicalHours) * 60, 0);
  const missing = check.coverage.reduce((n, c) => n + (c.requiredMinutes - c.scheduledMinutes), 0);

  // Room usage: booked minutes against the teaching week.
  const s = state.settings;
  const teachingMinutes = teachingDaysOf(s).length * (s.dayEnd - s.dayStart);
  const used = {};
  for (const x of sessions) used[x.room.id] = (used[x.room.id] || 0) + (x.end - x.start);

  const [recent, open] = (await ctx.db.batch([
    ctx.db.prepare(`SELECT a.*, COALESCE(u.display_name, 'System') AS user_name FROM audit_log a
                      LEFT JOIN users u ON u.id = a.user_id ORDER BY a.at DESC, a.rowid DESC LIMIT 6`),
    ctx.db.prepare("SELECT COUNT(*) AS n FROM issues WHERE status = 'open'"),
  ])).map((r) => r.results);

  return {
    term: state.term ? { id: state.term.id, name: state.term.name } : null,
    current,
    published: pub ? { id: pub.id, no: pub.no, publishedAt: pub.publishedAt } : null,
    counts: { hard: check.hard.length, warnings: check.warnings.length, unscheduled: check.coverage.length },
    coveragePercent: required ? Math.round(((required - missing) / required) * 100) : 100,
    roomUsage: state.rooms.filter((r) => r.active && !r.isExternal)
      .map((r) => ({ room: { id: r.id, name: r.name, type: r.type }, percent: Math.round(((used[r.id] || 0) / teachingMinutes) * 100) })),
    coverage: check.coverage.slice(0, 5),
    recent: recent.map((a) => ({ id: a.id, userId: a.user_id, action: a.action, target: a.target, details: a.details, at: a.at, userName: a.user_name })),
    openIssues: open[0].n,
  };
}
