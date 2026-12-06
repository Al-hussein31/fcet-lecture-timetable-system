/**
 * fake-d1.js
 *
 * What it does: a stand-in for Cloudflare's D1 database binding, for tests only. D1 is SQLite,
 * and Node has SQLite built in (node:sqlite), so the tests run the Worker's real SQL against a
 * real in-memory SQLite database, with no Cloudflare account and no extra packages.
 *
 * It copies the parts of the D1 API the Worker uses:
 *   db.prepare(sql).bind(...values).first(column?) / .all() / .run()
 *   db.batch([statements])   runs them all in one transaction, like D1
 *   db.exec(sql)             runs a whole SQL file
 *
 * Used by: tests/db.test.js, tests/helpers/worker.js
 */
import { DatabaseSync } from 'node:sqlite';

/**
 * D1 rejects undefined, turns true/false into 1/0, and allows at most 100 values per
 * statement. Do the same, so tests catch mistakes before Cloudflare does.
 */
function clean(values) {
  if (values.length > 100) throw new Error('D1: too many SQL variables (more than 100 bound values)');
  return values.map((v) => {
    if (v === undefined) throw new Error('D1_TYPE_ERROR: Type undefined is not supported as a value');
    if (typeof v === 'boolean') return v ? 1 : 0;
    return v;
  });
}

/** Plain objects (node:sqlite rows have no prototype, which upsets deepEqual). */
const plain = (row) => (row ? { ...row } : row);

/**
 * Create an in-memory database and run the given SQL files in it.
 * @param {...string} sqlTexts for example the schema, then the seed
 * @returns {object} an object that behaves like a D1Database
 */
export function createFakeD1(...sqlTexts) {
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = ON');       // D1 enforces foreign keys
  for (const sql of sqlTexts) raw.exec(sql);

  /** One prepared statement, possibly with bound values. */
  function statement(sql, values = []) {
    return {
      sql,
      values,
      bind: (...v) => statement(sql, clean(v)),
      async first(column) {
        const row = plain(raw.prepare(sql).get(...values)) ?? null;
        if (row && column) return row[column];
        return row;
      },
      async all() {
        return { results: raw.prepare(sql).all(...values).map(plain), success: true };
      },
      async run() {
        const r = raw.prepare(sql).run(...values);
        return { success: true, meta: { changes: Number(r.changes) } };
      },
    };
  }

  return {
    raw,
    prepare: (sql) => statement(sql),
    async exec(sql) { raw.exec(sql); return { count: 1 }; },
    async batch(statements) {
      raw.exec('BEGIN');
      try {
        const out = [];
        for (const s of statements) {
          // D1's batch returns the rows for a SELECT and the changes for anything else.
          if (/^\s*(SELECT|PRAGMA|WITH)/i.test(s.sql)) out.push(await s.all());
          else out.push(await s.run());
        }
        raw.exec('COMMIT');
        return out;
      } catch (err) {
        raw.exec('ROLLBACK');
        throw err;
      }
    },
  };
}
