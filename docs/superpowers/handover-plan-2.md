# Handover: Plan 2 (build) to next agent

Branch `feature/server-build` (based on `feature/design-phase`, PR #1 open into main). Plan: `docs/superpowers/plans/2026-12-05-plan-2-build.md`. Spec: `docs/superpowers/specs/2026-12-05-lecture-timetable-system-design.md`. House rules: `~/.agents/AGENTS.md` (no em dashes anywhere, commit every step, never push main, no deploy).

## State
- Tasks 1 to 8 are committed. Task 9 review and fixes are recorded below. `npm test` passes all 181 tests. The earlier build ledger is at `.superpowers/sdd/2026-12-05-plan-2-build/progress.md` (git-ignored, local only).
- Worker `src/`, D1 `db/schema.sql` + generated `db/seed.sql`, cron `src/cron.js`, email `src/lib/email.js`, pages switched to server (`public/js/api.js`, mock behind `?mock`).
- Browser-checked locally (`npm run db:reset && npm start`, http://localhost:8787): login, dashboard, editor, clash refusal, committee approve, drag to move, outbox note, public page.

## Next (do in order)
1. Review range `775d04c..HEAD`. Focus: auth/session security (`src/lib/sessions.js`, `src/routes/auth.js`, `src/lib/passwords.js`); SQL safety (`src/routes/records.js` builds column lists from FIELDS whitelist); roles in `src/index.js` vs `docs/api-contract.md`; page response shapes vs mock (`public/js/mock/mock-server.js` vs `src/routes/*`); D1 limit 100 bound values per statement; D1 free plan 50 queries per invocation (loadState batch = 12); cron/email; partial writes.
2. Review Focus from plan, check each: no published version (meta version null, sessions []); expired/forged cookie (me null, 401, api.js no login loop); apostrophes in names; Lagos day boundary; issue with missing entryId.
3. Fix Critical + Important only. Each fix: failing test first, then fix, then full `npm test` green. Commit each fix, message ends with your attribution line. Minor: list in this file under "Deferred", do not fix.
4. Update `docs/design/qa-checklist.md` (add Plan 2 server checks) and this file's "Review result". Commit.
5. `git push origin feature/server-build`. Do NOT push main. Do NOT deploy (Plan 4 needs Hussein OK).

## Known follow-ups (not this pass)
- Plan 4 deploy: real D1 id in `wrangler.toml`, secrets RESEND_API_KEY + DEMO_INBOX via `wrangler secret put`, demo-data reset (demo admin password is public), compatibility_date can move up after wrangler upgrade.
- Plan 3 documents need Hussein input first (team names, doc format).

## Review result

Reviewed `775d04c..c711949` against Plan 2, the design spec, the API contract and the mock. Findings were tested before the fixes, and the full suite passed after every fix.

| Severity | Finding and fix | Commit |
|---|---|---|
| Critical | Lecturer registration now verifies the mailbox on the staff roster. Resends and activation require the account and verification token to still match when the transaction commits. | `e66ee69` |
| Important | Activation and publication queue their emails in the same transaction as the state change and audit entry. Queue failures roll back the change. | `324081f` |
| Important | Email retries and overlapping runs use one provider idempotency key per notification. A stale failed delivery cannot overwrite a sent status. | `1f8772f` |
| Important | Publishing supersedes only a publication in the target term. Concurrent draft saves, submissions, decisions and publishing check the state again inside the write batch. | `0ae160c`, `f04abdd` |
| Important | Public and lecturer timetables, the staff dashboard, and the mock handle an unpublished term. The staff editor and Versions page also render when there are no versions at all. | `a501160`, `7c34db7`, `f2df585` |
| Important | An expired session on an open staff page triggers one sign-in redirect. An incorrect password stays on the sign-in page. | `564e204` |
| Important | An enabled Saturday appears in the timetable grid and editor metadata. General lectures fixed by another faculty stay locked in the grid and the write routes. | `d04cc0d`, `8e2376b` |
| Important | Reports still save when a session link is stale, with no course attached. Lecturer reports only resolve their own sessions. | `960f8c6` |
| Important | A revised student group assignment is included in the version comparison and alerts the affected lecturer. | `f95629c` |

All five Review Focus checks passed. Public metadata returns `version: null` and both public feeds return `sessions: []` before first publication. Invalid cookies give `user: null` and staff routes return 401. Room names with apostrophes and quotes round-trip. Sunday 23:30 UTC selects Monday lectures in Lagos. An issue with an unknown or replaced session returns 200 with no course attached.

The Worker roles match the API contract. SQL record columns come from `FIELDS` and user values are bound. The largest reviewed statements use 100 values for email inserts, 80 for entry groups and 40 for course programme links. `loadState` batches 12 statements and counts as one query toward the 50-query Free limit. Reviewed Worker paths stay within the invocation budget. [Cloudflare D1 limits](https://developers.cloudflare.com/d1/platform/limits/)

An isolated local D1 smoke test passed sign-in, revision, a refused clash, a free entry save, submit, approve, publish, public metadata, outbox and the scheduled endpoint. Email transport checks use a test double. Provider-side idempotency covers retries within Resend's 24-hour window. [Resend idempotency](https://resend.com/docs/dashboard/emails/idempotency-keys)

## Deferred

- Generated `db/seed.sql` has one surplus blank line at the end.
- Cron's returned queue count comes from two table counts, so overlapping jobs can skew that diagnostic number. Reminder deduplication is enforced by the database.
- The mock simplifies registration, verification and staff access checks for the design preview. Allocation removal also differs from the generic soft-delete wording in the API contract.
- Additional settings validation can reject inherited property names consistently and match the JSON media type exactly in the router.
- Term and initial draft creation through an admin page are outside the Plan 2 API route list. Keep them as follow-up work before operating new terms through the UI.
