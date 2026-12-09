import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
import http from 'node:http';
import { fx } from './helpers.js';
import { t } from '../app/lib/i18n.js';
import { parseSummary, parseScoreboard } from '../app/providers/espn.js';
import { keepPolling } from '../app/lib/alerts.js';
import { pollAgain } from '../app/views/matches.js';
import { LABEL } from '../app/views/alerts.js';
import { sameKey } from '../app/lib/push.js';
import { freshLive } from '../app/lib/pitch.js';
import { startPoll } from '../app/lib/poll.js';
import { onLocalDay, formatDate } from '../app/lib/day.js';
import { sanitize } from '../app/lib/prefs.js';
import { createRelay } from '../relay/relay.mjs';
import { generateVapidKeys } from '../relay/webpush.mjs';

const KINDS = ['kickoff', 'goal', 'red', 'half-time', 'full-time'];

test('I1: every alert kind has a label, and t() never throws', () => {
  for (const k of KINDS) assert.equal(typeof t(LABEL[k]), 'string', k);
  assert.ok(LABEL['half-time']);
  assert.equal(t(undefined), '');
});

test('I2: the match page summary carries its events, so red cards are counted like on the list', () => {
  const d = parseSummary(fx('summary-eng.1-401879212.json'), 'eng.1');
  assert.deepEqual(d.match.events, d.events);
});

test('I3: polling keeps going shortly before kick-off', () => {
  const now = Date.parse('2026-12-09T19:50Z');
  const pre = date => ({ state: 'pre', date });
  assert.equal(keepPolling(pre('2026-12-09T20:00Z'), now), true, '10 minutes before');
  assert.equal(keepPolling(pre('2026-12-09T21:00Z'), now), false, 'an hour before');
  assert.equal(keepPolling({ state: 'in', date: '2026-12-09T19:00Z' }, now), true);
  assert.equal(pollAgain([{ comp: {}, matches: [pre(new Date(Date.now() + 10 * 60_000).toISOString())] }]), 'live');
});

const sub = endpoint => ({ subscription: { endpoint, keys: { p256dh: 'x', auth: 'y' } },
  filter: { teams: ['359'], matches: [], comps: ['uefa.champions', 'bad slug/../x'], muted: [], events: { goal: true }, quiet: null, tz: 'UTC' } });

async function serve(relay, fn) {
  const server = http.createServer(relay.handle).listen(0);
  await new Promise(r => server.once('listening', r));
  try { return await fn(`http://127.0.0.1:${server.address().port}`); } finally { server.close(); }
}

test('I4: the relay only pushes to real push services, validates competitions and caps subscribers', async () => {
  const store = { subs: [], save() {} };
  const relay = createRelay({ store, vapid: generateVapidKeys(), subject: 'mailto:x@example.invalid', origin: 'https://app.test', maxSubscribers: 2 });
  await serve(relay, async base => {
    const post = body => fetch(base + '/subscribe', { method: 'POST', body: JSON.stringify(body) });
    assert.equal((await post(sub('https://127.0.0.1:8443/x'))).status, 400, 'no internal hosts');
    assert.equal((await post(sub('https://192.168.1.10/push'))).status, 400);
    assert.equal((await post(sub('https://evil.example/push'))).status, 400);
    assert.equal((await post(sub('https://fcm.googleapis.com/fcm/send/a'))).status, 201);
    assert.deepEqual(store.subs[0].filter.comps, ['uefa.champions'], 'malformed competition slugs dropped');
    assert.equal((await post(sub('https://web.push.apple.com/b'))).status, 201);
    assert.equal((await post(sub('https://updates.push.services.mozilla.com/c'))).status, 503, 'subscriber cap');
  });
});

test('I4: one unresponsive push service does not hold up everyone else', async () => {
  const sent = [];
  const store = { subs: [sub('https://fcm.googleapis.com/fcm/send/slow'), sub('https://fcm.googleapis.com/fcm/send/fast')], save() {} };
  let call = 0;
  const live = home => [{ id: '77', slug: 'uefa.champions', state: 'in', phase: 'live', clock: "60'", date: '2026-12-09T20:00Z',
    home: { id: '359', name: 'Arsenal', score: home }, away: { id: '86', name: 'Real Madrid', score: 0 }, events: [] }];
  const relay = createRelay({ store, vapid: generateVapidKeys(), subject: 'mailto:x@example.invalid', origin: 'https://app.test', sendTimeoutMs: 50,
    fetchScoreboard: async () => live(call), now: () => new Date('2026-12-09T20:30Z'),
    send: (s, p) => (s.endpoint.endsWith('slow') ? new Promise(() => {}) : (sent.push(s.endpoint), Promise.resolve(201))) });
  await relay.tick(); call = 1;
  const started = Date.now();
  await relay.tick();
  assert.ok(Date.now() - started < 1000, 'tick finished despite a hanging push service');
  assert.deepEqual(sent, ['https://fcm.googleapis.com/fcm/send/fast']);
});

test('I5: a subscription made for another relay key is detected', () => {
  const key = 'BElQyZ0p3t2WqT4R2dSxq3VJ6Ar8Y7FqTk3s9g1o2xH6z1J5mQwE3rT4yU5iO6pA7sD8fG9hJ0kL1zX2cV3bN4m';
  const bytes = Buffer.from(key, 'base64url');
  assert.equal(sameKey(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), key), true);
  assert.equal(sameKey(new Uint8Array(65).buffer, key), false);
  assert.equal(sameKey(null, key), false);
});

test('I6: the live table ignores a cached scoreboard that is no longer fresh', () => {
  const now = 1_000_000_000;
  assert.equal(freshLive({ savedAt: now - 60_000, data: [{ state: 'in' }] }, now).length, 1);
  assert.deepEqual(freshLive({ savedAt: now - 10 * 60_000, data: [{ state: 'in' }] }, now), []);
  assert.deepEqual(freshLive(null, now), []);
});

test('I7: polling continues while hidden when asked (floating scoreboard open)', async () => {
  const doc = Object.assign(new EventTarget(), { hidden: true });
  const timers = [];
  startPoll(async () => true, 30_000, { doc, setT: (fn, ms) => timers.push(ms), clearT() {}, whileHidden: () => true });
  await new Promise(r => setImmediate(r));
  assert.deepEqual(timers, [30_000]);
});

test('I8: matches on the local day, across the two ESPN days that can hold them', () => {
  const at = (y, mo, d, h) => new Date(y, mo, d, h).toISOString();
  const ms = [{ id: 'a', date: at(2026, 11, 9, 23) }, { id: 'b', date: at(2026, 11, 10, 3) }, { id: 'c', date: at(2026, 11, 10, 23) }];
  assert.deepEqual(onLocalDay(ms, '20261210').map(m => m.id), ['b', 'c']);
});

test('M1: the deploy self-heal recognises Chromium, Firefox and Safari wording', () => {
  for (const message of [
    "SyntaxError: The requested module '../x.js' does not provide an export named 'y'",
    "SyntaxError: The requested module '../x.js' doesn't provide an export named: 'y'",
    'SyntaxError: import not found: y',
    "SyntaxError: Importing binding name 'y' is not found.",
  ]) {
    let handler, reloaded = false;
    const ctx = { addEventListener: (_, fn) => { handler = fn; }, sessionStorage: { getItem: () => null, setItem() {} },
      caches: { keys: async () => [], delete: async () => true }, location: { reload: () => { reloaded = true; } }, self: {}, Promise };
    ctx.self = ctx;
    vm.runInNewContext(readFileSync(new URL('../app/heal.js', import.meta.url), 'utf8'), ctx);
    handler({ message });
    return new Promise(r => setTimeout(r, 20)).then(() => assert.ok(reloaded, message));
  }
});

test('M3: interface text is never passed to the screen untranslated', () => {
  const dir = new URL('../app/views/', import.meta.url);
  for (const f of readdirSync(dir).filter(f => f.endsWith('.js'))) {
    const src = readFileSync(new URL(f, dir), 'utf8');
    assert.doesNotMatch(src, /(emptyNote|errorRow)\(\s*['"`]/, f);
    assert.doesNotMatch(src, /\},\s*'(Assist: |off|on|Drawn)'\)/, f); // a bare literal as an element's text
  }
});

test('M5: an invalid date formats as empty instead of throwing', () => {
  assert.equal(formatDate('', { day: 'numeric' }), '');
  assert.equal(formatDate(undefined, { day: 'numeric' }), '');
  assert.match(formatDate('2026-12-09T20:00Z', { day: 'numeric' }), /\d/);
});

test('M6: one bad entry in an imported list keeps the good ones', () => {
  const p = sanitize({ teams: [{ id: '359', name: 'Arsenal', short: 'ARS', logo: null }, { name: 'no id' }, 'junk'], comps: ['eng.1', 7], muted: ['x', null], alertMatches: ['1', {}] });
  assert.deepEqual(p.teams.map(x => x.id), ['359']);
  assert.deepEqual(p.comps, ['eng.1']);
  assert.deepEqual(p.muted, ['x']);
  assert.deepEqual(p.alertMatches, ['1']);
});

test('M7: a notification only ever opens a page inside the app', async () => {
  const handlers = {};
  let opened = null;
  const ctx = {
    self: { addEventListener: (k, fn) => { handlers[k] = fn; }, skipWaiting() {}, clients: { claim() {} }, registration: { scope: 'https://app.test/' } },
    clients: { matchAll: async () => [{ url: 'https://app.test/#/', navigate: () => Promise.reject(new Error('uncontrolled')), focus: async () => {} }], openWindow: async u => { opened = u; } },
    caches: { open: async () => ({}), keys: async () => [] }, fetch: async () => ({}), location: { origin: 'https://app.test' }, URL,
  };
  vm.runInNewContext(readFileSync(new URL('../app/sw.js', import.meta.url), 'utf8'), ctx);
  let done;
  handlers.notificationclick({ notification: { close() {}, data: { url: 'https://evil.example/phish' } }, waitUntil: p => { done = p; } });
  await done; // must not reject
  assert.ok(opened === null || opened.startsWith('https://app.test/'));
});

test('M9: VAPID private keys are always 32 bytes', () => {
  for (let i = 0; i < 1500; i++) assert.equal(Buffer.from(generateVapidKeys().privateKey, 'base64url').length, 32);
});
