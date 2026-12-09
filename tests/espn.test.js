import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fx } from './helpers.js';
import {
  scoreboardUrl, standingsUrl, parseScoreboard, parseStandings, eventKind,
  parseSummary, parseStatistics, STAT_ROWS, phaseOf,
} from '../app/providers/espn.js';

test('scoreboardUrl always passes dates', () => {
  assert.equal(scoreboardUrl('eng.1', '20261209'),
    'https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/scoreboard?dates=20261209');
  assert.equal(standingsUrl('eng.1'), 'https://site.api.espn.com/apis/v2/sports/soccer/eng.1/standings');
});

test('parseScoreboard: finished UCL match with goals and cards', () => {
  const ms = parseScoreboard(fx('scoreboard-uefa.champions-20261208.json'), 'uefa.champions');
  assert.equal(ms.length, 9);
  const m = ms.find(x => x.id === '401915290');
  assert.equal(m.slug, 'uefa.champions');
  assert.equal(m.state, 'post'); assert.equal(m.status, 'FT'); assert.equal(m.date, '2026-12-08T17:45Z');
  assert.deepEqual(m.home, { id: '510', name: 'Viking FK', short: 'VFK', score: 3,
    logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/510.png' });
  assert.equal(m.away.short, 'FEY'); assert.equal(m.away.score, 2);
  assert.equal(m.events.length, 9);
  assert.deepEqual(m.events[0], { minute: "13'", kind: 'goal', teamId: '510', players: ['Kristoffer Askildsen'] });
  assert.equal(m.events.find(e => e.minute === "77'").kind, 'goal'); // "Goal - Header"
  assert.equal(m.events.filter(e => e.kind === 'yellow').length, 4);
});

test('parseScoreboard: penalties and red cards', () => {
  const ms = parseScoreboard(fx('scoreboard-uefa.champions-20261208.json'), 'uefa.champions');
  const gal = ms.find(x => x.id === '401915289');
  const pen = gal.events.find(e => e.minute === "25'");
  assert.equal(pen.kind, 'penalty'); assert.deepEqual(pen.players, ['Luka Jovic']);
  assert.equal(gal.events.filter(e => e.kind === 'red').length, 2);
  const vil = ms.find(x => x.id === '401915372');
  assert.ok(vil.events.some(e => e.kind === 'red' && e.players[0] === 'Júnior Almeida'));
});

test('parseScoreboard: scheduled match has no score', () => {
  const m = parseScoreboard(fx('scoreboard-eng.1.json'), 'eng.1').find(x => x.id === '401879206');
  assert.equal(m.state, 'pre'); assert.equal(m.status, 'Scheduled');
  assert.equal(m.home.short, 'FUL'); assert.equal(m.home.score, null); assert.equal(m.away.score, null);
});

test('parseScoreboard: postponed match shows status, no score', () => { // Review Focus 1
  const json = fx('scoreboard-uefa.champions-20261208.json');
  const ev = json.events[0];
  ev.status.type = { ...ev.status.type, name: 'STATUS_POSTPONED', state: 'post', completed: false, shortDetail: 'Postponed' };
  const m = parseScoreboard(json, 'uefa.champions')[0];
  assert.equal(m.status, 'Postponed'); assert.equal(m.home.score, null);
});

test('parseScoreboard: missing logo, details and odds never throw', () => { // Review Focus 2
  const json = fx('scoreboard-uefa.champions-20261208.json');
  const c = json.events[0].competitions[0];
  delete c.details; delete c.odds; delete c.competitors[0].team.logo;
  const m = parseScoreboard(json, 'uefa.champions')[0];
  assert.deepEqual(m.events, []); assert.equal(m.home.logo, null);
  assert.deepEqual(parseScoreboard({}, 'eng.1'), []);
});

test('eventKind maps ESPN type texts', () => {
  assert.equal(eventKind('Goal - Free-kick'), 'goal'); assert.equal(eventKind('Penalty - Scored'), 'penalty');
  assert.equal(eventKind('Own Goal'), 'own-goal'); assert.equal(eventKind('Yellow Card'), 'yellow');
  assert.equal(eventKind('Red Card'), 'red'); assert.equal(eventKind('Substitution'), 'sub');
  assert.equal(eventKind('Halftime'), null); assert.equal(eventKind('Start Delay'), null);
});

test('parseStandings: Premier League', () => {
  const rows = parseStandings(fx('standings-eng.1.json'));
  assert.equal(rows.length, 20);
  assert.deepEqual(rows[0], { rank: 1, teamId: '359', team: 'Arsenal', short: 'ARS',
    logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/359.png',
    played: 14, won: 9, drawn: 4, lost: 1, gf: 21, ga: 11, gd: '+10', points: 31,
    note: { kind: 'top', label: 'Champions League' } });
  assert.equal(rows[1].team, 'Manchester City'); assert.equal(rows[1].points, 27);
});

test('parseStandings: UCL league phase has the same shape', () => {
  const rows = parseStandings(fx('standings-uefa.champions.json'));
  assert.equal(rows.length, 36); assert.equal(rows[0].team, 'Barcelona'); assert.equal(rows[0].points, 15);
  assert.deepEqual(parseStandings({}), []);
});

test('parseSummary: Everton 2-2 Fulham', () => {
  const d = parseSummary(fx('summary-eng.1-401879212.json'), 'eng.1');
  assert.equal(d.match.id, '401879212'); assert.equal(d.match.state, 'post');
  assert.equal(d.match.home.short, 'EVE'); assert.equal(d.match.home.score, 2);
  assert.equal(d.match.away.short, 'FUL'); assert.equal(d.match.away.score, 2);
  assert.equal(d.match.home.logo, 'https://a.espncdn.com/i/teamlogos/soccer/500/368.png');
  const goals = d.events.filter(e => e.kind === 'goal');
  assert.deepEqual(goals.map(g => g.minute), ["19'", "22'", "68'", "82'"]);
  assert.deepEqual(goals[0].players, ['Thierno Barry']);
  assert.equal(d.events[0].kind, 'yellow'); assert.deepEqual(d.events[0].players, ['Calvin Bassey']);
  assert.ok(d.events.some(e => e.kind === 'sub'));
  assert.ok(!d.events.some(e => e.kind === null));
});

test('parseSummary: lineups', () => {
  const [home, away] = parseSummary(fx('summary-eng.1-401879212.json'), 'eng.1').lineups;
  assert.equal(home.team, 'Everton'); assert.equal(home.formation, '4-2-3-1');
  assert.equal(home.starters.length, 11); assert.equal(home.subs.length, 9);
  const { name, jersey, position, subbedIn, subbedOut } = home.starters[0];
  assert.deepEqual({ name, jersey, position, subbedIn, subbedOut }, { name: 'Jordan Pickford', jersey: '1', position: 'G', subbedIn: false, subbedOut: false });
  assert.equal(away.starters[0].name, 'Bernd Leno');
});

test('parseSummary: stats in STAT_ROWS order', () => {
  const { stats } = parseSummary(fx('summary-eng.1-401879212.json'), 'eng.1');
  assert.deepEqual(stats[0], { key: 'possessionPct', label: 'Possession', home: '48.8', away: '51.2' });
  assert.deepEqual(stats.find(s => s.key === 'wonCorners'), { key: 'wonCorners', label: 'Corners', home: '11', away: '5' });
  assert.deepEqual(stats.map(s => s.key), STAT_ROWS.map(r => r.key));
});

test('parseSummary: before lineups are announced', () => { // Review Focus 2
  const json = fx('summary-eng.1-401879212.json');
  delete json.rosters; delete json.keyEvents; delete json.boxscore;
  const d = parseSummary(json, 'eng.1');
  assert.deepEqual([d.lineups, d.events, d.stats], [[], [], []]);
});

test('parseStatistics: scorers and assists', () => {
  const { scorers, assists } = parseStatistics(fx('statistics-eng.1.json'));
  assert.equal(scorers.length, 50); assert.equal(assists.length, 50);
  const { id: sid, teamId: st, logo: sl, logoDark: sd, ...scorer } = scorers[0], { id: aid, teamId: at, logo: al, logoDark: ad, ...assister } = assists[0];
  assert.deepEqual(scorer, { rank: 1, name: 'Erling Haaland', team: 'MNC', matches: 14, value: 12 });
  assert.deepEqual(assister, { rank: 1, name: 'Declan Rice', team: 'ARS', matches: 13, value: 6 });
  assert.match(sid, /^\d+$/); assert.match(aid, /^\d+$/);
  assert.deepEqual(parseStatistics({}), { scorers: [], assists: [] });
});

test('F2: suspended match keeps its score and clock and is not full time', () => {
  const m = parseScoreboard(fx('scoreboard-esp.1-20261209.json'), 'esp.1').find(x => x.id === '401882849');
  assert.equal(m.phase, 'suspended');
  assert.equal(m.state, 'post');
  assert.equal(m.clock, "33'");
  assert.equal(m.date, '2026-12-09T19:00Z');
  assert.equal(m.home.short, 'RAY'); assert.equal(m.home.score, 0);
  assert.equal(m.away.short, 'ATH'); assert.equal(m.away.score, 0);
});

test('F2: phaseOf maps ESPN status names, never treating post + not completed as full time', () => {
  const p = (name, state, completed = false) => phaseOf({ name, state, completed });
  assert.equal(p('STATUS_SCHEDULED', 'pre'), 'scheduled');
  assert.equal(p('STATUS_FIRST_HALF', 'in'), 'live');
  assert.equal(p('STATUS_SECOND_HALF', 'in'), 'live');
  assert.equal(p('STATUS_IN_PROGRESS', 'in'), 'live');
  assert.equal(p('STATUS_HALFTIME', 'in'), 'halftime');
  assert.equal(p('STATUS_FULL_TIME', 'post', true), 'ft');
  assert.equal(p('STATUS_FINAL', 'post', true), 'ft');
  assert.equal(p('STATUS_FINAL_AET', 'post', true), 'aet');
  assert.equal(p('STATUS_FINAL_PEN', 'post', true), 'pens');
  assert.equal(p('STATUS_POSTPONED', 'post'), 'postponed');
  assert.equal(p('STATUS_SUSPENDED', 'post'), 'suspended');
  assert.equal(p('STATUS_ABANDONED', 'post'), 'abandoned');
  assert.equal(p('STATUS_CANCELED', 'post'), 'cancelled');
  assert.equal(p('STATUS_DELAYED', 'pre'), 'delayed');
  // Unknown names fall back on state; post without completed is never full time.
  assert.equal(p('STATUS_SOMETHING_NEW', 'in'), 'live');
  assert.equal(p('STATUS_SOMETHING_NEW', 'pre'), 'scheduled');
  assert.equal(p('STATUS_SOMETHING_NEW', 'post', true), 'ft');
  assert.equal(p('STATUS_SOMETHING_NEW', 'post', false), 'other');
  assert.equal(phaseOf(undefined), 'scheduled');
});

test('F2: known fixtures get the right phase', () => {
  const ucl = parseScoreboard(fx('scoreboard-uefa.champions-20261208.json'), 'uefa.champions');
  assert.ok(ucl.every(m => m.phase === 'ft'));
  assert.equal(parseScoreboard(fx('scoreboard-eng.1.json'), 'eng.1')[0].phase, 'scheduled');
  assert.equal(parseSummary(fx('summary-eng.1-401879212.json'), 'eng.1').match.phase, 'ft');
});

test('F2: unknown post-but-not-completed status shows no invented score', () => {
  const json = fx('scoreboard-uefa.champions-20261208.json');
  json.events[0].status.type = { name: 'STATUS_SOMETHING_NEW', state: 'post', completed: false, shortDetail: 'Odd' };
  const m = parseScoreboard(json, 'uefa.champions')[0];
  assert.equal(m.phase, 'other'); assert.equal(m.status, 'Odd'); assert.equal(m.home.score, null);
});

test('A3: parseCalendar gives match days for leagues, nothing for round-based calendars', async () => {
  const { parseCalendar } = await import('../app/providers/espn.js');
  const days = parseCalendar(fx('scoreboard-eng.1.json'));
  assert.equal(days.length, 83); assert.equal(days[0], '20260821'); assert.equal(days.at(-1), '20270530');
  assert.deepEqual(parseCalendar(fx('scoreboard-uefa.champions.json')), []);
  assert.deepEqual(parseCalendar({}), []);
});
