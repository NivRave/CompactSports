import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEFAULTS } from '../app/lib/prefs.js';
import { markClass, barColours } from '../app/lib/mark.js';

// P4: followed teams stand out the same way on every screen, through one rule.
test('P4: followed teams are marked; my team also gets the row tint', () => {
  const p = { ...DEFAULTS, teams: [{ id: '359' }, { id: '382' }], primary: '359' };
  assert.equal(markClass('359', p), 'is-followed is-primary');
  assert.equal(markClass('382', p), 'is-followed');
  assert.equal(markClass('1', p), '');
  assert.equal(markClass('', p), '');
});

const src = f => readFileSync(new URL('../app/' + f, import.meta.url), 'utf8');

test('P4: every screen that names teams uses the shared marker, not its own', () => {
  const screens = ['views/matches.js', 'views/competitions.js', 'views/teamparts.js', 'views/ticker.js', 'views/big.js', 'views/search.js',
    'views/insights.js', 'views/team.js', 'views/compare.js', 'views/extras.js', 'views/match.js'];
  for (const f of screens) assert.match(src(f), /\b(teamName|markClass|rowMark)\(/, f);
});

test('P4: the marker never changes row height (bold text and a small inline star only)', () => {
  const css = src('styles/more.css');
  const star = /\.mark-star \{([^}]*)\}/.exec(css)?.[1] ?? '';
  assert.match(star, /height: 12px/);
  assert.match(star, /vertical-align/);
  const followed = /\.is-followed \{([^}]*)\}/.exec(css)?.[1] ?? '';
  assert.doesNotMatch(followed, /padding|margin|font-size|line-height|height/);
});

test('Bar Scarf: a followed team\'s match wears its two colours, my team first, house claret without colours', () => {
  const p = { ...DEFAULTS, primary: '359', teams: [
    { id: '382', color: '#6cabdd', altColor: '#1c2c5b' }, { id: '359', color: '#e20520', altColor: null }, { id: '1', color: null, altColor: null }] };
  assert.deepEqual(barColours(['382', '359'], p), ['#e20520', '#ffffff'], 'my team wins; no second colour means white');
  assert.deepEqual(barColours(['382', '9'], p), ['#6cabdd', '#1c2c5b']);
  assert.deepEqual(barColours(['1', '9'], p), [], 'followed but no colours: the house claret');
  assert.equal(barColours(['9', ''], p), null, 'nobody followed: no bar');
  assert.deepEqual(barColours(['382'], { ...p, teams: [{ id: '382', color: '#aaaaaa', altColor: '#aaaaaa' }] }), ['#aaaaaa', '#ffffff'], 'same colour twice still weaves');
  assert.deepEqual(barColours(['86'], { ...p, teams: [{ id: '86', color: '#ffffff', altColor: '#00529f' }] }), ['#00529f', '#ffffff'], 'a white kit leads with its second colour');
  assert.deepEqual(barColours(['86'], { ...p, teams: [{ id: '86', color: '#ffffff', altColor: '#fafafa' }] }), [], 'all white: the house claret');
});
