import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fx } from './helpers.js';
import { parseLeagues } from '../app/providers/espn.js';
import { compTabs, hasTable } from '../app/lib/router.js';

// P5: the owner wants the table first on a competition page.
test('P5: tab order is Table, Matches, Scorers, Assists, then Bracket, Insights, What if', () => {
  assert.deepEqual(compTabs({ table: true, knockout: true, basket: false }), ['table', 'matches', 'scorers', 'assists', 'bracket', 'insights', 'whatif']);
  assert.deepEqual(compTabs({ table: true, knockout: false, basket: false }), ['table', 'matches', 'scorers', 'assists', 'insights', 'whatif']);
  assert.deepEqual(compTabs({ table: false, knockout: false, basket: false }), ['matches', 'scorers', 'assists'], 'no table: no Table, Insights or What if');
  assert.deepEqual(compTabs({ table: true, knockout: false, basket: true }), ['table', 'matches']);
});

test('P5: whether a competition has a table: configured ones do; others as ESPN\'s catalogue says', () => {
  const leagues = parseLeagues(fx('leagues-soccer.json'));
  assert.equal(hasTable('eng.1', leagues), true);
  const cup = leagues.find(l => !l.standings && !/^[a-z]{3}\.\d+$/.test(l.slug));
  assert.ok(cup, 'the catalogue has competitions without standings');
  assert.equal(hasTable(cup.slug, leagues), false);
  assert.equal(hasTable('zzz.9', []), true, 'unknown: try the table, it says "No table available." if empty');
  assert.equal(hasTable('usa.1', leagues), true, 'a league (country.N) between seasons still has a table');
  assert.equal(hasTable('fifa.world', leagues), false);
  assert.equal(hasTable('eng.league_cup', [{ slug: 'eng.league_cup', standings: false }]), false);
});
