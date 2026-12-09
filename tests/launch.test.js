import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { parseRoute, href } from '../app/lib/router.js';

const root = new URL('../', import.meta.url);
const read = f => readFileSync(new URL(f, root), 'utf8');

test('E3: MIT licence, contribution guide and privacy statement', () => {
  const licence = read('LICENSE');
  assert.match(licence, /^MIT License/);
  assert.match(licence, /Copyright \(c\) 2026 Niv Rave/);
  assert.match(licence, /THE SOFTWARE IS PROVIDED "AS IS"/);
  assert.ok(existsSync(new URL('CONTRIBUTING.md', root)));
  const privacy = read('PRIVACY.md');
  assert.match(privacy, /no analytics/i);
  assert.match(privacy, /site\.api\.espn\.com/);
  assert.match(read('README.md'), /\[MIT\]\(LICENSE\)/);
});

test('E3: the in-app About page', () => {
  assert.deepEqual(parseRoute('#/about'), { name: 'about' });
  assert.equal(href.about(), '#/about');
});
