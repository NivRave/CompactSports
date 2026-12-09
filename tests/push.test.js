import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectChanges } from '../app/lib/alerts.js';
import { buildFilter, shouldNotify, pushPayload, liveFollowed } from '../app/lib/push.js';
import { DEFAULTS } from '../app/lib/prefs.js';

const m = (over = {}) => ({
  id: '77', slug: 'uefa.champions', state: 'in', phase: 'live', clock: "67'", comp: 'UEFA Champions League',
  home: { id: '359', name: 'Arsenal', short: 'ARS', score: 1 }, away: { id: '86', name: 'Real Madrid', short: 'RMA', score: 0 }, events: [], ...over,
});

test('D1: half time is detected between refreshes', () => {
  const { next } = detectChanges(new Map(), [m()]);
  const r = detectChanges(next, [m({ phase: 'halftime', clock: "45'+2'" })]);
  assert.deepEqual(r.changes.map(c => c.kind), ['half-time']);
});

test('D1: the filter sent to the relay is built from the device settings', () => {
  const p = { ...DEFAULTS, teams: [{ id: '359', name: 'Arsenal' }], alertMatches: ['77'], muted: ['eng.1'], hidden: ['ita.1'],
    pushEvents: { kickoff: false, goal: true, red: true, 'half-time': false, 'full-time': true }, quietFrom: '23:00', quietTo: '07:00' };
  const f = buildFilter(p, [{ slug: 'eng.1' }, { slug: 'ita.1' }, { slug: 'uefa.champions' }], 'Asia/Jerusalem');
  assert.deepEqual(f, {
    teams: ['359'], players: [], matches: ['77'], comps: ['eng.1', 'uefa.champions'], muted: ['eng.1'],
    events: { kickoff: false, goal: true, red: true, 'half-time': false, 'full-time': true },
    spoilers: 'off', quiet: { from: '23:00', to: '07:00' }, tz: 'Asia/Jerusalem',
  });
  assert.equal(buildFilter({ ...p, quietFrom: '', quietTo: '' }, [], 'UTC').quiet, null);
});

const filter = (over = {}) => ({ teams: ['359'], matches: [], comps: ['uefa.champions'], muted: [], events: { kickoff: true, goal: true, red: true, 'half-time': true, 'full-time': true }, quiet: null, tz: 'UTC', ...over });
const at = iso => new Date(iso);

test('D1: followed team or followed match, event type switched on', () => {
  assert.equal(shouldNotify({ kind: 'goal', match: m() }, filter(), at('2026-12-09T20:30Z')), true);
  assert.equal(shouldNotify({ kind: 'goal', match: m() }, filter({ teams: [] }), at('2026-12-09T20:30Z')), false, 'not followed');
  assert.equal(shouldNotify({ kind: 'goal', match: m() }, filter({ teams: [], matches: ['77'] }), at('2026-12-09T20:30Z')), true, 'bell on the match');
  assert.equal(shouldNotify({ kind: 'kickoff', match: m() }, filter({ events: { ...filter().events, kickoff: false } }), at('2026-12-09T20:30Z')), false);
});

test('D1: a muted competition is silent unless the match itself is followed', () => {
  assert.equal(shouldNotify({ kind: 'goal', match: m() }, filter({ muted: ['uefa.champions'] }), at('2026-12-09T20:30Z')), false);
  assert.equal(shouldNotify({ kind: 'goal', match: m() }, filter({ muted: ['uefa.champions'], matches: ['77'] }), at('2026-12-09T20:30Z')), true);
});

test('D1: quiet hours in the subscriber time zone, across midnight', () => {
  const f = filter({ quiet: { from: '23:00', to: '07:00' }, tz: 'Asia/Jerusalem' }); // UTC+2 in December
  assert.equal(shouldNotify({ kind: 'goal', match: m() }, f, at('2026-12-09T21:30Z')), false, '23:30 local');
  assert.equal(shouldNotify({ kind: 'goal', match: m() }, f, at('2026-12-10T04:59Z')), false, '06:59 local');
  assert.equal(shouldNotify({ kind: 'goal', match: m() }, f, at('2026-12-10T05:00Z')), true, '07:00 local');
  assert.equal(shouldNotify({ kind: 'goal', match: m() }, f, at('2026-12-09T20:59Z')), true, '22:59 local');
  const day = filter({ quiet: { from: '09:00', to: '17:00' }, tz: 'UTC' });
  assert.equal(shouldNotify({ kind: 'goal', match: m() }, day, at('2026-12-09T12:00Z')), false);
  assert.equal(shouldNotify({ kind: 'goal', match: m() }, day, at('2026-12-09T18:00Z')), true);
});

test('D1/D2: push payload and the live count for the badge', () => {
  assert.deepEqual(pushPayload({ kind: 'goal', match: m() }, 2), {
    title: 'Goal · Arsenal 1–0 Real Madrid', body: "67' · UEFA Champions League", url: '#/match/uefa.champions/77', tag: 'match-77', liveCount: 2,
  });
  assert.equal(pushPayload({ kind: 'full-time', match: m({ state: 'post', phase: 'ft' }) }, 0).title, 'Full time · Arsenal 1–0 Real Madrid');
  assert.equal(liveFollowed([m(), m({ id: '2', home: { id: '9' }, away: { id: '8' } }), m({ id: '3', state: 'post' })], ['359']), 1);
});
