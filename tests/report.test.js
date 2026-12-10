import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CONTACT } from '../app/config.js';

const APP = new URL('../app/', import.meta.url);
const files = (d = '') => readdirSync(new URL(d, APP), { withFileTypes: true }).flatMap(e => (e.isDirectory() ? files(d + e.name + '/') : [d + e.name]));
const text = files().filter(f => /\.(js|css|html|webmanifest)$/.test(f)).map(f => [f, readFileSync(new URL(f, APP), 'utf8')]);

test('B1: contact details live in config.js, the address in two parts', () => {
  assert.equal(CONTACT.repo, 'https://github.com/NivRave/CompactSports');
  assert.equal(CONTACT.issues, false, 'the repository is private');
  assert.ok(Array.isArray(CONTACT.email) && CONTACT.email.length === 2 && CONTACT.email.every(p => p && !p.includes('@')));
});

test('B1: no other file in app/ holds the repository address', () => {
  assert.deepEqual(text.filter(([f, s]) => f !== 'config.js' && /github\.com\/NivRave/i.test(s)).map(([f]) => f), []);
});

test('B2: #/report is a route, and the address is joined only when used', async () => {
  const { parseRoute, href } = await import('../app/lib/router.js');
  const { contactEmail } = await import('../app/lib/report.js');
  assert.deepEqual(parseRoute('#/report'), { name: 'report' });
  assert.equal(href.report(), '#/report');
  assert.equal(contactEmail({ email: ['a.b+c', 'example.org'] }), 'a.b+c@example.org');
  assert.equal(contactEmail({ email: null }), null, 'no email configured: the channel is hidden');
});
