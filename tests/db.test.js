/**
 * db.test.js
 *
 * What it checks: the D1 database files. db/schema.sql must accept the generated sample data
 * (db/seed.sql) with every foreign key valid, the counts must match the sample data the design
 * was built on, and every demo password must verify against its stored PBKDF2 hash.
 *
 * Implements: spec section 8 (data model), NFR-05 (passwords never stored in plain text), NFR-07.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createFakeD1 } from './helpers/fake-d1.js';
import { hashPassword, verifyPassword } from '../src/lib/passwords.js';
import { demoAccounts } from '../public/js/mock/sample-data.js';

const schema = readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8');
const seed = readFileSync(new URL('../db/seed.sql', import.meta.url), 'utf8');

test('seed loads into the schema with no foreign key errors', async () => {
  const db = createFakeD1(schema, seed);
  const { results } = await db.prepare('PRAGMA foreign_key_check').all();
  assert.deepEqual(results, []);
});

test('seed has the sample counts', async () => {
  const db = createFakeD1(schema, seed);
  const n = async (sql) => (await db.prepare(sql).first('n'));
  assert.equal(await n('SELECT COUNT(*) n FROM lecturers'), 28);
  assert.equal(await n('SELECT COUNT(*) n FROM courses'), 67);
  assert.equal(await n('SELECT COUNT(*) n FROM rooms'), 13);
  assert.equal(await n('SELECT COUNT(*) n FROM student_groups'), 16);
  assert.equal(await n('SELECT COUNT(*) n FROM timetable_versions'), 3);
  assert.equal(await n("SELECT COUNT(*) n FROM timetable_entries WHERE version_id = 'v1'"), 104);
  assert.equal(await n("SELECT value n FROM settings WHERE key = 'emailDomain'"), '"alhikmah.edu.ng"');
});

test('demo passwords verify against the stored hash, and wrong ones do not', async () => {
  const db = createFakeD1(schema, seed);
  for (const a of demoAccounts) {
    const u = await db.prepare('SELECT password_hash, salt FROM users WHERE username = ?').bind(a.username).first();
    assert.ok(u, a.username);
    assert.notEqual(u.password_hash, a.password);
    assert.equal(await verifyPassword(a.password, u.password_hash, u.salt), true, a.username);
    assert.equal(await verifyPassword(a.password + 'x', u.password_hash, u.salt), false);
  }
});

test('hashPassword uses a fresh salt each time', async () => {
  const a = await hashPassword('Lecturer#2026');
  const b = await hashPassword('Lecturer#2026');
  assert.notEqual(a.salt, b.salt);
  assert.notEqual(a.hash, b.hash);
  assert.equal(a.salt.length, 32);   // 16 bytes as hex
  assert.equal(a.hash.length, 64);   // 32 bytes as hex
});
