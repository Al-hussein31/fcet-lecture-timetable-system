/**
 * urls.test.js
 *
 * What it checks: safeNext(), which decides whether the "?next=" page after sign-in is safe.
 * Only pages on this site are allowed, so a crafted link cannot send a user to another website
 * straight after they sign in (an "open redirect").
 *
 * Implements: NFR-05 (security).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { safeNext } from '../public/js/shared/urls.js';

test('a page on this site is allowed', () => {
  assert.equal(safeNext('/admin/versions.html?v=v2'), '/admin/versions.html?v=v2');
});

test('another website is refused, including the "//" and backslash tricks', () => {
  for (const bad of ['//evil.example', '/\\evil.example', 'https://evil.example', 'javascript:alert(1)', 'evil.example', '']) {
    assert.equal(safeNext(bad), null, bad);
  }
});

test('nothing given gives null', () => {
  assert.equal(safeNext(null), null);
});

test('control characters cannot smuggle in another site (%09 tab, %0A newline)', () => {
  for (const bad of ['/\t/evil.example', '/\n/evil.example', '/\r/evil.example', '\t//evil.example']) {
    assert.equal(safeNext(bad, 'http://localhost:8080'), null, JSON.stringify(bad));
  }
  assert.equal(safeNext('/lecturer/my-timetable.html#top', 'http://localhost:8080'), '/lecturer/my-timetable.html#top');
});
