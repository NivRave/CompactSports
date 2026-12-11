import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fx } from './helpers.js';
import { parseTeamStats, parseRoster, parseTeamSchedule } from '../app/providers/espn.js';
import { THEMES, contrast, teamAccent } from '../app/lib/colour.js';
import { teamStatGroups, squadLeaders, sortSquad, awayResults } from '../app/lib/team.js';
import { sanitize, DEFAULTS, setPrimary } from '../app/lib/prefs.js';
import { parseRoute } from '../app/lib/router.js';

test('T3: the theme surfaces used for the contrast check are the ones in tokens.css', () => {
  const css = readFileSync(new URL('../app/styles/tokens.css', import.meta.url), 'utf8');
  const val = (block, name) => new RegExp(`--color-${name}:[ ]*(#[0-9A-Fa-f]{6})`).exec(block)[1].toLowerCase();
  const light = css.split('@media')[0], dark = css.split(':root[data-theme="dark"] {')[1];
  for (const [theme, block] of [['light', light], ['dark', dark]]) {
    assert.deepEqual(THEMES[theme], ['bg', 'surface', 'surface-alt', 'on-primary'].map(n => val(block, n)), theme);
  }
});

test('T3: a team colour is used in a theme only where it is readable, else the alternate, else none', () => {
  assert.ok(contrast('#ffffff', '#000000') > 20);
  assert.equal(teamAccent(['#c8102e', null], 'light'), '#c8102e');
  assert.equal(teamAccent(['#c8102e', null], 'dark'), null, 'red on dark charcoal is too dim');
  assert.equal(teamAccent(['#e20520'], 'light'), null, 'Arsenal red is just short of 4.5:1 on the muted surface');
  assert.equal(teamAccent(['#f8ea2c', '#000000'], 'light'), '#000000', 'yellow fails in light; the alternate is used');
  assert.equal(teamAccent(['#f8ea2c'], 'dark'), '#f8ea2c');
  assert.equal(teamAccent([null, undefined], 'light'), null);
});

test('T3: team colours are on by default and stored with the followed team', () => {
  assert.equal(DEFAULTS.teamColours, true);
  const p = setPrimary(sanitize(null), { id: '359', name: 'Arsenal', short: 'ARS', logo: null, color: '#e20520', altColor: 'red' });
  assert.equal(sanitize(p).teams[0].color, '#e20520');
  assert.equal(sanitize(p).teams[0].altColor, null, 'only #rrggbb colours are kept');
});

test('T5: team season stats, grouped, per match where it makes sense, implausible numbers left out', () => {
  const s = parseTeamStats(fx('team-stats-eng.1-359.json'));
  assert.equal(s.appearances, 14);
  assert.equal(s.values.totalGoals, 21);
  const groups = teamStatGroups(s);
  assert.deepEqual(groups.map(g => g.title), ['Attack', 'Passing', 'Defence', 'Discipline']);
  const row = (g, k) => groups.find(x => x.title === g).rows.find(r => r.key === k);
  assert.deepEqual(row('Attack', 'totalGoals'), { key: 'totalGoals', label: 'Goals', value: '21', perMatch: '1.5' });
  assert.deepEqual(row('Attack', 'possessionPct'), { key: 'possessionPct', label: 'Possession', value: '59%', perMatch: null });
  assert.equal(row('Passing', 'passPct').value, '86%');
  assert.equal(groups.flatMap(g => g.rows).some(r => ['draws', 'savePct'].includes(r.key)), false);
  assert.deepEqual(parseTeamStats({}), null);
});

test('T6: squad leaders and sorting by a stat', () => {
  const { players } = parseRoster(fx('team-eng.1-359-roster.json'));
  const l = squadLeaders(players);
  assert.deepEqual(l.map(x => x.key), ['totalGoals', 'goalAssists', 'appearances', 'yellowCards']);
  assert.equal(l[0].player.name, 'Kai Havertz');
  assert.equal(l[0].value, 4);
  const sorted = sortSquad(players, 'totalGoals');
  assert.equal(sorted[0].name, 'Kai Havertz');
  assert.ok(sorted.every((p, i) => i === 0 || (sorted[i - 1].stats?.totalGoals ?? -1) >= (p.stats?.totalGoals ?? -1)));
  assert.equal(sortSquad(players, 'totalGoals').length, players.length);
});

test('T11: results of followed teams since the last visit, newest first, at most three', () => {
  const m = parseTeamSchedule(fx('team-all-359-schedule.json')).matches;
  const since = Date.parse('2026-12-01T00:00Z'), now = Date.parse('2026-12-09T12:00Z');
  const r = awayResults([m, m], since, now);
  assert.deepEqual(r.map(x => x.date.slice(0, 10)), ['2026-12-06', '2026-12-02']);
  assert.deepEqual(awayResults([m], null, now), [], 'first visit: nothing to catch up on');
  assert.equal(awayResults([m], Date.parse('2026-10-01T00:00Z'), now).length, 3);
});

test('T5: team stats tab route', () => {
  assert.deepEqual(parseRoute('#/team/eng.1/359/stats'), { name: 'team', slug: 'eng.1', id: '359', tab: 'stats' });
});
