import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fx } from './helpers.js';
import { parseSummary } from '../app/providers/espn.js';
import { chance, chanceTotals, upTo } from '../app/lib/pitch.js';
import { digestFor, PUSH_EVENTS } from '../app/lib/push.js';
import { DEFAULTS } from '../app/lib/prefs.js';

const shot = (x, y, extra = {}) => ({ team: 'home', x, y, outcome: 'on', minute: "10'", ...extra });

test('G5: chance quality rises closer to goal and more central; penalties are fixed', () => {
  const six = chance(shot(95, 50)), spot = chance(shot(89.5, 50)), edge = chance(shot(80, 50)), far = chance(shot(70, 50)), wide = chance(shot(95, 10));
  assert.ok(six > spot && spot > edge && edge > far, [six, spot, edge, far].join(' '));
  assert.ok(wide < six);
  assert.ok(six > 0.3 && six < 0.7 && far < 0.06);
  assert.equal(chance(shot(89.5, 50, { penalty: true })), 0.76);
});

test('G5: totals per team, one decimal', () => {
  const d = parseSummary(fx('summary-eng.1-401879212.json'), 'eng.1');
  const r = chanceTotals(d.shots);
  assert.ok(r.home > 0 && r.away > 0);
  assert.ok(r.home < d.shots.filter(s => s.team === 'home').length);
  assert.equal(Math.round(r.home * 10) / 10, r.home);
});

test('G5: penalty shots are marked in the summary', () => {
  const json = {
    header: { id: '1', competitions: [{ date: '2026-12-09T20:00Z', status: { type: { state: 'in', name: 'STATUS_FIRST_HALF' } },
      competitors: [{ homeAway: 'home', team: { id: '1', displayName: 'A' }, score: '1' }, { homeAway: 'away', team: { id: '2', displayName: 'B' }, score: '0' }] }] },
    commentary: [{ play: { type: { type: 'penalty---scored', text: 'Penalty - Scored' }, team: { displayName: 'A' }, fieldPositionX: 88.5, fieldPositionY: 50, clock: { displayValue: "10'", value: 600 }, participants: [] } }],
  };
  assert.equal(parseSummary(json, 'eng.1').shots[0].penalty, true);
});

test('G6: the match up to a minute: shots, plays, events and the score then', () => {
  const d = parseSummary(fx('summary-eng.1-401879212.json'), 'eng.1');
  const r = upTo(d, 45);
  assert.ok(r.shots.length < d.shots.length && r.shots.length > 0);
  assert.ok(r.plays.every(p => p.minute <= 45));
  assert.deepEqual(r.score, { home: 1, away: 1 }, "19' and 22' goals");
  assert.deepEqual(upTo(d, 120).score, { home: 2, away: 2 });
  assert.deepEqual(upTo(d, 0).score, { home: 0, away: 0 });
});

test('G11: one morning digest per local day with my teams\' fixtures, from 9:00 in my time zone', () => {
  assert.ok(PUSH_EVENTS.includes('digest'));
  assert.equal(DEFAULTS.pushEvents.digest, true);
  const f = { teams: ['359'], events: { digest: true }, quiet: null, tz: 'Asia/Jerusalem' };
  const ms = [{ id: '1', slug: 'eng.1', state: 'pre', date: '2026-12-09T17:30Z', home: { id: '359', name: 'Arsenal' }, away: { id: '1', name: 'X' } },
    { id: '2', slug: 'eng.1', state: 'pre', date: '2026-12-09T15:00Z', home: { id: '5', name: 'Y' }, away: { id: '6', name: 'Z' } }];
  const sent = new Map();
  assert.equal(digestFor('a', f, ms, new Date('2026-12-09T05:30Z'), sent), null, '7:30 in Jerusalem: too early');
  const p = digestFor('a', f, ms, new Date('2026-12-09T07:10Z'), sent);
  assert.match(p.title, /Today/);
  assert.match(p.body, /Arsenal v X 19:30/);
  assert.equal(digestFor('a', f, ms, new Date('2026-12-09T07:20Z'), sent), null, 'once a day');
  assert.equal(digestFor('b', { ...f, events: { digest: false } }, ms, new Date('2026-12-09T07:10Z'), sent), null);
  assert.equal(digestFor('c', { ...f, teams: ['77'] }, ms, new Date('2026-12-09T07:10Z'), sent), null, 'no fixtures, no digest');
});
