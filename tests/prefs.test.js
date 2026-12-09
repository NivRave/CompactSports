import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULTS, loadPrefs, savePrefs, isFollowed, toggleTeam, toggleComp, moveComp, toggleHidden, orderedCompetitions,
} from '../app/lib/prefs.js';

const mem = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), m }; };
const ALL = ['a', 'b', 'c', 'd'].map(slug => ({ slug, name: slug.toUpperCase() }));

test('A2: defaults for empty, junk and blocked storage', () => {
  assert.deepEqual(loadPrefs(mem()), DEFAULTS);
  assert.deepEqual(loadPrefs(mem({ 'csp:prefs': '{oops' })), DEFAULTS);
  assert.deepEqual(loadPrefs({ getItem() { throw new Error('blocked'); } }), DEFAULTS);
  assert.deepEqual(loadPrefs(null), DEFAULTS);
  assert.equal(DEFAULTS.time, '24'); assert.equal(DEFAULTS.theme, 'auto'); assert.equal(DEFAULTS.refresh, 30);
  assert.equal(DEFAULTS.start, 'matches'); assert.equal(DEFAULTS.dataSaver, false);
});

test('A2: invalid stored values fall back per field; unknown fields are dropped', () => {
  const p = loadPrefs(mem({ 'csp:prefs': JSON.stringify({ time: '12', theme: 'purple', refresh: 7, teams: 'x', bogus: 1 }) }));
  assert.equal(p.time, '12'); assert.equal(p.theme, 'auto'); assert.equal(p.refresh, 30); assert.deepEqual(p.teams, []);
  assert.equal('bogus' in p, false);
});

test('A1/A2: save and load round trip', () => {
  const store = mem();
  const p = toggleTeam({ ...DEFAULTS, theme: 'dark' }, { id: '359', name: 'Arsenal', short: 'ARS', logo: null });
  savePrefs(p, store);
  assert.deepEqual(loadPrefs(store), p);
  assert.doesNotThrow(() => savePrefs(p, { setItem() { throw new Error('quota'); } }));
});

test('A1: follow and unfollow teams and competitions', () => {
  const team = { id: '359', name: 'Arsenal', short: 'ARS', logo: 'x.png' };
  let p = toggleTeam(DEFAULTS, team);
  assert.equal(isFollowed(p, '359'), true); assert.deepEqual(p.teams, [{ ...team, color: null, altColor: null, league: null }]);
  p = toggleTeam(p, team);
  assert.equal(isFollowed(p, '359'), false);
  p = toggleComp(DEFAULTS, 'b'); assert.deepEqual(p.comps, ['b']);
  assert.deepEqual(toggleComp(p, 'b').comps, []);
  assert.equal(DEFAULTS.teams.length, 0, 'defaults never mutated');
});

test('A1: order, move, hide; followed competitions first', () => {
  let p = moveComp(DEFAULTS, 'c', -1, ALL.map(c => c.slug));
  assert.deepEqual(orderedCompetitions(ALL, p).map(c => c.slug), ['a', 'c', 'b', 'd']);
  p = moveComp(p, 'a', -1, ALL.map(c => c.slug)); // already first: no change
  assert.deepEqual(orderedCompetitions(ALL, p).map(c => c.slug), ['a', 'c', 'b', 'd']);
  p = toggleHidden(p, 'b');
  assert.deepEqual(orderedCompetitions(ALL, p).map(c => c.slug), ['a', 'c', 'd']);
  p = toggleComp(p, 'd');
  assert.deepEqual(orderedCompetitions(ALL, p).map(c => c.slug), ['d', 'a', 'c']);
  assert.deepEqual(orderedCompetitions(ALL, { ...p, order: ['zzz', 'c'] }).map(c => c.slug), ['d', 'c', 'a'], 'unknown slugs in order are ignored');
});

test('C1/C5: alert and install preferences', () => {
  assert.equal(DEFAULTS.alerts, 'followed'); assert.equal(DEFAULTS.sound, false); assert.equal(DEFAULTS.vibrate, true); assert.equal(DEFAULTS.hintSeen, false);
  const p = loadPrefs(mem({ 'csp:prefs': JSON.stringify({ alerts: 'all', sound: true, vibrate: false, hintSeen: true }) }));
  assert.deepEqual([p.alerts, p.sound, p.vibrate, p.hintSeen], ['all', true, false, true]);
  assert.equal(loadPrefs(mem({ 'csp:prefs': JSON.stringify({ alerts: 'loud' }) })).alerts, 'followed');
});
