import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const APP = new URL('../app/', import.meta.url);
const files = (dir = '') => readdirSync(new URL(dir, APP), { withFileTypes: true })
  .flatMap(e => (e.isDirectory() ? files(dir + e.name + '/') : [dir + e.name]));
const code = files().filter(f => /\.(js|css|html|webmanifest)$/.test(f));
const read = f => readFileSync(new URL(f, APP));

// "Compact" is enforced: the whole app shell, uncompressed and gzipped, and every single file.
test('E4: app shell stays within the size budget', () => {
  const raw = code.reduce((s, f) => s + read(f).length, 0);
  const gz = code.reduce((s, f) => s + gzipSync(read(f)).length, 0);
  // Raised from 240/80 KB for roadmap 2 (about 30 features), then to 125 KB gzipped for the phone review's icons,
  // zones and highlights, then to 380/130 KB for the report page (B1 to B9), then to 132 KB gzipped for the Bar Scarf
  // redesign (font faces, woven bars); see the run log.
  assert.ok(raw <= 380 * 1024, `app shell is ${(raw / 1024).toFixed(1)} KB, budget 380 KB`);
  assert.ok(gz <= 132 * 1024, `app shell gzipped is ${(gz / 1024).toFixed(1)} KB, budget 132 KB`);
  for (const f of code) assert.ok(read(f).length <= 40 * 1024, `${f} is over 40 KB`);
});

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
