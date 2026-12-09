import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crestSrc, tabFade } from '../app/lib/mark.js';
import { DEFAULTS } from '../app/lib/prefs.js';

const src = f => readFileSync(new URL('../app/' + f, import.meta.url), 'utf8');

// N1: dark crests (Tottenham's navy) vanished on the dark background; ESPN has a dark variant for them.
test('N1: in dark theme a crest uses ESPN\'s dark variant', () => {
  const logo = 'https://a.espncdn.com/i/teamlogos/soccer/500/367.png';
  assert.equal(crestSrc({ logo }, false), logo);
  assert.equal(crestSrc({ logo }, true), 'https://a.espncdn.com/i/teamlogos/soccer/500-dark/367.png');
  assert.equal(crestSrc({ logo, logoDark: 'https://x.espncdn.com/d.png' }, true), 'https://x.espncdn.com/d.png');
  assert.equal(crestSrc({ logo: 'https://a.espncdn.com/other.png' }, true), 'https://a.espncdn.com/other.png', 'no known pattern: as is');
  assert.equal(crestSrc({ logo: null }, true), null);
  assert.match(src('views/dom.js'), /crestSrc\(/, 'crest() uses it');
});

// N2: the keep-screen-on button was an unlabelled square.
test('N2: keep-screen-on has a sun icon, a visible on state and a one-time hint', () => {
  const alerts = src('views/alerts.js');
  assert.doesNotMatch(alerts, /wake-icon/);
  assert.match(alerts, /svg\('svg'/);
  assert.equal(DEFAULTS.wakeHintSeen, false);
  assert.match(src('styles/more.css'), /\.wake-btn\[aria-pressed="true"\]/);
});

// N3: six or seven tabs overflow a phone; show that more are hidden and keep the active one in view.
test('N3: tab row fades on the side where more tabs are hidden', () => {
  assert.deepEqual(tabFade(0, 360, 360, false), { start: false, end: false });
  assert.deepEqual(tabFade(0, 360, 520, false), { start: false, end: true });
  assert.deepEqual(tabFade(160, 360, 520, false), { start: true, end: false });
  assert.deepEqual(tabFade(80, 360, 520, false), { start: true, end: true });
  assert.deepEqual(tabFade(0, 360, 520, true), { start: false, end: true }, 'RTL: scrollLeft 0 is the start');
  assert.deepEqual(tabFade(-160, 360, 520, true), { start: true, end: false });
});

// N4: a tapped row kept its hover tint after scrolling on a phone.
test('N4: hover styles only apply on devices that hover', () => {
  for (const f of ['styles/app.css', 'styles/more.css']) {
    const css = src(f);
    const outside = css.replace(/@media \(hover: hover\) \{[\s\S]*?\n\}/g, '');
    assert.doesNotMatch(outside, /:hover/, f);
  }
});
