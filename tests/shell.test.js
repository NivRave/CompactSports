import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';

const app = new URL('../app/', import.meta.url);
const read = p => readFileSync(new URL(p, app), 'utf8');

function walk(dir = '') {
  return readdirSync(new URL(dir, app), { withFileTypes: true })
    .flatMap(e => (e.isDirectory() ? walk(dir + e.name + '/') : [dir + e.name]));
}

const shellList = () => {
  const m = /const SHELL = \[([\s\S]*?)\];/.exec(read('sw.js'));
  assert.ok(m, 'sw.js declares const SHELL = [...]');
  return [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]);
};

test('every SHELL path exists, so cache.addAll cannot fail the install', () => {
  for (const p of shellList()) {
    const file = p === './' ? 'index.html' : p.replace(/^\.\//, '');
    assert.ok(existsSync(new URL(file, app)), `missing ${p}`);
  }
});

test('SHELL has no ./index.html: Cloudflare Pages 308-redirects it to ./, and a cached redirect breaks navigations', () => {
  assert.ok(!shellList().includes('./index.html'));
  assert.ok(shellList().includes('./'));
});

test('every app .js and .css file except sw.js and the language files is in SHELL', () => {
  const listed = new Set(shellList());
  assert.ok(![...listed].some(p => p.includes('/i18n/')), 'V2: a language file is fetched only when chosen');
  for (const f of walk().filter(f => /\.(js|css)$/.test(f) && f !== 'sw.js' && !f.startsWith('i18n/'))) {
    assert.ok(listed.has('./' + f), `not cached: ./${f}`);
  }
});

test('manifest is installable', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.equal(m.start_url, './'); assert.equal(m.scope, './'); assert.equal(m.display, 'standalone');
  const sizes = m.icons.map(i => i.sizes);
  assert.ok(sizes.includes('192x192') && sizes.includes('512x512'));
  for (const i of m.icons) assert.ok(existsSync(new URL(i.src, app)), `missing icon ${i.src}`);
});

test('_headers sets a CSP that only allows ESPN hosts and FIFA (I8)', () => {
  const h = read('_headers');
  // 'self' is required: the service worker's cache.addAll() runs under connect-src.
  const connect = /connect-src ([^;]+);/.exec(h)[1].split(' ').sort();
  assert.deepEqual(connect, ["'self'", 'https://site.api.espn.com', 'https://site.web.api.espn.com', 'https://sports.core.api.espn.com', 'https://api.fifa.com'].sort());
  assert.match(h, /img-src 'self' https:\/\/a\.espncdn\.com https:\/\/api\.fifa\.com;/);
  assert.match(h, /script-src 'self';/);
  assert.match(h, /Strict-Transport-Security: max-age=\d+/);
});
