import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const APP = new URL('../app/', import.meta.url);
const files = (dir = '') => readdirSync(new URL(dir, APP), { withFileTypes: true })
  .flatMap(e => (e.isDirectory() ? files(dir + e.name + '/') : [dir + e.name]));
const code = files().filter(f => /\.(js|css|html|webmanifest)$/.test(f));
const read = f => readFileSync(new URL(f, APP));
// Measured 14 Dec 2026: first screen 225.1 KB (77.5 KB gzipped) after V1 and 198.1 KB (68.7 KB) after V2, whole app
// 373.0 KB (132.0 KB gzipped). The first-screen cap sits just above that; the whole-app cap leaves room for roadmap 4
// (FIFA, three languages, help).
const FIRST_KB = 205, FIRST_GZ_KB = 72, APP_KB = 450, APP_GZ_KB = 160;

// V1: the first screen is what a new visitor downloads before seeing a score: the page, its styles and scripts, and
// every module app.js imports statically (in English, so no language file). Screens opened later come by import().
export function firstScreen() {
  const html = read('index.html').toString();
  const seen = new Set(['index.html']);
  const walk = f => {
    if (seen.has(f)) return;
    seen.add(f);
    for (const m of read(f).toString().matchAll(/^(?:import|export)\s[^'"]*?from\s+'(\.[^']+)'/gm)) walk(new URL(m[1], new URL(f, APP)).href.slice(APP.href.length));
  };
  for (const m of html.matchAll(/(?:href|src)="\.\/([^"]+\.(?:css|js))"/g)) walk(m[1]);
  return [...seen];
}
// Every file one visitor can download: all the code, plus one language file (the largest), since only the chosen one is fetched.
const LANGS = code.filter(f => f.startsWith('i18n/'));
const wholeApp = () => [...code.filter(f => !LANGS.includes(f)), ...LANGS.sort((a, b) => read(b).length - read(a).length).slice(0, 1)];
const kb = (list, zip) => list.reduce((s, f) => s + (zip ? gzipSync(read(f)) : read(f)).length, 0) / 1024;

// "Compact" is enforced: the first screen, the whole app (uncompressed and gzipped), and every single file.
// The single 380 KB cap was raised four times (roadmap 2, the phone review, the report page, the Bar Scarf redesign).
// V1 replaced it with two caps set from measurement on 14 Dec 2026; see the run log, "Roadmap 4".
test('V1: the first screen stays within its budget', () => {
  const list = firstScreen();
  assert.ok(list.includes('app.js') && list.includes('views/matches.js') && !list.includes('views/match.js'), list.join(' '));
  assert.ok(kb(list) <= FIRST_KB, `first screen is ${kb(list).toFixed(1)} KB, budget ${FIRST_KB} KB`);
  assert.ok(kb(list, true) <= FIRST_GZ_KB, `first screen gzipped is ${kb(list, true).toFixed(1)} KB, budget ${FIRST_GZ_KB} KB`);
});
test('E4: the whole app stays within the size budget', () => {
  assert.ok(kb(wholeApp()) <= APP_KB, `app is ${kb(wholeApp()).toFixed(1)} KB, budget ${APP_KB} KB`);
  assert.ok(kb(wholeApp(), true) <= APP_GZ_KB, `app gzipped is ${kb(wholeApp(), true).toFixed(1)} KB, budget ${APP_GZ_KB} KB`);
  // A language file is one per visitor; Arabic needs two bytes a letter and six plural forms. Measured 14 Dec 2026
  // after roadmap 4: ar 42.9 KB, he 35.3, es 31.9, pt 31.5. Code files keep 40 KB.
  for (const f of code) assert.ok(read(f).length <= (f.startsWith('i18n/') ? 48 : 40) * 1024, `${f} is over ${f.startsWith('i18n/') ? 48 : 40} KB`);
});
if (process.env.SIZES) console.log({ first: kb(firstScreen()), firstGz: kb(firstScreen(), true), app: kb(wholeApp()), appGz: kb(wholeApp(), true) });

// og.png is fetched only by link previews, never by the app, so like the fonts it is outside the 380 KB and 40 KB budgets.
test('L4: the link preview image stays under 150 KB', () => {
  assert.ok(read('og.png').length <= 150 * 1024, `og.png is ${(read('og.png').length / 1024).toFixed(1)} KB, budget 150 KB`);
});

test('L3: README screenshots stay under 150 KB each', () => {
  const dir = new URL('../docs/screenshots/', import.meta.url);
  const shots = readdirSync(dir).filter(f => f.endsWith('.png'));
  assert.ok(shots.length >= 5, 'four in one theme and one in Hebrew');
  for (const f of shots) assert.ok(readFileSync(new URL(f, dir)).length < 150 * 1024, `${f} is 150 KB or more`);
});

function tokens(css, block) {
  return Object.fromEntries([...block.matchAll(/--color-([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map(m => [m[1], m[2]]));
}
const lum = hex => {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(x => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('E4: text colours meet WCAG AA (4.5:1) on every surface in both themes', () => {
  const css = read('styles/tokens.css').toString();
  const light = tokens(css, css.split('@media')[0]);
  const dark = tokens(css, css.split(':root[data-theme="dark"] {')[1].split('}')[0]);
  for (const [name, t] of [['light', light], ['dark', dark]]) {
    for (const fg of ['text', 'text-muted', 'primary', 'live', 'accent', 'red-card']) {
      for (const bg of ['bg', 'surface', 'surface-alt']) {
        const r = ratio(t[fg], t[bg]);
        assert.ok(r >= 4.5, `${name}: ${fg} on ${bg} is ${r.toFixed(2)}:1`);
      }
    }
  }
});

test('E4: static accessibility checks on the shell', () => {
  const html = read('index.html').toString();
  assert.match(html, /<html lang="[a-z]{2}"/);
  assert.match(html, /name="viewport"/); assert.doesNotMatch(html, /user-scalable\s*=\s*no|maximum-scale\s*=\s*1/);
  for (const b of html.match(/<button[^>]*>/g)) assert.match(b, /aria-label="[^"]+"/, b);
  for (const n of html.match(/<nav[^>]*>/g)) assert.match(n, /aria-label="[^"]+"/, n);
  assert.doesNotMatch(html, /\sstyle="/, 'no inline styles (CSP)');
  const css = read('styles/app.css').toString();
  assert.match(css, /:focus-visible\s*{[^}]*outline/);
  assert.match(read('styles/tokens.css').toString(), /prefers-reduced-motion: reduce/);
});
