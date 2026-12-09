import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fx } from './helpers.js';
import { parseTeamStats, parsePlayerOverview } from '../app/providers/espn.js';
import { compareStats, comparePlayers } from '../app/lib/team.js';
import { shortcutFor, splitPane } from '../app/lib/keys.js';
import { parseRoute, href } from '../app/lib/router.js';

test('G9: compare routes for two teams and two players', () => {
  assert.deepEqual(parseRoute('#/vs/eng.1/359/382'), { name: 'vs', slug: 'eng.1', a: '359', b: '382' });
  assert.deepEqual(parseRoute('#/pvs/eng.1/280555/231182'), { name: 'pvs', slug: 'eng.1', a: '280555', b: '231182' });
  assert.deepEqual(parseRoute('#/vs/eng.1/359'), { name: 'notfound' });
  assert.equal(href.vs('eng.1', '359', '382'), '#/vs/eng.1/359/382');
  assert.equal(href.pvs('eng.1', '1', '2'), '#/pvs/eng.1/1/2');
});

test('G9: team stats side by side, with the better value marked (fewer is better for goals conceded and cards)', () => {
  const a = parseTeamStats(fx('team-stats-eng.1-359.json'));
  const b = { appearances: 14, values: { ...a.values, totalGoals: 30, goalsConceded: 20, yellowCards: 10 } };
  const rows = compareStats(a, b).flatMap(g => g.rows);
  const row = k => rows.find(r => r.key === k);
  assert.deepEqual([row('totalGoals').a, row('totalGoals').b, row('totalGoals').lead], ['21', '30', 'b']);
  assert.equal(row('goalsConceded').lead, 'a');
  assert.equal(row('yellowCards').lead, 'b');
  assert.equal(row('totalShots').lead, null, 'level');
  assert.deepEqual(compareStats(null, b), []);
});

test('G9: two players\' current-season numbers side by side', () => {
  const ov = parsePlayerOverview(fx('athlete-eng.1-280555-overview.json'));
  const rows = comparePlayers(ov, ov);
  assert.ok(rows.length >= 3);
  assert.ok(rows.every(r => r.a === r.b && r.label));
  assert.deepEqual(comparePlayers(null, ov), []);
});

test('G10: keyboard shortcuts, ignored while typing or with modifier keys', () => {
  const k = (key, extra = {}) => ({ key, ctrlKey: false, metaKey: false, altKey: false, ...extra });
  assert.equal(shortcutFor(k('/'), {}), 'search');
  assert.equal(shortcutFor(k('m'), {}), 'matches');
  assert.equal(shortcutFor(k('c'), {}), 'competitions');
  assert.equal(shortcutFor(k('t'), {}), 'my');
  assert.equal(shortcutFor(k('s'), {}), 'settings');
  assert.equal(shortcutFor(k('['), {}), 'prev-day');
  assert.equal(shortcutFor(k(']'), {}), 'next-day');
  assert.equal(shortcutFor(k('j'), {}), 'next-match');
  assert.equal(shortcutFor(k('k'), {}), 'prev-match');
  assert.equal(shortcutFor(k('?'), {}), 'help');
  assert.equal(shortcutFor(k('m'), { typing: true }), null);
  assert.equal(shortcutFor(k('m', { ctrlKey: true }), {}), null);
  assert.equal(shortcutFor(k('x'), {}), null);
});

test('G10: a wide screen shows the match list beside a match page, for the day it came from', () => {
  assert.deepEqual(splitPane({ name: 'match' }, 1280, '#/matches/20261208'), { day: '20261208' });
  assert.deepEqual(splitPane({ name: 'match' }, 1280, '#/'), { day: null });
  assert.deepEqual(splitPane({ name: 'match' }, 1280, '#/team/eng.1/359'), { day: null });
  assert.equal(splitPane({ name: 'match' }, 900, '#/'), null, 'too narrow');
  assert.equal(splitPane({ name: 'matches' }, 1280, '#/'), null, 'only beside match pages');
});
