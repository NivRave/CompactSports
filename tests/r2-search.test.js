import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fx } from './helpers.js';
import { parseSearch, parseLeagues } from '../app/providers/espn.js';
import { matchLeagues } from '../app/lib/search.js';
import { parseRoute, href } from '../app/lib/router.js';
import { sanitize, firstRun } from '../app/lib/prefs.js';

test('G1: team search results, football only, with crest and colours', () => {
  const r = parseSearch(fx('search-team-arsenal.json'));
  assert.ok(r.length >= 3);
  assert.ok(r.every(x => x.type === 'team' && x.slug && x.id));
  assert.deepEqual(r[0], { type: 'team', id: '359', name: 'Arsenal', short: 'ARS', slug: 'eng.1',
    logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/359.png', color: '#e20520', altColor: '#003399' });
});

test('G1: player search keeps football players only', () => {
  const r = parseSearch(fx('search-player-saka.json'));
  assert.deepEqual(r.map(x => [x.type, x.name, x.id, x.slug]), [['player', 'Bukayo Saka', '280555', 'eng.1'], ['player', 'Aaron Wan-Bissaka', '250945', 'eng.1']]);
  assert.deepEqual(parseSearch({}), []);
});

test('G1: competitions are matched locally from the catalogue, accents and case ignored', () => {
  const leagues = parseLeagues(fx('leagues-soccer.json'));
  const r = matchLeagues(leagues, 'premier');
  assert.ok(r.some(l => l.slug === 'eng.1'));
  assert.ok(r.length <= 8);
  assert.ok(matchLeagues(leagues, 'liga').length > 0);
  assert.deepEqual(matchLeagues(leagues, 'p'), [], 'one letter is too short');
});

test('G1: search route', () => {
  assert.deepEqual(parseRoute('#/search'), { name: 'search' });
  assert.equal(href.search(), '#/search');
});

test('T16: the first open, with no team and no link, goes to the team picker once', () => {
  const fresh = sanitize(null);
  assert.equal(fresh.welcomed, false);
  assert.equal(firstRun(fresh, ''), true);
  assert.equal(firstRun(fresh, '#/match/eng.1/1'), false, 'a shared link opens as is');
  assert.equal(firstRun({ ...fresh, welcomed: true }, ''), false);
  assert.equal(firstRun({ ...fresh, teams: [{ id: '1' }] }, ''), false);
});
