import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const html = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8');
const meta = key => html.match(new RegExp(`<meta (?:property|name)="${key.replace(/[.:]/g, '\\$&')}" content="([^"]*)">`))?.[1];
const SITE = 'https://compactsports.pages.dev/';
// A PNG's width and height sit in its IHDR chunk at bytes 16 and 20.
const size = file => { const b = readFileSync(file); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

test('L4: index.html has the Open Graph and Twitter tags for link previews', () => {
  assert.equal(meta('og:type'), 'website');
  assert.equal(meta('og:site_name'), 'CompactSports');
  assert.equal(meta('og:title'), 'CompactSports: football scores without ads');
  assert.equal(meta('og:description'), 'Live scores, tables, lineups and match stats. No ads, no betting, no account.');
  assert.equal(meta('og:url'), SITE);
  assert.ok(meta('og:image')?.startsWith(SITE), 'og:image is an absolute https URL on the site');
  assert.ok(meta('og:image:alt'));
  assert.equal(meta('twitter:card'), 'summary_large_image');
});

test('L4: the preview image exists in app/ at its declared size', () => {
  const file = new URL('../app/' + meta('og:image').slice(SITE.length), import.meta.url);
  assert.ok(existsSync(file), file.pathname);
  assert.deepEqual(size(file), [Number(meta('og:image:width')), Number(meta('og:image:height'))]);
  assert.deepEqual(size(file), [1200, 630]);
});

test('L4: the GitHub social preview is 1280 x 640', () => {
  assert.deepEqual(size(new URL('../docs/social-preview.png', import.meta.url)), [1280, 640]);
});

test('L4: og.png is not part of the offline shell', () => {
  assert.doesNotMatch(readFileSync(new URL('../app/sw.js', import.meta.url), 'utf8'), /og\.png/);
});
