import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fx } from './helpers.js';
import { zoneKind, parseStandings } from '../app/providers/espn.js';
import { zoneRows, leaderLabel } from '../app/lib/zones.js';
import { contrast } from '../app/lib/colour.js';

// P3: zones were a 3 px edge in three colours. Each zone now has its own colour and reads as a block.
test('P3: ESPN\'s notes map to distinct zone kinds', () => {
  const cases = {
    'Champions League': 'ucl', 'Champions League qualifying': 'ucl', 'Europa League': 'uel', 'Conference League qualifying': 'uecl',
    'Relegation playoff': 'relpo', 'Relegation': 'down', 'Relegated': 'down', 'Promotion': 'promo', 'Promotion playoff': 'promo',
    'Qualifies for round of 16': 'ucl', 'Knockout phase playoffs - seeded': 'uel', 'Knockout phase playoffs - unseeded': 'uel',
    'Something new': 'other',
  };
  for (const [desc, kind] of Object.entries(cases)) assert.equal(zoneKind(desc), kind, desc);
  assert.equal(zoneKind('Eliminated'), null);
  assert.equal(zoneKind(''), null);
});

const zoneOf = r => r.note;

test('P3: rows grouped into zone blocks, a block starting where the zone changes; 1st is the leader', () => {
  const rows = parseStandings(fx('standings-ger.1.json'));
  const z = zoneRows(rows, zoneOf, 34);
  assert.deepEqual(z.slice(0, 5).map(x => x.kind), ['champion', 'ucl', 'ucl', 'ucl', 'uel']);
  assert.equal(z[0].label, 'Leader');
  assert.deepEqual(z.map((x, i) => x.start && i).filter(Number.isInteger), [0, 1, 4, 6, 7, 15, 16]);
  assert.equal(z[15].kind, 'relpo'); assert.equal(z[17].kind, 'down');
  assert.equal(z[10].kind, null);
});

test('P3: first place is "Champion" once the season is over or the title is decided, else "Leader"', () => {
  const t = (p1, pl1, p2, pl2) => [{ points: p1, played: pl1 }, { points: p2, played: pl2 }];
  assert.equal(leaderLabel(t(31, 14, 27, 14), 38), 'Leader');
  assert.equal(leaderLabel(t(90, 38, 80, 38), 38), 'Champion', 'season complete');
  assert.equal(leaderLabel(t(90, 35, 80, 35), 38), 'Champion', '10 clear with 9 points left');
  assert.equal(leaderLabel(t(88, 35, 80, 35), 38), 'Leader', 'still catchable');
  assert.equal(leaderLabel([], 38), null);
});

test('P3: zone colours are tokens in both themes, readable as UI (3:1) on every surface', () => {
  const css = readFileSync(new URL('../app/styles/tokens.css', import.meta.url), 'utf8');
  const light = css.split('@media')[0], dark = css.split(':root[data-theme="dark"] {')[1];
  for (const [block, bgs] of [[light, ['#f8fafc', '#ffffff', '#e9eef6']], [dark, ['#0b1220', '#111a2e', '#1a2540']]]) {
    for (const k of ['champion', 'ucl', 'uel', 'uecl', 'promo', 'relpo', 'down', 'other']) {
      const c = new RegExp(`--zone-${k}:[ ]*(#[0-9A-Fa-f]{6})`).exec(block)?.[1]?.toLowerCase();
      assert.ok(c, k);
      for (const bg of bgs) assert.ok(contrast(c, bg) >= 3, `${k} ${c} on ${bg}`);
    }
  }
});
