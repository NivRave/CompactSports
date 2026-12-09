import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fx } from './helpers.js';
import { parseScoreboard } from '../app/providers/espn.js';
import { spoilerHidden } from '../app/lib/spoilers.js';
import { minuteOf, tickerFeed, bigList } from '../app/lib/ticker.js';
import { sanitize, DEFAULTS } from '../app/lib/prefs.js';
import { parseRoute, href } from '../app/lib/router.js';

const m = (state, home = '1', away = '2') => ({ id: 'x' + state, state, home: { id: home, score: state === 'pre' ? null : 1 }, away: { id: away, score: 0 } });

test('G2: spoiler-free mode hides scores globally or for followed teams, until revealed', () => {
  assert.equal(DEFAULTS.spoilers, 'off');
  assert.equal(sanitize({ spoilers: 'nope' }).spoilers, 'off');
  const p = mode => ({ ...DEFAULTS, spoilers: mode, teams: [{ id: '1' }] });
  assert.equal(spoilerHidden(m('in'), p('off')), false);
  assert.equal(spoilerHidden(m('in'), p('all')), true);
  assert.equal(spoilerHidden(m('post', '7', '8'), p('followed')), false, 'not a followed team');
  assert.equal(spoilerHidden(m('post'), p('followed')), true);
  assert.equal(spoilerHidden(m('pre'), p('all')), false, 'nothing to hide before kick-off');
  assert.equal(spoilerHidden(m('in'), p('all'), new Set(['xin'])), false, 'revealed');
});

test('G3: minutes with stoppage time', () => {
  assert.equal(minuteOf("67'"), 67);
  assert.equal(minuteOf("45'+2'"), 47);
  assert.equal(minuteOf("90'+5'"), 95);
  assert.equal(minuteOf(''), 0);
});

test('G3: one feed of goals and red cards across today\'s matches, newest first', () => {
  const ms = parseScoreboard(fx('scoreboard-uefa.champions-20261208.json'), 'uefa.champions');
  const feed = tickerFeed(ms);
  assert.ok(feed.length > 5);
  assert.ok(feed.every(x => ['goal', 'penalty', 'own-goal', 'red'].includes(x.ev.kind)));
  assert.ok(feed.every((x, i) => i === 0 || feed[i - 1].at >= x.at));
  const goals = ms.reduce((n, x) => n + (x.home.score ?? 0) + (x.away.score ?? 0), 0);
  assert.equal(feed.filter(x => x.ev.kind !== 'red').length, goals, 'every goal on the board is in the feed');
  assert.deepEqual(tickerFeed([]), []);
});

test('G4: the big screen cycles live matches; with none live, today\'s others', () => {
  const now = Date.parse('2026-12-09T19:00Z');
  const a = { id: 'a', state: 'post', date: '2026-12-09T17:45Z' }, b = { id: 'b', state: 'in', date: '2026-12-09T18:00Z' };
  const c = { id: 'c', state: 'pre', date: '2026-12-09T20:00Z' }, d = { id: 'd', state: 'in', date: '2026-12-09T17:45Z' };
  assert.deepEqual(bigList([a, b, c, d], now).map(x => x.id), ['d', 'b']);
  assert.deepEqual(bigList([a, c], now).map(x => x.id), ['c', 'a'], 'next up first, then results');
  assert.deepEqual(bigList([], now), []);
});

test('G3/G4: routes', () => {
  assert.deepEqual(parseRoute('#/ticker'), { name: 'ticker' });
  assert.deepEqual(parseRoute('#/big'), { name: 'big' });
  assert.equal(href.ticker(), '#/ticker');
  assert.equal(href.big(), '#/big');
});
