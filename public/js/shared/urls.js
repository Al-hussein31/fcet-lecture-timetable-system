/**
 * urls.js
 *
 * What it does: checks addresses that come from the page address bar before the site uses
 * them. After signing in, login.js sends the user back to the page in "?next=". Without a
 * check, a crafted link like "?next=//evil.example" would send them to another website
 * (an "open redirect"). Tricks such as "/%09/evil.example" (a hidden tab character, which
 * browsers silently remove) are caught too, because the address is resolved exactly the way
 * the browser would resolve it, and only kept if it stays on this site.
 *
 * Used by: login.js. Shared with the server (Plan 2).
 * Implements: NFR-05 (security).
 */

/**
 * Return `next` as a path on this site, or null if it would lead anywhere else.
 * @param {string|null} next the value of "?next="
 * @param {string} [origin] this site, for example "https://timetable.example" (defaults to the page's own)
 * @returns {string|null} pathname + search + hash, or null
 */
export function safeNext(next, origin = globalThis.location?.origin ?? 'http://localhost') {
  if (!next || !next.startsWith('/')) return null;          // must be a path, not a full address
  let url;
  try { url = new URL(next, origin); } catch { return null; }
  if (url.origin !== origin) return null;                   // resolves to another site: refuse
  return url.pathname + url.search + url.hash;
}
