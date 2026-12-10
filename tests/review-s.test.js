import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { scoreLine } from '../app/views/alerts.js';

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
  assert.match(css, /--bar-h: calc\(48px \+ env\(safe-area-inset-top\)\)/);
  for (const sel of ['.tabs', '.daybar', '.table-tools', '.standings thead th']) {
    assert.match(css, new RegExp(`${sel.replace(/\./g, '\\.')} \\{ position: sticky; top: var\\(--(bar-h|pin)\\)`), sel);
  }
  assert.match(css, /\.group\[id\] \{ scroll-margin-top: calc\(var\(--pin\) \+ var\(--strip-h\)\); \}/);
});
