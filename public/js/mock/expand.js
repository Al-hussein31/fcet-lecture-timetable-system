/**
 * expand.js (mock)
 *
 * What it does: the design-phase shortcut to public/js/shared/expand.js. Pages that show
 * sample sessions without a server (the styleguide, the dev grid) call toSession(entry, id)
 * without lookups, so this wrapper fills in the sample data.
 *
 * Used by: public/js/pages/styleguide.js, public/dev/grid.html, tests/expand.test.js
 * Implements: FR-12 (display form of a timetable entry), design phase only.
 */
import * as sample from './sample-data.js';
import { makeLookup, toSession as expandWith } from '../shared/expand.js';

export { makeLookup };

/** Lookups over the sample data, built once. */
const sampleLookup = makeLookup(sample);

/**
 * Expand one stored entry into a Session, using the sample data unless lookups are given.
 * @param {object} e stored entry
 * @param {string} versionId
 * @param {{C,L,R,G}} [look]
 * @returns {object} Session
 */
export function toSession(e, versionId, look = sampleLookup) {
  return expandWith(e, versionId, look);
}
