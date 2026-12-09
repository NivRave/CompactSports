import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fx } from './helpers.js';
import { parseTeamSchedule, parseStandings } from '../app/providers/espn.js';
import { headToHead, runIn, rivalIds, pastSeasons } from '../app/lib/team.js';
import { sanitize, refreshTeam, setPrimary } from '../app/lib/prefs.js';
import { parseRoute } from '../app/lib/router.js';

const now = () => parseTeamSchedule(fx('team-all-359-schedule.json')).matches;
const last = () => parseTeamSchedule(fx('team-all-359-schedule-2025.json')).matches;

test('T9: head-to-head across seasons, from the team\'s side, newest first', () => {
  const r = headToHead([now(), last()], '359', '382');
  assert.deepEqual([r.played, r.won, r.drawn, r.lost, r.gf, r.ga], [5, 1, 2, 2, 7, 7]);
  assert.deepEqual(r.meetings.map(m => m.date.slice(0, 10)), ['2026-11-29', '2026-08-16', '2026-04-19', '2026-03-22', '2025-09-21']);
  assert.equal(headToHead([now()], '359', 'nobody').played, 0);
});

test('T8: the next five fixtures, soonest first', () => {
  const fixtures = parseTeamSchedule(fx('team-all-359-fixtures.json')).matches;
  const r = runIn(fixtures);
  assert.ok(r.length <= 5 && r.length > 0);
  assert.ok(r.every((m, i) => m.state === 'pre' && (i === 0 || r[i - 1].date <= m.date)));
});

test('T10: rivals are teams within three points in my table', () => {
  const rows = parseStandings(fx('standings-eng.1.json'));
  assert.deepEqual([...rivalIds(rows, '359')], [], 'four clear at the top');
  assert.deepEqual([...rivalIds(rows, '337')].sort(), ['306', '331', '349', '357', '361', '362', '363', '364', '367'].sort());
  assert.deepEqual([...rivalIds(rows, 'nope')], []);
});

test('T10: my team remembers its league for the rivals table', () => {
  let p = setPrimary(sanitize(null), { id: '359', name: 'Arsenal', short: 'ARS' });
  p = refreshTeam(p, { id: '359', league: 'eng.1' });
  assert.equal(sanitize(p).teams[0].league, 'eng.1');
  assert.equal(sanitize({ teams: [{ id: '1', league: '<x>' }] }).teams[0].league, null);
});

test('T12: past seasons to choose from, newest first', () => {
  assert.deepEqual(pastSeasons(2026, 4), [2025, 2024, 2023, 2022]);
  assert.deepEqual(parseRoute('#/team/eng.1/359/seasons'), { name: 'team', slug: 'eng.1', id: '359', tab: 'seasons' });
});
