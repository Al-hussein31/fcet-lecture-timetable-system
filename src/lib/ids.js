/**
 * ids.js
 *
 * What it does: makes ids for new records. They are short and readable ("r3f9a1c2e") with a
 * letter that says what they are (r = room, e = timetable entry, i = issue ...), random so two
 * officers adding records at the same moment never get the same id.
 *
 * Used by: every route that creates a record.
 */

/**
 * A new id.
 * @param {string} prefix one or two letters, for example 'e' for a timetable entry
 * @returns {string} prefix plus 8 random hex characters
 */
export function newId(prefix) {
  return prefix + crypto.randomUUID().replace(/-/g, '').slice(0, 8);
}
