import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fx } from './helpers.js';
import { parseSummary, parseScoreboard, parseTeamSchedule, parseRoster } from '../app/providers/espn.js';
import { parseRoute, href } from '../app/lib/router.js';

test('B1: form for both teams, oldest first', () => {
  const { form } = parseSummary(fx('summary-uefa.champions-401915290.json'), 'uefa.champions');
  assert.deepEqual(form.map(f => f.teamId), ['510', '142']);
  assert.deepEqual(form[0].results.map(r => r.result), ['W', 'L', 'L', 'W', 'W']);
  assert.deepEqual(form[0].results[0], { result: 'W', score: '5-1', opponent: 'KFUM Oslo', home: true, date: '2026-11-08T16:00Z', comp: 'Norwegian Eliteserien' });
  assert.equal(form[1].results[3].result, 'D');
  assert.equal(parseSummary(fx('summary-eng.1-401879206.json'), 'eng.1').form.length, 2, 'present before kickoff');
});

test('B1: venue with city; missing venue is null', () => {
  assert.deepEqual(parseSummary(fx('summary-uefa.champions-401915290.json'), 'uefa.champions').venue, { name: 'Viking Stadion', city: 'Stavanger' });
  assert.deepEqual(parseSummary(fx('summary-eng.1-401879206.json'), 'eng.1').venue, { name: 'Craven Cottage', city: 'London' });
  const json = fx('summary-eng.1-401879206.json'); delete json.gameInfo;
  const d = parseSummary(json, 'eng.1');
  assert.equal(d.venue, null); assert.deepEqual(d.form.length, 2);
  delete json.lastFiveGames; assert.deepEqual(parseSummary(json, 'eng.1').form, []);
});

test('B5: commentary newest first; empty before kickoff', () => {
  const { commentary } = parseSummary(fx('summary-uefa.champions-401915290.json'), 'uefa.champions');
  assert.equal(commentary.length, 135);
  assert.deepEqual(commentary[0], { minute: '', text: 'Match ends, Viking 3, Feyenoord 2.' });
  assert.equal(commentary.at(-1).text, 'Lineups are announced and players are warming up.');
  assert.deepEqual(parseSummary(fx('summary-eng.1-401879206.json'), 'eng.1').commentary, []);
});

test('B1: knockout legs and aggregate from the scoreboard', () => {
  const first = parseScoreboard(fx('scoreboard-uefa.champions-20260311.json'), 'uefa.champions').find(m => m.id === '401862578');
  assert.deepEqual(first.ko, { round: 'Round of 16', leg: '1st Leg', aggregate: null, note: '1st Leg' });
  const second = parseScoreboard(fx('scoreboard-uefa.champions-20260317.json'), 'uefa.champions').find(m => m.home.short === 'ARS');
  assert.deepEqual(second.ko, { round: 'Round of 16', leg: '2nd Leg', aggregate: [3, 1], note: '2nd Leg - Arsenal advance 3-1 on aggregate' });
  assert.equal(parseScoreboard(fx('scoreboard-uefa.champions-20261208.json'), 'uefa.champions')[0].ko, null, 'league phase has no legs');
});

test('B6: team schedule across competitions, scores given as objects', () => {
  const { team, matches } = parseTeamSchedule(fx('team-all-359-schedule.json'));
  assert.deepEqual(team, { id: '359', name: 'Arsenal', short: 'ARS', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/359.png',
    logoDark: 'https://a.espncdn.com/i/teamlogos/soccer/500-dark/359.png', color: '#e20520', altColor: null,
    standing: '1st in English Premier League', record: '9-4-1' });
  assert.equal(matches.length, 26);
  const m = matches.find(x => x.id === '401879209');
  assert.equal(m.slug, 'eng.1'); assert.equal(m.comp, 'English Premier League'); assert.equal(m.phase, 'ft');
  assert.equal(m.home.short, 'TOT'); assert.equal(m.home.score, 1); assert.equal(m.away.score, 1);
  assert.ok(new Set(matches.map(x => x.slug)).has('eng.league_cup'));
  const fixtures = parseTeamSchedule(fx('team-all-359-fixtures.json')).matches;
  assert.equal(fixtures.length, 28);
  assert.equal(fixtures[0].home.short, 'ARS'); assert.equal(fixtures[0].home.score, null); assert.equal(fixtures[0].phase, 'scheduled');
  assert.deepEqual(parseTeamSchedule({}), { team: null, matches: [], season: null });
});

test('B6 + X1: squad by position, and no coach (the ESPN coach field is stale)', () => {
  const r = parseRoster(fx('team-eng.1-359-roster.json'));
  const { players } = r;
  assert.equal('coach' in r, false);
  assert.equal(players.length, 33);
  const raya = players.find(p => p.jersey === '1');
  assert.equal(raya.name, 'David Raya'); assert.equal(raya.position, 'G'); assert.equal(typeof raya.age, 'number');
  assert.ok(players.every(p => ['G', 'D', 'M', 'F', ''].includes(p.position)));
  assert.ok(players.every(p => p.injury === null || typeof p.injury === 'string'));
  assert.deepEqual(parseRoster({}).players, []);
});

test('B6: team routes; match and team routes accept any well-formed slug', () => {
  assert.deepEqual(parseRoute('#/team/eng.1/359'), { name: 'team', slug: 'eng.1', id: '359', tab: 'matches' });
  assert.deepEqual(parseRoute('#/team/eng.1/359/squad'), { name: 'team', slug: 'eng.1', id: '359', tab: 'squad' });
  assert.deepEqual(parseRoute('#/match/eng.league_cup/401'), { name: 'match', slug: 'eng.league_cup', id: '401', tab: 'events' });
  assert.deepEqual(parseRoute('#/match/eng.1/401/commentary'), { name: 'match', slug: 'eng.1', id: '401', tab: 'commentary' });
  assert.deepEqual(parseRoute('#/team/<x>/1'), { name: 'notfound' });
  assert.equal(href.team('eng.1', '359'), '#/team/eng.1/359');
  assert.equal(href.team('eng.1', '359', 'squad'), '#/team/eng.1/359/squad');
});

test('B1: ordinal table positions', async () => {
  const { ordinal } = await import('../app/views/match.js');
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101, 111].map(ordinal),
    ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '101st', '111th']);
});

test('B6: team form from the team point of view, oldest first', async () => {
  const { teamForm } = await import('../app/views/team.js');
  const form = teamForm(parseTeamSchedule(fx('team-all-359-schedule.json')).matches, '359');
  assert.equal(form.length, 5);
  assert.deepEqual(form.at(-1), { result: 'D', score: '1-1', opponent: 'Tottenham Hotspur', home: false, date: '2026-12-06T16:30Z', comp: 'English Premier League' });
  assert.ok(form.every((r, i) => i === 0 || form[i - 1].date <= r.date));
});

test('B6: an empty all-competition schedule falls back to the competition schedule', async () => {
  const { fetchTeamSchedule } = await import('../app/providers/espn.js');
  const asked = [];
  const real = globalThis.fetch;
  globalThis.fetch = async url => {
    asked.push(url);
    const body = url.includes('/all/') ? { team: { id: '132' }, events: [] } : fx('team-all-359-schedule.json');
    return { ok: true, json: async () => body };
  };
  try {
    const r = await fetchTeamSchedule('132', false, 'ger.1');
    assert.equal(asked.length, 2);
    assert.match(asked[1], /\/ger\.1\/teams\/132\/schedule$/);
    assert.equal(r.matches.length, 26);
  } finally { globalThis.fetch = real; }
});
