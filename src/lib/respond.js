/**
 * respond.js
 *
 * What it does: the small helpers every route uses to answer. Success is plain JSON; an error
 * is { "error": "Plain English message" } with the right HTTP status (docs/api-contract.md).
 *
 * Used by: src/index.js and every file in src/routes/
 * Implements: NFR-14 (clear error messages), the error rules of the API contract.
 */

/** An error that should reach the person as a message, with an HTTP status. */
export class HttpError extends Error {
  /**
   * @param {number} status 400 bad input, 401 not signed in, 403 wrong role, 404 not found,
   *                        409 not allowed now, 410 link expired, 429 too many requests
   * @param {string} message shown to the person, so plain English
   */
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/**
 * Make an HttpError to throw: `throw fail(404, 'Room not found.')`.
 * @param {number} status
 * @param {string} message
 * @returns {HttpError}
 */
export const fail = (status, message) => new HttpError(status, message);

/**
 * A JSON response. API answers are never cached, because they hold live or personal data.
 * @param {any} data
 * @param {number} [status=200]
 * @param {object} [headers] for example { 'Set-Cookie': ... }
 * @returns {Response}
 */
export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...headers,
    },
  });
}
