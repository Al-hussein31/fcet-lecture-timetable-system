/**
 * expand.test.js
 *
 * What it checks: toSession(), which turns a stored timetable entry (ids only, like a database
 * row) into the full Session object every page and the week grid display.
 *
 * Implements: FR-12 (each entry shows course, lecturer, group, venue, day and times).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toSession } from '../public/js/mock/expand.js';
import { entriesByVersion } from '../public/js/mock/sample-timetable.js';

test('a faculty entry expands to the full Session shape', () => {
  const entry = entriesByVersion.v1.find((e) => !e.isFixed);
  const s = toSession(entry, 'v1');
  assert.equal(s.id, entry.id);
  assert.equal(s.versionId, 'v1');
  assert.equal(s.day, entry.day);
  assert.match(s.course.code, /^[A-Z]{3} \d{3}$/);
  assert.ok(s.lecturer.name.length > 3);
  assert.ok(s.room.name.length > 3 && s.room.capacity > 0);
  assert.ok(s.groups.length >= 1 && s.groups[0].label.endsWith('L'));
  assert.ok(['CMP', 'SEN', 'CYB', 'INS'].includes(s.programme));
});

test('a general course from another faculty shows "Other faculty" and the grey general colour', () => {
  const entry = entriesByVersion.v1.find((e) => e.isFixed);
  const s = toSession(entry, 'v1');
  assert.equal(s.lecturer.id, null);
  assert.equal(s.lecturer.name, 'Other faculty');
  assert.equal(s.programme, 'GEN');
  assert.equal(s.isFixed, true);
});
