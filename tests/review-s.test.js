import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { scoreLine } from '../app/views/alerts.js';
import { fixtureFor, ROUTES } from '../scripts/check-layout.mjs';

const src = f => readFileSync(new URL('../app/' + f, import.meta.url), 'utf8');
const css = src('styles/app.css') + src('styles/more.css');
const m = (state, clock) => ({ state, clock, home: { short: 'ARS', score: 2 }, away: { short: 'RMA', score: 4 } });

test('S1: settings rows have no floats, and nothing can widen the page', () => {
  assert.doesNotMatch(css, /float:/);
  assert.match(src('styles/app.css'), /html, body \{ overflow-x: clip; \}/);
  assert.doesNotMatch(src('views/settings.js'), /'legend'/);
});

test('S3: the title bar shows the score, with the minute only while live, isolated for Hebrew', () => {
  assert.equal(scoreLine(m('in', "67'")), "⁦ARS 2–4 RMA · 67'⁩");
  assert.equal(scoreLine(m('post', 'FT')), '⁦ARS 2–4 RMA⁩');
});

test('S3: pinned bars take their offsets from the title bar height', () => {
  assert.match(css, /--bar-h: calc\(54px \+ env\(safe-area-inset-top\)\)/); // 48 px of controls under the 6 px scarf band
  for (const sel of ['.tabs', '.daybar', '.table-tools', '.standings thead th']) {
    assert.match(css, new RegExp(`${sel.replace(/\./g, '\\.')} \\{ position: sticky; top: var\\(--(bar-h|pin)\\)`), sel);
  }
  assert.match(css, /\.group\[id\] \{ scroll-margin-top: calc\(var\(--pin\) \+ var\(--strip-h\)\); \}/);
});

test('L1: the layout check answers ESPN from the saved responses', () => {
  const S = 'https://site.api.espn.com/apis/site/v2/sports/soccer/';
  assert.ok(fixtureFor(S + 'eng.1/summary?event=401879212').header, 'a saved match');
  assert.ok(fixtureFor(S + 'uefa.champions/scoreboard?dates=20261209').events.some(e => e.status.type.state === 'in'), 'the live evening');
  assert.deepEqual(fixtureFor(S + 'eng.1/scoreboard?dates=20260101'), { events: [] }, 'an unsaved day has no matches');
  assert.ok(fixtureFor('https://site.web.api.espn.com/apis/common/v3/sports/soccer/eng.1/athletes/280555/overview'), 'a player overview');
  assert.equal(fixtureFor(S + 'eng.1/summary?event=1'), null, 'unknown: answered 404');
  assert.ok(ROUTES.includes('#/settings') && ROUTES.length >= 30);
});

test('the status bar colour follows the theme chosen in Settings, not only the device', () => {
  assert.match(src('app.js'), /meta\[name="theme-color"\]'\)\) m\.content = THEMES\[dark \? 'dark' : 'light'\]\[1\]/);
});

test('L6: check-layout takes --browser firefox|webkit, and the browser name is not read as a route filter', async () => {
  const { options } = await import('../scripts/check-layout.mjs');
  assert.deepEqual(options([]), { browser: 'chromium', only: undefined, live: false, crests: false, record: false });
  assert.deepEqual(options(['--browser', 'firefox']), { browser: 'firefox', only: undefined, live: false, crests: false, record: false });
  assert.deepEqual(options(['settings', '--browser', 'webkit', '--live']), { browser: 'webkit', only: 'settings', live: true, crests: false, record: false });
  assert.deepEqual(options(['--browser=webkit', 'about']), { browser: 'webkit', only: 'about', live: false, crests: false, record: false });
  assert.throws(() => options(['--browser', 'safari']), /firefox or webkit/);
});

test('L9: check-layout takes --crests (real crests from the ESPN image host), off unless asked', async () => {
  const { options } = await import('../scripts/check-layout.mjs');
  assert.equal(options([]).crests, false);
  assert.deepEqual(options(['matches', '--crests']), { browser: 'chromium', only: 'matches', live: false, crests: true, record: false });
  assert.deepEqual(options(['--crests', '--browser', 'firefox', 'my']), { browser: 'firefox', only: 'my', live: false, crests: true, record: false });
});
