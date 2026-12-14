import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { t, setLang, getLang, dir, locale } from '../app/lib/i18n.js';
import he from '../app/i18n/he.js';

test('C6: English by default, Hebrew on request, placeholders filled, unknown text falls back', async () => {
  await setLang('en');
  assert.equal(t('Matches'), 'Matches');
  assert.equal(t('Updated {n} min ago', { n: 5 }), 'Updated 5 min ago');
  await setLang('he');
  assert.equal(getLang(), 'he'); assert.equal(dir(), 'rtl'); assert.equal(locale(), 'he-IL');
  assert.equal(t('Matches'), he.Matches);
  assert.match(t('Updated {n} min ago', { n: 5 }), /5/);
  assert.equal(t('Some text nobody translated'), 'Some text nobody translated');
  await setLang('fr');
  assert.equal(getLang(), 'en', 'unsupported languages fall back to English');
  assert.equal(dir(), 'ltr');
});

// Every t('...') literal in the app must have a Hebrew translation, with the same placeholders.
test('C6: every UI string has a Hebrew translation', () => {
  const dir = new URL('../app/', import.meta.url);
  const files = (d = '') => readdirSync(new URL(d, dir), { withFileTypes: true }).flatMap(e => (e.isDirectory() ? files(d + e.name + '/') : [d + e.name]));
  const keys = new Set();
  for (const f of files().filter(f => f.endsWith('.js') && !f.startsWith('i18n/'))) {
    const src = readFileSync(new URL(f, dir), 'utf8');
    for (const m of src.matchAll(/\bt\(\s*'((?:[^'\\]|\\.)*)'/g)) keys.add(m[1].replace(/\\'/g, "'"));
    for (const m of src.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)) keys.add(m[1]);
  }
  assert.ok(keys.size > 150, `only ${keys.size} translatable strings found`);
  const missing = [...keys].filter(k => !(k in he));
  assert.deepEqual(missing, []);
  const holes = k => [...k.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(',');
  const wrong = [...keys].filter(k => holes(k) !== holes(he[k]));
  assert.deepEqual(wrong, [], 'placeholders differ');
});

test('V2: no module imports a language file; only setLang fetches one, and the last choice wins', async () => {
  const dir = new URL('../app/', import.meta.url);
  const files = (d = '') => readdirSync(new URL(d, dir), { withFileTypes: true }).flatMap(e => (e.isDirectory() ? files(d + e.name + '/') : [d + e.name]));
  for (const f of files().filter(f => f.endsWith('.js'))) assert.doesNotMatch(readFileSync(new URL(f, dir), 'utf8'), /from\s+'[^']*i18n\/\w+\.js'/, f);
  const slow = setLang('he'), fast = setLang('en');
  await Promise.all([slow, fast]);
  assert.equal(getLang(), 'en');
  assert.equal(t('Matches'), 'Matches');
});
