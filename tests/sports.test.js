import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { fx } from './helpers.js';
import { parseScoreboard, parseSummary, parseStandingsGroups, scoreboardUrl, standingsUrl, summaryUrl } from '../app/providers/espn.js';
import { allCompetitions, sanitize, DEFAULTS } from '../app/lib/prefs.js';

const nbaSummary = readdirSync(new URL('./fixtures/espn/', import.meta.url)).find(f => /^summary-nba-\d+\.json$/.test(f));

test('E5: sport-aware URLs, still only in the provider', () => {
  assert.equal(scoreboardUrl('nba', '20261208'), 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=20261208');
  assert.equal(standingsUrl('nba'), 'https://site.api.espn.com/apis/v2/sports/basketball/nba/standings');
  assert.equal(summaryUrl('nba', '1'), 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=1');
  assert.equal(scoreboardUrl('eng.1', '20261208'), 'https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/scoreboard?dates=20261208');
});

test('E5: NBA scoreboard with quarters, namespaced team ids', () => {
  const [m] = parseScoreboard(fx('scoreboard-nba-20261208.json'), 'nba');
  assert.equal(m.sport, 'basketball'); assert.equal(m.phase, 'ft'); assert.equal(m.status, 'Final');
  assert.equal(m.home.short, 'ATL'); assert.equal(m.home.score, 97); assert.equal(m.away.short, 'BOS'); assert.equal(m.away.score, 111);
  assert.deepEqual(m.periods, [[23, 32], [22, 30], [38, 27], [14, 22]]);
  assert.match(m.home.id, /^nba-\d+$/, 'ids never collide with football team ids');
  assert.deepEqual(m.events, []);
});

test('E5: live NBA clock shows the quarter or overtime', () => {
  const json = fx('scoreboard-nba-20261208.json');
  const e = json.events[0];
  e.status = { ...e.status, displayClock: '5:32', period: 3, type: { ...e.status.type, name: 'STATUS_IN_PROGRESS', state: 'in', completed: false } };
  assert.equal(parseScoreboard(json, 'nba')[0].clock, 'Q3 5:32');
  e.status.period = 5;
  assert.equal(parseScoreboard(json, 'nba')[0].clock, 'OT 5:32');
  assert.equal(parseScoreboard(fx('scoreboard-uefa.champions-20261208.json'), 'uefa.champions')[0].sport, 'soccer');
});

test('E5: NBA match page data: quarters and team stats', () => {
  const d = parseSummary(fx(nbaSummary), 'nba');
  assert.equal(d.match.sport, 'basketball');
  assert.equal(d.match.periods.length, 4);
  const fg = d.stats.find(s => s.key === 'fieldGoalsMade-fieldGoalsAttempted');
  assert.equal(fg.label, 'Field goals'); assert.match(fg.home, /^\d+-\d+$/);
  assert.ok(d.stats.some(s => s.key === 'totalRebounds'));
  assert.deepEqual([d.lineups, d.shots, d.commentary], [[], [], []]);
});

test('E5: NBA standings by conference, sorted by seed', () => {
  const groups = parseStandingsGroups(fx('standings-nba.json'));
  assert.deepEqual(groups.map(g => [g.name, g.rows.length]), [['Eastern Conference', 15], ['Western Conference', 15]]);
  const east = groups[0].rows;
  assert.equal(east[0].rank, 1);
  assert.ok(east.every((r, i) => i === 0 || east[i - 1].rank <= r.rank));
  assert.deepEqual(Object.keys(east[0]).sort(), ['gb', 'logo', 'lost', 'pct', 'rank', 'short', 'team', 'teamId', 'won'].sort());
  assert.match(east[0].teamId, /^nba-/);
});

test('E5: basketball is off by default and joins the competitions when switched on', () => {
  assert.deepEqual(DEFAULTS.sports, { nba: false });
  assert.ok(!allCompetitions(DEFAULTS).some(c => c.slug === 'nba'));
  const on = sanitize({ sports: { nba: true } });
  assert.deepEqual(allCompetitions(on).at(-1), { slug: 'nba', name: 'NBA', sport: 'basketball' });
  assert.deepEqual(sanitize({ sports: { nba: 'yes' } }).sports, { nba: false });
});
