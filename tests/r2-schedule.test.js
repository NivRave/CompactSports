import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { fx } from './helpers.js';
import { parseCurrent, parseScoreboard } from '../app/providers/espn.js';
import { monthTtl, addMonths, groupByDay, roundOf, dayKey } from '../app/lib/day.js';
import { TTL } from '../app/lib/cache.js';
import { updateAction } from '../app/lib/update.js';

test('X1: the team page never shows a coach', () => {
  assert.doesNotMatch(readFileSync(new URL('../app/views/team.js', import.meta.url), 'utf8'), /Coach/);
});

test('G12: the dateless scoreboard gives the next match day and, for UEFA, the rounds', () => {
  assert.deepEqual(parseCurrent(fx('scoreboard-eng.1-current.json')), { day: '20261212', rounds: [] });
  const ucl = parseCurrent(fx('scoreboard-uefa.champions-current.json'));
  assert.equal(ucl.day, '20261209');
  assert.deepEqual(ucl.rounds.map(r => r.label).slice(0, 3), ['League Phase', 'Knockout Round Playoffs', 'Rd of 16']);
  assert.equal(roundOf('2026-12-09T20:00Z', ucl.rounds), 'League Phase');
  assert.equal(roundOf('2027-03-10T20:00Z', ucl.rounds), 'Rd of 16');
  assert.equal(roundOf('2020-01-01T20:00Z', ucl.rounds), null);
  assert.deepEqual(parseCurrent({}), { day: null, rounds: [] });
});

test('G12: month cache lifetimes by age; month arithmetic', () => {
  const now = new Date(2026, 11, 9);
  assert.equal(monthTtl('202611', now), TTL.day);
  assert.equal(monthTtl('202612', now), TTL.table);
  assert.equal(monthTtl('202701', now), TTL.stats);
  assert.equal(addMonths('202612', 1), '202701');
  assert.equal(addMonths('202601', -1), '202512');
});

test('G12: a month groups into local days in date order, every match once', () => {
  const ms = parseScoreboard(fx('scoreboard-fra.1-202612.json'), 'fra.1');
  const days = groupByDay(ms);
  assert.ok(days.length >= 3);
  assert.deepEqual(days.map(d => d.day), [...days.map(d => d.day)].sort());
  assert.equal(days.flatMap(d => d.matches).length, ms.length);
  for (const d of days) for (const m of d.matches) assert.equal(dayKey(new Date(m.date)), d.day);
});

test('X2: an update reloads a just-opened page, otherwise offers a bar', () => {
  assert.equal(updateAction({ startedAt: 0, interacted: false, now: 5_000 }), 'reload');
  assert.equal(updateAction({ startedAt: 0, interacted: true, now: 5_000 }), 'bar');
  assert.equal(updateAction({ startedAt: 0, interacted: false, now: 60_000 }), 'bar');
});

function worker(cachedHeaders, freshHeaders) {
  const handlers = {}, messages = [];
  const hdr = o => ({ get: k => o[k.toLowerCase()] ?? null });
  const hit = cachedHeaders && { headers: hdr(cachedHeaders) };
  const cache = { match: async () => hit, put: async () => {}, addAll: async () => {} };
  const ctx = {
    self: { addEventListener: (k, fn) => { handlers[k] = fn; }, skipWaiting() {}, clients: { claim() {} },
      registration: { scope: 'https://app.test/' } },
    clients: { matchAll: async () => [{ postMessage: m => messages.push(m) }] },
    caches: { open: async () => cache, keys: async () => [], delete: async () => true },
    fetch: async () => ({ ok: true, headers: hdr(freshHeaders), clone() { return this; } }),
    location: { origin: 'https://app.test' }, URL,
  };
  vm.runInNewContext(readFileSync(new URL('../app/sw.js', import.meta.url), 'utf8'), ctx);
  return async () => {
    let waited;
    handlers.fetch({ request: { method: 'GET', url: 'https://app.test/app.js' }, respondWith() {}, waitUntil: p => { waited = p; } });
    await waited;
    return JSON.parse(JSON.stringify(messages));
  };
}

test('X2: the worker tells open pages when a refreshed app file differs from the cached one', async () => {
  assert.deepEqual(await worker({ etag: '"a"' }, { etag: '"b"' })(), [{ type: 'updated' }]);
  assert.deepEqual(await worker({ etag: '"a"' }, { etag: '"a"' })(), []);
  assert.deepEqual(await worker(null, { etag: '"a"' })(), [], 'first visit: nothing to announce');
  assert.deepEqual(await worker({ 'last-modified': 'x' }, { 'last-modified': 'y' })(), [{ type: 'updated' }]);
});
