import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { slowLine, speedProblems, options, ROUTES } from '../scripts/check-layout.mjs';

test('V3: the slowed connection adds a round trip and shares one line between requests', () => {
  const line = { free: 0 };
  // 150 ms round trip, then 20 KB at 200 bytes per ms: done 250 ms after it was asked for.
  assert.equal(slowLine(1000, 20000, line), 250);
  // A second request at the same moment waits for the line: its 10 KB start at 1250 and end at 1300.
  assert.equal(slowLine(1000, 10000, line), 300);
  // Once the line is free again, only the round trip and its own size count.
  assert.equal(slowLine(5000, 0, line), 150);
});

test('V3: a screen fails when it makes more requests, downloads more or shows its first row later than recorded', () => {
  const was = { requests: 10, kb: 100, ms: 1000 };
  assert.deepEqual(speedProblems({ requests: 10, kb: 101.5, ms: 1150 }, was), [], 'within 2 % and 20 % + 100 ms');
  assert.deepEqual(speedProblems({ requests: 9, kb: 80, ms: 700 }, was), []);
  const worse = speedProblems({ requests: 11, kb: 103, ms: 1400 }, was);
  assert.equal(worse.length, 3);
  assert.match(worse[0], /11 requests \(recorded 10\)/);
  assert.deepEqual(speedProblems({ requests: 3, kb: 1, ms: 1 }, undefined), ['no recorded speed: run npm run check-layout -- --record-speed']);
});

test('V3: --record-speed rewrites the figures; every screen has one', () => {
  assert.equal(options([]).record, false);
  assert.equal(options(['--record-speed', 'settings']).record, true);
  assert.equal(options(['--record-speed', 'settings']).only, 'settings');
  const saved = JSON.parse(readFileSync(new URL('../scripts/speed.json', import.meta.url), 'utf8'));
  for (const r of ROUTES) assert.ok(saved.screens[r], `no recorded speed for ${r}`);
});
