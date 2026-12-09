import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { shapeDiff, CHECKS } from '../scripts/espn-check.mjs';
import { fx } from './helpers.js';

test('E2: shape diff reports fields that disappeared, ignores added ones and array length', () => {
  const old = { events: [{ id: '1', status: { type: { state: 'pre' } } }, { id: '2' }], leagues: [] };
  const now = { events: [{ id: '9', status: {} }], extra: true };
  assert.deepEqual(shapeDiff(old, now), ['events[].status.type', 'events[].status.type.state', 'leagues']);
  assert.deepEqual(shapeDiff(old, old), []);
});

test('E2: every saved fixture listed for the detector exists and passes its parser check', () => {
  const list = JSON.parse(readFileSync(new URL('../scripts/espn-fixtures.json', import.meta.url), 'utf8'));
  assert.ok(list.length >= 10);
  for (const { file, url, check } of list) {
    assert.match(url, /^https:\/\/(site\.api|site\.web\.api|sports\.core\.api)\.espn\.com\//, file);
    assert.ok(CHECKS[check], `unknown check ${check} for ${file}`);
    assert.deepEqual(CHECKS[check](fx(file)), [], file);
  }
});

test('E2: a parser check fails loudly on a broken response', () => {
  assert.notDeepEqual(CHECKS.scoreboard({ events: [{ id: '1', competitions: [{ competitors: [] }] }] }), []);
  assert.notDeepEqual(CHECKS.standings({ children: [] }), []);
  assert.notDeepEqual(CHECKS.summary({}), []);
});
