import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fx } from './helpers.js';
import { parseSummary, parseStandings, parseSeasons, shotOutcome } from '../app/providers/espn.js';
import { pitchRows, liveTable } from '../app/lib/pitch.js';

const viking = () => parseSummary(fx('summary-uefa.champions-401915290.json'), 'uefa.champions');

test('B3: shots per team with normalised coordinates and outcomes', () => {
  const { shots } = viking();
  const count = (team, outcome) => shots.filter(s => s.team === team && (!outcome || s.outcome === outcome)).length;
  assert.equal(count('home'), 22); assert.equal(count('away'), 21);
  assert.deepEqual(['goal', 'on', 'off', 'blocked'].map(o => count('home', o)), [3, 4, 10, 5]);
  assert.deepEqual(['goal', 'on', 'off', 'blocked'].map(o => count('away', o)), [2, 3, 7, 9]);
  assert.deepEqual(shots.find(s => s.outcome === 'goal'), { team: 'home', x: 82.7, y: 62.6, outcome: 'goal', minute: "13'", player: 'Kristoffer Askildsen' });
  assert.ok(shots.every(s => s.x >= 0 && s.x <= 100 && s.y >= 0 && s.y <= 100));
});

test('B3: shot outcome classification; non-shots ignored', () => {
  assert.deepEqual(['Goal', 'Goal - Header', 'Penalty - Scored', 'Shot On Target', 'Penalty - Saved', 'Shot Off Target', 'Penalty - Missed', 'Shot Blocked', 'Own Goal', 'Foul', 'Corner Awarded'].map(shotOutcome),
    ['goal', 'goal', 'goal', 'on', 'on', 'off', 'off', 'blocked', null, null, null]);
});

test('B3: no commentary or no coordinates gives no shots, never an error', () => {
  const json = fx('summary-uefa.champions-401915290.json');
  for (const c of json.commentary) if (c.play) delete c.play.fieldPositionX;
  assert.deepEqual(parseSummary(json, 'uefa.champions').shots, []);
  assert.deepEqual(parseSummary(fx('summary-eng.1-401879206.json'), 'eng.1').shots, []);
});

test('B2: player match stats on lineup players', () => {
  const gk = viking().lineups[0].starters.find(p => p.position === 'G');
  assert.equal(gk.name, 'Arild Østbø');
  assert.equal(gk.stats.saves, '3'); assert.equal(gk.stats.goalsConceded, '2');
  assert.equal(gk.place, 1);
});

test('B2: pitch rows from formation and positions (4-3-3, 4-2-3-1)', () => {
  const pos = rows => rows.map(r => r.map(p => p.position));
  assert.deepEqual(pos(pitchRows(viking().lineups[0])), [['G'], ['LB', 'CD-L', 'CD-R', 'RB'], ['LM', 'CM', 'RM'], ['LF', 'F', 'RF']]);
  const eve = parseSummary(fx('summary-eng.1-401879212.json'), 'eng.1').lineups[0];
  assert.deepEqual(pos(pitchRows(eve)), [['G'], ['LB', 'CD-L', 'CD-R', 'RB'], ['LM', 'RM'], ['AM-L', 'AM', 'AM-R'], ['F']]);
});

test('B2: a formation that does not add up returns null (list view instead)', () => {
  const l = viking().lineups[0];
  assert.equal(pitchRows({ ...l, formation: '4-4-3' }), null);
  assert.equal(pitchRows({ ...l, formation: '' }), null);
  assert.equal(pitchRows({ ...l, starters: l.starters.slice(0, 9) }), null);
});

test('B8: zones from ESPN notes, by kind, with the description', () => {
  const eng = parseStandings(fx('standings-eng.1.json'));
  assert.deepEqual(eng[0].note, { kind: 'top', label: 'Champions League' });
  assert.deepEqual(eng[4].note, { kind: 'europe', label: 'Europa League' });
  assert.deepEqual(eng[17].note, { kind: 'down', label: 'Relegation' });
  assert.equal(eng[10].note, null);
  const ucl = parseStandings(fx('standings-uefa.champions.json'));
  assert.deepEqual([0, 8, 16, 24].map(i => ucl[i].note?.kind ?? null), ['top', 'europe', 'europe', null]);
});

test('B8: seasons list and a past season', () => {
  assert.deepEqual(parseSeasons(fx('standings-eng.1.json')).slice(0, 2), [{ year: 2026, label: '2026-27' }, { year: 2025, label: '2025-26' }]);
  assert.equal(parseStandings(fx('standings-eng.1-2025.json'))[0].team, 'Arsenal');
  assert.deepEqual(parseSeasons({}), []);
});

test('B8: live table adds in-progress results and re-ranks', () => {
  const row = (rank, teamId, points, gf, ga) => ({ rank, teamId, team: teamId, short: teamId, logo: null, played: 10, won: 0, drawn: 0, lost: 0, gf, ga, gd: String(gf - ga), points });
  const rows = [row(1, 'A', 20, 15, 5), row(2, 'B', 19, 14, 6), row(3, 'C', 18, 12, 8)];
  const live = [{ state: 'in', home: { id: 'C', score: 2 }, away: { id: 'A', score: 0 } }];
  const t = liveTable(rows, live);
  assert.deepEqual(t.map(r => [r.teamId, r.points, r.played, r.rank, r.live]), [['C', 21, 11, 1, true], ['A', 20, 11, 2, true], ['B', 19, 10, 3, false]]);
  assert.equal(t[0].gd, '+6'); assert.equal(t[0].move, 2); assert.equal(t[1].move, -1);
  assert.equal(liveTable(rows, []), rows, 'no live matches: same rows');
});
