import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEFAULTS } from '../app/lib/prefs.js';
import { scoreText } from '../app/lib/spoilers.js';
import { buildFilter, pushPayload, hidesScore } from '../app/lib/push.js';
import { comparable } from '../app/lib/search.js';
import { updateAction } from '../app/lib/update.js';
import { createRelay } from '../relay/relay.mjs';
import { generateVapidKeys } from '../relay/webpush.mjs';

const src = f => readFileSync(new URL('../app/' + f, import.meta.url), 'utf8');
const m = { id: '9', slug: 'eng.1', state: 'post', phase: 'ft', clock: "90'", date: '2026-12-09T20:00Z',
  home: { id: '359', name: 'Arsenal', short: 'ARS', score: 2 }, away: { id: '1', name: 'PSV', short: 'PSV', score: 1 }, events: [] };

test('R1: the split view has its own class, so headings with "split" keep the page width', () => {
  assert.doesNotMatch(src('styles/more.css'), /:has\(\.split\)/);
  assert.match(src('app.js'), /'split-view'/);
});

test('R2: score lines honour spoiler-free mode (head-to-head, catch-up strip)', () => {
  assert.equal(scoreText(m, { ...DEFAULTS }), 'ARS 2–1 PSV');
  assert.equal(scoreText(m, { ...DEFAULTS, spoilers: 'followed', teams: [{ id: '359' }] }), 'ARS • – • PSV');
  assert.doesNotMatch(src('views/teamparts.js'), /m\.home\.score\}–/);
});

test('R3: push alerts carry no score for matches spoiler-free mode hides', () => {
  const p = { ...DEFAULTS, spoilers: 'followed', teams: [{ id: '359', name: 'Arsenal' }] };
  const f = buildFilter(p, [], 'UTC');
  assert.equal(f.spoilers, 'followed');
  assert.equal(hidesScore(f, m), true);
  assert.equal(hidesScore({ ...f, spoilers: 'off' }, m), false);
  const title = pushPayload({ kind: 'goal', match: m }, 0, 'UTC', true).title;
  assert.doesNotMatch(title, /2–1/);
  assert.match(title, /Arsenal v PSV/);
  assert.match(pushPayload({ kind: 'goal', match: m }, 0).title, /2–1/);
});

test('R4: players are compared only from a domestic league page (search gives each player\'s league)', () => {
  assert.equal(comparable('eng.1'), true);
  assert.equal(comparable('ger.2'), true);
  assert.equal(comparable('uefa.champions'), false);
  assert.equal(comparable('eng.league_cup'), false);
});

test('R7: an update reloads by itself at most once per tab session', () => {
  assert.equal(updateAction({ startedAt: 0, interacted: false, now: 1000, reloadedBefore: true }), 'bar');
  assert.equal(updateAction({ startedAt: 0, interacted: false, now: 1000 }), 'reload');
});

test('R9: a cached older page without the My team tab cannot stop the app from starting', () => {
  assert.doesNotMatch(src('app.js'), /querySelector\('\[data-nav="my"\] svg'\)\.cloneNode/);
});

test('R13: what-if score boxes are full touch targets', () => {
  assert.match(src('styles/more.css'), /\.score-box \{[^}]*min-height: 44px/);
});

test('R10: the relay drops a subscriber whose digest push comes back gone, and sends digests in parallel', async () => {
  const subs = ['a', 'b'].map(k => ({ subscription: { endpoint: 'https://fcm.googleapis.com/fcm/send/' + k, keys: { p256dh: 'x', auth: 'y' } },
    filter: { teams: ['359'], players: [], matches: [], comps: ['eng.1'], muted: [], events: { digest: true }, quiet: null, tz: 'UTC' } }));
  const store = { subs, save() {} };
  const fixture = { ...m, state: 'pre', phase: 'scheduled', date: '2026-12-09T19:00Z', home: { ...m.home, score: null }, away: { ...m.away, score: null } };
  let slow = 0;
  const relay = createRelay({ store, vapid: generateVapidKeys(), subject: 'mailto:x@example.invalid', origin: 'https://app.test', sendTimeoutMs: 200,
    now: () => new Date('2026-12-09T09:30Z'), fetchScoreboard: async () => [fixture], fetchSummary: async () => null,
    send: async s => (s.endpoint.endsWith('a') ? 410 : (slow++, new Promise(r => setTimeout(() => r(201), 150)))) });
  const t0 = Date.now();
  await relay.tick();
  assert.deepEqual(store.subs.map(s => s.subscription.endpoint.slice(-1)), ['b']);
  assert.ok(Date.now() - t0 < 1000);
});
