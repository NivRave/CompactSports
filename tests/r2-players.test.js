import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fx } from './helpers.js';
import { parseSummary } from '../app/providers/espn.js';
import { sanitize, DEFAULTS, togglePlayer, isFollowedPlayer } from '../app/lib/prefs.js';
import { scorer, kickoffMoves } from '../app/lib/alerts.js';
import { buildFilter, shouldNotify, preMatchChanges, PUSH_EVENTS, pushPayload } from '../app/lib/push.js';
import { recapLines } from '../app/lib/share.js';
import { createRelay } from '../relay/relay.mjs';
import { generateVapidKeys } from '../relay/webpush.mjs';

const SAKA = { id: '280555', name: 'Bukayo Saka', slug: 'eng.1' };

test('T13: follow players on this device', () => {
  assert.deepEqual(DEFAULTS.players, []);
  let p = togglePlayer(sanitize(null), SAKA);
  assert.equal(isFollowedPlayer(p, '280555'), true);
  assert.deepEqual(sanitize(p).players, [SAKA]);
  p = togglePlayer(p, SAKA);
  assert.deepEqual(p.players, []);
  assert.deepEqual(sanitize({ players: [{ id: 'x' }, SAKA, 'junk'] }).players, [SAKA]);
});

const goal = (side, name) => ({ id: '9', slug: 'eng.1', state: 'in', clock: "55'", home: { id: '1', name: 'A', score: 1 }, away: { id: '2', name: 'B', score: 0 },
  events: [{ kind: 'goal', minute: "55'", teamId: side === 'home' ? '1' : '2', players: [name] }] });

test('T13: the scorer of a goal, and push alerts for a followed player\'s goals', () => {
  assert.equal(scorer(goal('home', 'Bukayo Saka'), 'home'), 'Bukayo Saka');
  assert.equal(scorer(goal('home', 'X'), 'away'), null);
  const p = { ...DEFAULTS, players: [SAKA], pushEvents: { ...DEFAULTS.pushEvents } };
  const f = buildFilter(p, [], 'UTC');
  assert.deepEqual(f.players, ['Bukayo Saka']);
  const now = new Date('2026-12-09T20:00Z');
  assert.equal(shouldNotify({ kind: 'goal', side: 'home', match: goal('home', 'Bukayo Saka') }, f, now), true, 'team not followed, but the player is');
  assert.equal(shouldNotify({ kind: 'goal', side: 'home', match: goal('home', 'Someone Else') }, f, now), false);
});

test('T14: kick-off time changes of followed teams\' fixtures are spotted against the saved times', () => {
  const m = (id, date, home = '359') => ({ id, date, state: 'pre', home: { id: home, name: 'Arsenal' }, away: { id: '1', name: 'X' } });
  const first = kickoffMoves({}, [m('a', '2026-12-13T15:00Z')], ['359']);
  assert.deepEqual(first.moves, [], 'nothing saved yet: a baseline');
  const r = kickoffMoves(first.next, [m('a', '2026-12-13T17:30Z'), m('b', '2026-12-14T15:00Z', '7')], ['359']);
  assert.deepEqual(r.moves.map(x => [x.match.id, x.from, x.to]), [['a', '2026-12-13T15:00Z', '2026-12-13T17:30Z']]);
  assert.deepEqual(Object.keys(r.next), ['a'], 'only followed teams\' fixtures are kept');
});

test('T14: relay pre-match alerts: one hour to kick-off, and kick-off moved', () => {
  assert.ok(['lineups', 'hour', 'moved'].every(k => PUSH_EVENTS.includes(k)));
  assert.equal(typeof DEFAULTS.pushEvents.lineups, 'boolean');
  const now = new Date('2026-12-09T19:00Z');
  const m = (id, date) => ({ id, date, state: 'pre', slug: 'eng.1', home: { id: '359', name: 'Arsenal', score: null }, away: { id: '1', name: 'X', score: null } });
  const sent = new Set();
  const r = preMatchChanges({ b: '2026-12-09T21:00Z' }, [m('a', '2026-12-09T20:00Z'), m('b', '2026-12-09T21:30Z'), m('c', '2026-12-09T23:00Z')], now, sent);
  assert.deepEqual(r.changes.map(c => [c.kind, c.match.id]).sort(), [['hour', 'a'], ['moved', 'b']]);
  assert.equal(preMatchChanges(r.dates, [m('a', '2026-12-09T20:00Z')], now, sent).changes.length, 0, 'each only once');
  assert.match(pushPayload({ kind: 'moved', match: m('b', '2026-12-09T21:30Z') }, 0).title, /Kick-off moved/);
});

test('T14: the relay announces lineups once for a followed team\'s match that starts within 75 minutes', async () => {
  const sent = [];
  const sub = { subscription: { endpoint: 'https://fcm.googleapis.com/fcm/send/a', keys: { p256dh: 'x', auth: 'y' } },
    filter: { teams: ['359'], matches: [], comps: ['eng.1'], muted: [], players: [], events: { lineups: true }, quiet: null, tz: 'UTC' } };
  const match = { id: '77', slug: 'eng.1', state: 'pre', date: '2026-12-09T20:00Z', home: { id: '359', name: 'Arsenal', score: null }, away: { id: '1', name: 'X', score: null }, events: [] };
  let summaries = 0;
  const relay = createRelay({ store: { subs: [sub], save() {} }, vapid: generateVapidKeys(), subject: 'mailto:x@example.invalid', origin: 'https://app.test',
    now: () => new Date('2026-12-09T19:00Z'), fetchScoreboard: async () => [match],
    fetchSummary: async () => { summaries++; return { lineups: [{ starters: [1] }, { starters: [1] }] }; },
    send: async (s, p) => { sent.push(p.title); return 201; } });
  await relay.tick(); await relay.tick();
  assert.deepEqual(sent.filter(x => /Lineups/.test(x)).length, 1);
  assert.equal(summaries, 1, 'no more summary requests once announced');
});

test('T15: recap lines from a finished match: scorers per side and key stats', () => {
  const d = parseSummary(fx('summary-eng.1-401879212.json'), 'eng.1');
  const r = recapLines(d);
  const goals = d.events.filter(e => ['goal', 'penalty', 'own-goal'].includes(e.kind));
  assert.equal(r.home.length + r.away.length, goals.length);
  assert.ok(r.stats.length >= 2 && r.stats.length <= 4);
  assert.ok(r.stats.every(s => s.length === 3));
});
