import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEFAULTS } from '../app/lib/prefs.js';
import { markClass } from '../app/lib/mark.js';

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
