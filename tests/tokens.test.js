/**
 * tokens.test.js
 *
 * What it checks: the design tokens in public/css/tokens.css.
 *   1. Every colour, font, spacing, radius and shadow variable the rest of the CSS relies on exists.
 *   2. The brand colours match the university's official colours.
 *   3. Text colours are readable on their backgrounds (WCAG contrast of at least 4.5 to 1).
 *
 * Implements: NFR-01 (usability), NFR-10 (works for everyone on common devices)
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../public/css/tokens.css', import.meta.url), 'utf8');

/** Collect every "--name: value;" declaration into a map of name to value. */
function readVars(text) {
  const vars = {};
  for (const m of text.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)) vars[m[1]] = m[2].trim();
  return vars;
}
const vars = readVars(css);

/**
 * Relative luminance of a colour, as defined by WCAG 2.2.
 * @param {string} hex like "#1F6B3A"
 * @returns {number} 0 (black) to 1 (white)
 */
function luminance(hex) {
  const n = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255);
  const lin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/**
 * WCAG contrast ratio between two colours.
 * @param {string} a hex colour
 * @param {string} b hex colour
 * @returns {number} from 1 (no contrast) to 21 (black on white)
 */
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const REQUIRED = [
  '--c-brand', '--c-brand-ink', '--c-crest-green', '--c-crest-blue', '--c-navy', '--c-paper',
  '--c-surface', '--c-line', '--c-text', '--c-text-muted', '--c-danger', '--c-danger-tint',
  '--c-warn', '--c-warn-tint', '--c-ok',
  '--c-prog-cmp', '--c-prog-sen', '--c-prog-cyb', '--c-prog-ins',
  '--c-prog-cmp-tint', '--c-prog-sen-tint', '--c-prog-cyb-tint', '--c-prog-ins-tint',
  '--c-board-bg', '--c-board-amber', '--font-ui', '--font-mono',
  '--s-1', '--s-2', '--s-3', '--s-4', '--s-5', '--s-6', '--s-7', '--s-8',
  '--r-1', '--r-2', '--r-3', '--shadow-1', '--shadow-2',
];

test('every required token exists', () => {
  const missing = REQUIRED.filter((name) => !(name in vars));
  assert.deepEqual(missing, []);
});

test('brand colours match the university', () => {
  assert.equal(vars['--c-brand']?.toUpperCase(), '#1F6B3A');
  assert.equal(vars['--c-navy']?.toUpperCase(), '#182847');
  assert.equal(vars['--c-crest-green']?.toUpperCase(), '#21A466');
  assert.equal(vars['--c-crest-blue']?.toUpperCase(), '#C0E4F3');
});

test('text is readable on its backgrounds (at least 4.5 to 1)', () => {
  const pairs = [
    ['--c-text', '--c-paper'],
    ['--c-text', '--c-surface'],
    ['--c-danger', '--c-danger-tint'],
    ['--c-prog-cmp', '--c-prog-cmp-tint'],
    ['--c-prog-sen', '--c-prog-sen-tint'],
    ['--c-prog-cyb', '--c-prog-cyb-tint'],
    ['--c-prog-ins', '--c-prog-ins-tint'],
  ];
  for (const [fg, bg] of pairs) {
    const ratio = contrast(vars[fg], vars[bg]);
    assert.ok(ratio >= 4.5, `${fg} on ${bg} is only ${ratio.toFixed(2)}`);
  }
  const onBrand = contrast('#FFFFFF', vars['--c-brand']);
  assert.ok(onBrand >= 4.5, `white on --c-brand is only ${onBrand.toFixed(2)}`);
});

test('board amber on near-black is very readable (at least 7 to 1)', () => {
  const ratio = contrast(vars['--c-board-amber'], vars['--c-board-bg']);
  assert.ok(ratio >= 7, `board amber is only ${ratio.toFixed(2)}`);
});
