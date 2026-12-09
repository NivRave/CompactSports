import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectChanges, installHint } from '../app/lib/alerts.js';

const m = (state, home, away, reds = [0, 0], phase = state === 'in' ? 'live' : state === 'post' ? 'ft' : 'scheduled') => ({
  id: '1', state, phase, clock: "67'", home: { id: 'h', name: 'Home', short: 'HOM', score: home }, away: { id: 'a', name: 'Away', short: 'AWA', score: away },
  events: [...Array(reds[0]).fill({ kind: 'red', teamId: 'h' }), ...Array(reds[1]).fill({ kind: 'red', teamId: 'a' })],
});

test('C1: the first sight of a match is only a baseline', () => {
  const { changes, next } = detectChanges(new Map(), [m('in', 1, 0)]);
  assert.deepEqual(changes, []);
  assert.equal(next.size, 1);
});

test('C1: goals, red cards, kickoff and full time between refreshes', () => {
  let { next } = detectChanges(new Map(), [m('pre', null, null)]);
  let r = detectChanges(next, [m('in', 0, 0)]);
  assert.deepEqual(r.changes.map(c => c.kind), ['kickoff']);
  r = detectChanges(r.next, [m('in', 1, 0)]);
  assert.deepEqual(r.changes.map(c => [c.kind, c.side]), [['goal', 'home']]);
  assert.equal(r.changes[0].match.home.score, 1);
  r = detectChanges(r.next, [m('in', 1, 2, [0, 1])]);
  assert.deepEqual(r.changes.map(c => [c.kind, c.side]), [['goal', 'away'], ['goal', 'away'], ['red', 'away']]);
  r = detectChanges(r.next, [m('post', 1, 2, [0, 1])]);
  assert.deepEqual(r.changes.map(c => c.kind), ['full-time']);
  r = detectChanges(r.next, [m('post', 1, 2, [0, 1])]);
  assert.deepEqual(r.changes, [], 'no repeats');
});

test('C1: a disallowed goal (score goes down) is not announced as a goal', () => {
  const { next } = detectChanges(new Map(), [m('in', 2, 0)]);
  assert.deepEqual(detectChanges(next, [m('in', 1, 0)]).changes, []);
});

test('C5: install hint only on iPhone/iPad Safari outside the installed app', () => {
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.4 Mobile/15E148 Safari/604.1';
  const ipad = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.4 Safari/605.1.15';
  const chromeIos = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0 Mobile/15E148 Safari/604.1';
  const android = 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36';
  assert.equal(installHint(iphone, false, 0), true);
  assert.equal(installHint(iphone, true, 0), false, 'already installed');
  assert.equal(installHint(ipad, false, 5), true, 'iPadOS reports a Mac with touch');
  assert.equal(installHint(ipad, false, 0), false, 'a real Mac');
  assert.equal(installHint(chromeIos, false, 0), false, 'Chrome on iOS cannot add to home screen the same way');
  assert.equal(installHint(android, false, 5), false);
});
