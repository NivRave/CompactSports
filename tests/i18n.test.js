import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { t, setLang, getLang, dir, locale, LANGS, autoLang } from '../app/lib/i18n.js';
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
  await setLang('xx');
  assert.equal(getLang(), 'en', 'unsupported languages fall back to English');
  assert.equal(dir(), 'ltr');
});

// G10: every t('...') literal in the app has a translation in every language file, with the same placeholders, and
// a translation given as plural forms has every form its language needs (Arabic six).
const appKeys = () => {
  const dir = new URL('../app/', import.meta.url);
  const files = (d = '') => readdirSync(new URL(d, dir), { withFileTypes: true }).flatMap(e => (e.isDirectory() ? files(d + e.name + '/') : [d + e.name]));
  const keys = new Set();
  for (const f of files().filter(f => f.endsWith('.js') && !f.startsWith('i18n/'))) {
    const src = readFileSync(new URL(f, dir), 'utf8');
    for (const m of src.matchAll(/\bt\(\s*'((?:[^'\\]|\\.)*)'/g)) keys.add(m[1].replace(/\\'/g, "'"));
    for (const m of src.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)) keys.add(m[1]);
  }
  return keys;
};
for (const code of Object.keys(LANGS).filter(l => l !== 'en')) {
  test(`G10: every UI string has a ${LANGS[code].name} translation, with every plural form`, async () => {
    // Hebrew is the reviewed reference: it also holds the texts the app reaches through a variable (t(SHORT[phase]),
    // t(stat.label)) and index.html's data-t, which no scan of t('...') finds. FIFA's club names are data, not text.
    const he = (await import('../app/i18n/he.js')).default, { CLUBS } = await import('../app/providers/fifa.js');
    const clubs = new Set(Object.values(CLUBS).flat().map(c => c[1]));
    const dict = (await import(`../app/i18n/${code}.js`)).default;
    const keys = new Set([...appKeys(), ...Object.keys(he).filter(k => !clubs.has(k))]);
    assert.ok(keys.size > 150, `only ${keys.size} translatable strings found`);
    assert.deepEqual([...keys].filter(k => !(k in dict)), [], 'missing');
    const cats = new Intl.PluralRules(LANGS[code].locale).resolvedOptions().pluralCategories;
    const holes = k => [...k.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(',');
    const forms = v => (typeof v === 'object' ? cats.map(c => v[c]) : [v]);
    assert.deepEqual([...keys].filter(k => forms(dict[k]).some(f => typeof f !== 'string' || holes(f) !== holes(k))), [], 'placeholders differ or a plural form is missing');
    if (code === 'ar') assert.ok(!JSON.stringify(dict).match(/[٠-٩۰-۹]/), 'Western digits only (G2)');
  });
}

test("G2: plural forms are chosen by {n} in the language's own rules", async () => {
  await setLang('en');
  assert.equal(t('{n} red cards', { n: 2 }), '2 red cards', 'English is the keys');
  await setLang('ar');
  const ar = (await import('../app/i18n/ar.js')).default['{n} red cards'];
  if (typeof ar === 'object') for (const [n, cat] of [[0, 'zero'], [1, 'one'], [2, 'two'], [3, 'few'], [11, 'many'], [100, 'other']]) assert.equal(t('{n} red cards', { n }), ar[cat].replace('{n}', n));
  assert.equal(locale(), 'ar-u-nu-latn');
  assert.equal(new Intl.NumberFormat(locale()).format(1234), '1,234', 'Western digits in Arabic');
  assert.equal(dir(), 'rtl');
  await setLang('en');
});

test("G8: Auto takes the first language in the browser's list that the app has", () => {
  assert.equal(autoLang(['fr-FR', 'pt-BR', 'en']), 'pt');
  assert.equal(autoLang(['de']), 'en');
  assert.equal(autoLang(['AR-EG']), 'ar');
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
