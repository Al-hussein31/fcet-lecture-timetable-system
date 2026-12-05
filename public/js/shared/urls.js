/**
 * urls.js
 *
 * What it does: checks addresses that come from the page address bar before the site uses
 * them. After signing in, login.js sends the user back to the page in "?next=". Without a
 * check, a crafted link like "?next=//evil.example" would send them to another website
 * (an "open redirect"). Only paths on this site are allowed.
 *
 * Used by: login.js. Shared with the server (Plan 2).
 * Implements: NFR-05 (security).
 */

/**
 * Return `next` if it is a path on this site, otherwise null.
 * @param {string|null} next
 * @returns {string|null}
 */
export function safeNext(next) {
  if (!next || !next.startsWith('/')) return null;          // must be a path, not a full address
  if (next.startsWith('//') || next.startsWith('/\\')) return null; // "//host" and "/\host" mean another site
  return next;
}
