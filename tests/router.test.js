import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRoute, href } from '../app/lib/router.js';

test('parseRoute', () => {
  assert.deepEqual(parseRoute(''), { name: 'matches', day: null });
  assert.deepEqual(parseRoute('#/'), { name: 'matches', day: null });
  assert.deepEqual(parseRoute('#/matches'), { name: 'matches', day: null });
  assert.deepEqual(parseRoute('#/matches/20261209'), { name: 'matches', day: '20261209' });
  assert.deepEqual(parseRoute('#/match/eng.1/401879212'), { name: 'match', slug: 'eng.1', id: '401879212', tab: 'events' });
  assert.deepEqual(parseRoute('#/match/uefa.europa.conf/1/stats'), { name: 'match', slug: 'uefa.europa.conf', id: '1', tab: 'stats' });
  assert.deepEqual(parseRoute('#/competitions'), { name: 'competitions' });
  assert.deepEqual(parseRoute('#/competition/eng.1'), { name: 'competition', slug: 'eng.1', tab: 'table', month: null });
  assert.deepEqual(parseRoute('#/competition/eng.1/table'), { name: 'competition', slug: 'eng.1', tab: 'table', month: null });
  assert.deepEqual(parseRoute('#/competition/eng.1/matches/202612'), { name: 'competition', slug: 'eng.1', tab: 'matches', month: '202612' });
  assert.deepEqual(parseRoute('#/competition/eng.1/matches/2026'), { name: 'notfound' });
  assert.deepEqual(parseRoute('#/competition/eng.1/table/202612'), { name: 'notfound' });
  assert.deepEqual(parseRoute('#/competition/eng.1/assists'), { name: 'competition', slug: 'eng.1', tab: 'assists', month: null });
  assert.deepEqual(parseRoute('#/competition/xxx.9'), { name: 'competition', slug: 'xxx.9', tab: 'table', month: null }); // A4: any competition
  assert.deepEqual(parseRoute('#/match/eng.1/1/odds'), { name: 'notfound' });
  assert.deepEqual(parseRoute('#/matches/2026-12-09'), { name: 'notfound' });
  assert.deepEqual(parseRoute('#/nope'), { name: 'notfound' });
  assert.deepEqual(parseRoute('#/settings'), { name: 'settings' });
});

test('href helpers', () => {
  assert.equal(href.matches(), '#/');
  assert.equal(href.matches('20261209'), '#/matches/20261209');
  assert.equal(href.match('eng.1', '7'), '#/match/eng.1/7');
  assert.equal(href.match('eng.1', '7', 'stats'), '#/match/eng.1/7/stats');
  assert.equal(href.competition('eng.1'), '#/competition/eng.1');
  assert.equal(href.competition('eng.1', 'scorers'), '#/competition/eng.1/scorers');
  assert.equal(href.competition('eng.1', 'table'), '#/competition/eng.1');
  assert.equal(href.competition('eng.1', 'matches'), '#/competition/eng.1/matches');
  assert.equal(href.competition('eng.1', 'matches', '202612'), '#/competition/eng.1/matches/202612');
});
