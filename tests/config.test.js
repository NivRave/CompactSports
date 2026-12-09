import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COMPETITIONS, competitionBySlug, zoneFor } from '../app/config.js';

test('C2: UEFA league phases have round-of-16 (1-8) and play-off (9-24) zones', () => {
  for (const slug of ['uefa.champions', 'uefa.europa', 'uefa.europa.conf']) {
    const { zones } = competitionBySlug(slug);
    assert.equal(zoneFor(1, zones).kind, 'r16', slug);
    assert.equal(zoneFor(8, zones).kind, 'r16', slug);
    assert.equal(zoneFor(9, zones).kind, 'playoff', slug);
    assert.equal(zoneFor(24, zones).kind, 'playoff', slug);
    assert.equal(zoneFor(25, zones), null, slug);
    assert.equal(zoneFor(36, zones), null, slug);
  }
});

test('C2: domestic leagues have no zones yet, and zoneFor tolerates that', () => {
  for (const c of COMPETITIONS.filter(c => !c.slug.startsWith('uefa.'))) assert.equal(c.zones, undefined, c.slug);
  assert.equal(zoneFor(1, undefined), null);
  assert.equal(zoneFor(0, competitionBySlug('uefa.champions').zones), null);
});
