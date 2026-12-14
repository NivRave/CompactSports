// V30 to V33: help, what's new, the fix-it button and "is it me or the data".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseChangelog, savedDataKeys } from '../app/lib/update.js';
import { LATEST_CHANGE } from '../app/config.js';
import { LANGS } from '../app/lib/i18n.js';
import { parseRoute } from '../app/lib/router.js';

const md = readFileSync(new URL('../app/CHANGELOG.md', import.meta.url), 'utf8');

test('V31: CHANGELOG.md has a line in every language, newest first, and config knows its date', () => {
  const entries = parseChangelog(md);
  assert.ok(entries.length >= 1);
  assert.equal(entries[0].date, LATEST_CHANGE);
  for (const e of entries) assert.deepEqual(Object.keys(e.lines).sort(), Object.keys(LANGS).sort(), e.date);
  assert.deepEqual(entries.map(e => e.date), [...entries.map(e => e.date)].sort().reverse());
  assert.deepEqual(parseChangelog('# x\n- en: before any date\n## 2026-01-02\n- en: one\n- xx2: bad\n'), [{ date: '2026-01-02', lines: { en: 'one' } }]);
});

test('V33: "Something stuck?" clears only the saved provider data, never settings and favourites', () => {
  assert.deepEqual(savedDataKeys(['cs1:sb:eng.1:20261214', 'csp:prefs', 'cs1:es:tbl:esp.1', 'cs-visit', 'other']), ['cs1:sb:eng.1:20261214', 'cs1:es:tbl:esp.1']);
});

test('V30, V31: help and what\'s new have routes', () => {
  assert.deepEqual(parseRoute('#/help'), { name: 'help' });
  assert.deepEqual(parseRoute('#/new'), { name: 'new' });
});

test('review: each language names the files it needs offline', async () => {
  const { langFiles } = await import('../app/lib/i18n.js');
  assert.deepEqual(langFiles('en'), []);
  assert.deepEqual(langFiles('he'), ['./i18n/he.js', './fonts/rubik-hebrew.woff2']);
  assert.deepEqual(langFiles('es'), ['./i18n/es.js']);
  assert.deepEqual(langFiles('ar'), ['./i18n/ar.js', './fonts/rubik-arabic.woff2']);
});
