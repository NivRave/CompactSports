import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { sanitize } from '../app/lib/prefs.js';

const VIEWS = new URL('../app/views/', import.meta.url);
const files = [...readdirSync(VIEWS).filter(f => f.endsWith('.js') && f !== 'dom.js').map(f => new URL(f, VIEWS)), new URL('../app/app.js', import.meta.url)];

// P6: the browser's own append() turns an array into "[object …]" and false into "false". Views must add
// children through put()/fill(), which follow h()'s rules (arrays flattened, null and false skipped).
test('P6: views never call the native append or replaceChildren', () => {
  for (const f of files) {
    const src = readFileSync(f, 'utf8');
    const hits = src.split('\n').map((l, i) => [i + 1, l]).filter(([, l]) => /\.(append|replaceChildren|prepend)\(/.test(l));
    assert.deepEqual(hits, [], f.pathname.split('/').pop());
  }
});

test('P6: put() and fill() flatten arrays and skip null and false', async () => {
  const made = [];
  globalThis.document = { createTextNode: s => ({ text: s }) };
  const el = { append: (...k) => made.push(['append', k]), replaceChildren: (...k) => made.push(['replace', k]) };
  const { put, fill } = await import('../app/views/dom.js');
  const a = { tag: 'h2' }, b = { tag: 'ul' };
  put(el, false && a, [a, [b]], null, 'x');
  fill(el, true && a, false);
  assert.deepEqual(made, [['append', [a, b, { text: 'x' }]], ['replace', [a]]]);
});

test('P6: a single followed team with no primary becomes my team (follows saved before "my team" existed)', () => {
  const ars = { id: '359', name: 'Arsenal', short: 'ARS' };
  assert.equal(sanitize({ teams: [ars] }).primary, '359');
  assert.equal(sanitize({ teams: [ars, { id: '1', name: 'X' }] }).primary, '', 'several: the user chooses');
  assert.equal(sanitize({ teams: [] }).primary, '');
});
