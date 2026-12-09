import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fx } from './helpers.js';
import { parseScoreboard, parseSummary, phaseOf } from '../app/providers/espn.js';
import { detectChanges } from '../app/lib/alerts.js';
import { orderGroups } from '../app/lib/day.js';
import { statusLines } from '../app/views/matches.js';

// Real responses saved while Champions League matches were in play on 9 Dec 2026 (17:46 and 17:56 UTC).
const before = () => parseScoreboard(fx('scoreboard-uefa.champions-20261209-live-1746.json'), 'uefa.champions');
const after = () => parseScoreboard(fx('scoreboard-uefa.champions-20261209-live-1756.json'), 'uefa.champions');

test('live: in-play matches parse as live with the running clock and real scores', () => {
  const live = after().filter(m => m.state === 'in');
  assert.equal(live.length, 2);
  assert.ok(live.every(m => m.phase === 'live'));
  const slb = live.find(m => m.id === '401915282');
  assert.equal(slb.clock, "12'");
  assert.deepEqual([slb.home.short, slb.home.score, slb.away.short, slb.away.score], ['SLB', 0, 'SHK', 1]);
  assert.deepEqual(statusLines(slb), ["12'"]);
  assert.deepEqual(slb.events.map(e => [e.kind, e.minute, e.players[0]]), [['goal', "4'", 'Alisson Santana']]);
});

test('live: ESPN alternates FIRST_HALF and IN_PROGRESS for the same match; both are simply live', () => {
  assert.equal(phaseOf({ name: 'STATUS_FIRST_HALF', state: 'in' }), 'live');
  assert.equal(phaseOf({ name: 'STATUS_IN_PROGRESS', state: 'in' }), 'live');
});

test('live: live matches sort above scheduled ones', () => {
  const [group] = orderGroups([{ comp: { slug: 'uefa.champions', name: 'Champions League' }, matches: after() }]);
  const states = group.matches.map(m => m.state);
  assert.deepEqual(states.slice(0, 2), ['in', 'in']);
  assert.ok(states.slice(2).every(s => s === 'pre'));
});

test('live: the goal between the two refreshes is detected once, for the away side', () => {
  const { next } = detectChanges(new Map(), before());
  const { changes } = detectChanges(next, after());
  assert.deepEqual(changes.map(c => [c.kind, c.side, c.match.id]), [['goal', 'away', '401915282']]);
});

test('live: the match page summary while in play', () => {
  const d = parseSummary(fx('summary-uefa.champions-401915282-live.json'), 'uefa.champions');
  assert.equal(d.match.state, 'in'); assert.equal(d.match.phase, 'live'); assert.equal(d.match.clock, "11'");
  assert.deepEqual(d.events.map(e => e.kind), ['goal']);
  assert.ok(d.commentary.length >= 10);
  assert.equal(d.lineups.length, 2);
  assert.ok(d.plays.length > 0, 'play positions arrive during the match');
});

test('live: the suspended Rayo v Athletic was later abandoned; it shows as abandoned at 33\' with its score', () => {
  const m = parseScoreboard(fx('scoreboard-esp.1-20261209-abandoned.json'), 'esp.1').find(x => x.id === '401882849');
  assert.equal(m.phase, 'abandoned'); assert.equal(m.state, 'post'); assert.equal(m.status, 'ABN');
  assert.deepEqual([m.home.score, m.away.score], [0, 0]);
  assert.deepEqual(statusLines(m), ["Aband. 33'"]);
});

test('live: half time (STATUS_HALFTIME, still "in") shows HT, keeps polling, and is announced once', async () => {
  const { keepPolling } = await import('../app/lib/alerts.js');
  const ht = parseScoreboard(fx('scoreboard-uefa.champions-20261209-halftime.json'), 'uefa.champions').filter(m => m.state === 'in');
  assert.equal(ht.length, 2);
  assert.ok(ht.every(m => m.phase === 'halftime'));
  assert.deepEqual(ht.map(m => statusLines(m)), [['HT'], ['HT']]);
  assert.ok(ht.every(m => keepPolling(m)), 'half time keeps refreshing');
  const { next } = detectChanges(new Map(), parseScoreboard(fx('scoreboard-uefa.champions-20261209-live-1827.json'), 'uefa.champions'));
  const { changes } = detectChanges(next, parseScoreboard(fx('scoreboard-uefa.champions-20261209-halftime.json'), 'uefa.champions'));
  assert.deepEqual(changes.map(c => c.kind).sort(), ['half-time', 'half-time']);
});
