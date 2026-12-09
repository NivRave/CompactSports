import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fx } from './helpers.js';
import {
  scoreboardUrl, standingsUrl, parseScoreboard, parseStandings, eventKind,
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
    played: 14, won: 9, drawn: 4, lost: 1, gf: 21, ga: 11, gd: '+10', points: 31 });
  assert.equal(rows[1].team, 'Manchester City'); assert.equal(rows[1].points, 27);
});

test('parseStandings: UCL league phase has the same shape', () => {
  const rows = parseStandings(fx('standings-uefa.champions.json'));
  assert.equal(rows.length, 36); assert.equal(rows[0].team, 'Barcelona'); assert.equal(rows[0].points, 15);
  assert.deepEqual(parseStandings({}), []);
});
