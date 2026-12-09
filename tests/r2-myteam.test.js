import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fx } from './helpers.js';
import { parseStandings, parseTeamSchedule, parseRoster } from '../app/providers/espn.js';
import { sanitize, DEFAULTS, toggleTeam, setPrimary, primaryTeam } from '../app/lib/prefs.js';
import { tableSlice, zoneGaps, seasonSummary, countdown, nextAndLast, mainLeague, tableSlugs, topBy } from '../app/lib/team.js';
import { parseRoute, href } from '../app/lib/router.js';

const ARS = { id: '359', name: 'Arsenal', short: 'ARS', logo: null };
const CHE = { id: '363', name: 'Chelsea', short: 'CHE', logo: null };

test('T2: the first followed team becomes "my team"; a primary can be set and is cleared on unfollow', () => {
  assert.equal(DEFAULTS.primary, '');
  let p = toggleTeam(sanitize(null), ARS);
  assert.equal(p.primary, '359');
  p = toggleTeam(p, CHE);
  assert.equal(p.primary, '359', 'a second team does not take over');
  p = setPrimary(p, CHE);
  assert.equal(p.primary, '363');
  assert.equal(primaryTeam(p).name, 'Chelsea');
  p = toggleTeam(p, CHE);
  assert.equal(p.primary, '', 'unfollowing my team clears it');
  assert.equal(primaryTeam(p), null);
  p = setPrimary(sanitize(null), CHE);
  assert.deepEqual(p.teams.map(x => x.id), ['363'], 'making a team mine also follows it');
  assert.equal(sanitize({ primary: 7 }).primary, '');
  assert.equal(sanitize({ teams: [ARS, CHE], primary: '999' }).primary, '', 'a primary that is not followed is dropped');
  assert.equal(sanitize({ teams: [ARS], primary: '999' }).primary, '359', 'with one followed team left, it becomes mine (P6)');
});

test('T1: the hub has its own route', () => {
  assert.deepEqual(parseRoute('#/my'), { name: 'my' });
  assert.equal(href.my(), '#/my');
});

const rows = () => parseStandings(fx('standings-eng.1.json'));
const zoneOf = r => r.note;

test('T7: five rows around the team, clamped at the ends', () => {
  assert.deepEqual(tableSlice(rows(), '359').map(r => r.rank), [1, 2, 3, 4, 5]);
  assert.deepEqual(tableSlice(rows(), '370').map(r => r.rank), [14, 15, 16, 17, 18]);
  assert.deepEqual(tableSlice(rows(), '384').map(r => r.rank), [16, 17, 18, 19, 20]);
  assert.deepEqual(tableSlice(rows(), 'nope'), []);
});

test('T7: gaps to the next zone above and below', () => {
  assert.deepEqual(zoneGaps(rows(), '359', zoneOf), { above: null, below: { place: 'Europa League', rank: 5, points: 8 } });
  assert.deepEqual(zoneGaps(rows(), '337', zoneOf), { above: { place: 'Europa League', rank: 5, points: 1 }, below: { place: 'Relegation', rank: 18, points: 10 } });
  assert.deepEqual(zoneGaps(rows(), '366', zoneOf), { above: { place: null, rank: 17, points: 0 }, below: null });
});

const ars = () => parseTeamSchedule(fx('team-all-359-schedule.json')).matches;

test('T4: season at a glance from the results (friendlies left out)', () => {
  const s = seasonSummary(ars(), '359');
  assert.deepEqual([s.played, s.won, s.drawn, s.lost, s.gf, s.ga, s.cleanSheets], [22, 14, 7, 1, 38, 18, 10]);
  assert.deepEqual(s.home, { won: 7, drawn: 2, lost: 0 });
  assert.deepEqual(s.away, { won: 7, drawn: 5, lost: 1 });
  assert.deepEqual(s.streak, { result: 'D', n: 5 });
  assert.equal(s.unbeaten, 14);
  assert.equal(s.biggestWin.away.short, 'LILL');
  assert.equal(seasonSummary([], '359').played, 0);
});

test('T1: next and last match, main league, competitions with tables', () => {
  const { next, last } = nextAndLast(ars());
  assert.equal(next, null);
  assert.equal(last.date.slice(0, 10), '2026-12-06');
  const fixtures = parseTeamSchedule(fx('team-all-359-fixtures.json')).matches;
  assert.ok(nextAndLast([...ars(), ...fixtures]).next.date > '2026-12-06');
  assert.equal(mainLeague(ars()), 'eng.1');
  assert.deepEqual(tableSlugs(ars()), ['eng.1', 'uefa.champions', 'eng.league_cup', 'eng.charity']);
});

test('T1: countdown text', () => {
  const now = Date.parse('2026-12-09T12:00Z');
  assert.equal(countdown('2026-12-09T12:25Z', now), '25 min');
  assert.equal(countdown('2026-12-09T15:05Z', now), '3 h 5 min');
  assert.equal(countdown('2026-12-12T17:30Z', now), '3 d 5 h');
  assert.equal(countdown('2026-12-09T11:00Z', now), '');
});

test('T1/T6: squad season stats, and the top scorer', () => {
  const { players } = parseRoster(fx('team-eng.1-359-roster.json'));
  const kai = players.find(p => p.id === '231182');
  assert.deepEqual([kai.stats.totalGoals, kai.stats.goalAssists, kai.stats.appearances], [4, 1, 14]);
  assert.equal(players.filter(p => p.stats).length, 24);
  assert.equal(topBy(players, 'totalGoals').name, 'Kai Havertz');
  assert.equal(topBy([], 'totalGoals'), null);
});
