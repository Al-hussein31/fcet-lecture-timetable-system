/**
 * passwords.js
 *
 * What it does: turns a password into a salted PBKDF2-SHA256 hash, and checks a password
 * against a stored hash. Uses Web Crypto, which is built into Cloudflare Workers and Node, so
 * no library is needed and the same file is used by the Worker and by scripts/make-seed.js.
 *
 * Why PBKDF2 with 100,000 rounds: it is deliberately slow, so someone who steals the database
 * cannot try millions of guesses per second. The random salt means two people with the same
 * password still get different hashes. (100,000 is also the most Workers allow.)
 *
 * Used by: src/routes/auth.js, scripts/make-seed.js, tests/db.test.js
 * Implements: NFR-05 (passwords stored only as salted hashes), spec section 7.
 */

const ITERATIONS = 100000;

/** Bytes to a hex string ("0f3a..."). */
export const toHex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');

/** Hex string back to bytes. */
const fromHex = (hex) => new Uint8Array(hex.match(/../g).map((h) => parseInt(h, 16)));

/**
 * Hash a password.
 * @param {string} password
 * @param {string} [saltHex] reuse a salt (only when checking); omit to get a fresh random one
 * @returns {Promise<{hash: string, salt: string}>} both as hex
 */
export async function hashPassword(password, saltHex) {
  const salt = saltHex ? fromHex(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS }, key, 256);
  return { hash: toHex(bits), salt: toHex(salt) };
}

/**
 * Check a password against a stored hash.
 * @param {string} password what the person typed
 * @param {string} hash stored hash (hex)
 * @param {string} salt stored salt (hex)
 * @returns {Promise<boolean>}
 */
export async function verifyPassword(password, hash, salt) {
  const { hash: attempt } = await hashPassword(String(password), salt);
  // Compare every character even after a difference, so the time taken does not hint at
  // how much of the hash matched.
  let diff = attempt.length ^ hash.length;
  for (let i = 0; i < attempt.length; i++) diff |= attempt.charCodeAt(i) ^ (hash.charCodeAt(i) || 0);
  return diff === 0;
}

/**
 * SHA-256 of a text, as hex. Used for session tokens, activation tokens and IP addresses,
 * which are stored only as hashes.
 * @param {string} text
 * @returns {Promise<string>}
 */
export async function sha256(text) {
  return toHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
}

/**
 * A random token for cookies and activation links.
 * @param {number} [bytes=32]
 * @returns {string} hex
 */
export const randomToken = (bytes = 32) => toHex(crypto.getRandomValues(new Uint8Array(bytes)));
