import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fx } from './helpers.js';
import { parseScoreboard, parseStandings } from '../app/providers/espn.js';
import { seasonMonths, insights, sideTable, whatIf, upcoming } from '../app/lib/league.js';
import { parseRoute } from '../app/lib/router.js';

test('G7: the months of a season so far', () => {
  assert.deepEqual(seasonMonths('20260815', '20261209'), ['202608', '202609', '202610', '202611', '202612']);
  assert.deepEqual(seasonMonths('20261201', '20261209'), ['202612']);
  assert.deepEqual(seasonMonths(null, '20261209'), ['202612']);
});

const month = () => parseScoreboard(fx('scoreboard-fra.1-202612.json'), 'fra.1');

test('G7: insights from results: form, home and away tables, discipline, clean sheets', () => {
  const ms = month();
  const done = ms.filter(m => m.state === 'post' && m.home.score != null);
  const rows = insights(ms);
  assert.equal(rows.reduce((n, r) => n + r.home.p, 0), done.length);
  assert.equal(rows.reduce((n, r) => n + r.away.p, 0), done.length);
  const yellows = ms.flatMap(m => m.events).filter(e => e.kind === 'yellow').length;
  assert.equal(rows.reduce((n, r) => n + r.yellow, 0), yellows);
  assert.equal(rows.reduce((n, r) => n + r.red, 0), 1);
  assert.ok(rows.every(r => r.form.length <= 5 && r.form.every(x => 'WDL'.includes(x.result))));
  const cs = done.filter(m => m.away.score === 0).length + done.filter(m => m.home.score === 0).length;
  assert.equal(rows.reduce((n, r) => n + r.cleanSheets, 0), cs);
  const home = sideTable(rows, 'home');
  assert.ok(home.every((r, i) => i === 0 || home[i - 1].pts >= r.pts));
  assert.equal(home[0].rank, 1);
  assert.deepEqual(insights([]), []);
});

test('G8: what-if results re-rank the table and show the movement', () => {
  const rows = parseStandings(fx('standings-eng.1.json'));
  const m = { id: 'x', home: { id: '359', name: 'Arsenal' }, away: { id: '331', name: 'Brighton' } };
  const t = whatIf(rows, [{ match: m, home: 0, away: 3 }]);
  const ars = t.find(r => r.teamId === '359'), bha = t.find(r => r.teamId === '331');
  assert.deepEqual([ars.points, ars.played, ars.lost], [31, 15, 2]);
  assert.equal(bha.points, 27);
  assert.equal(bha.rank, 2); assert.equal(bha.move, 2);
  assert.equal(whatIf(rows, []), rows);
});

test('G8: the next unplayed fixtures, soonest first, at most 20', () => {
  const r = upcoming(month(), new Date('2026-12-09T00:00Z'));
  assert.ok(r.length > 0 && r.length <= 20);
  assert.ok(r.every((m, i) => m.state === 'pre' && (i === 0 || r[i - 1].date <= m.date)));
});

test('G7/G8: competition tabs', () => {
  assert.equal(parseRoute('#/competition/eng.1/insights').tab, 'insights');
  assert.equal(parseRoute('#/competition/eng.1/whatif').tab, 'whatif');
});
