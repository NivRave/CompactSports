// Part 2 of design/2026-12-14-israeli-league-and-languages.md: the same La Liga match, scoreboard and table, saved
// in English, Spanish and Portuguese on 14 Dec 2026, must give the app the same decisions (G3, G10).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseSummary, parseScoreboard, parseStandings } from '../app/providers/espn.js';
import { pitchRows } from '../app/lib/pitch.js';
import { fx } from './helpers.js';

const LANGS = ['en', 'es', 'pt'];
const decisions = d => ({
  match: [d.match.state, d.match.phase, d.match.home.score, d.match.away.score],
  events: d.events.map(e => [e.minute, e.kind, e.teamId, !!e.second]),
  shots: d.shots.map(s => [s.team, s.x, s.y, s.outcome, !!s.penalty]),
  plays: d.plays.map(p => [p.team, p.x, p.type, p.minute]),
  lineups: d.lineups.map(l => [l.teamId, l.formation, l.starters.map(p => p.position), pitchRows(l)?.map(r => r.map(p => p.jersey))]),
  stats: d.stats.map(s => [s.key, s.label, s.home, s.away]),
});

test('G3: a match parsed in Spanish or Portuguese makes the same decisions as in English', () => {
  const [en, es, pt] = LANGS.map(l => decisions(parseSummary(fx(`summary-esp.1-401882849-${l}.json`), 'esp.1')));
  assert.ok(en.events.length > 5 && en.shots.length > 10 && en.plays.length > 50, 'the English copy has something to compare');
  assert.ok(en.lineups.every(l => l[3]), 'both line-ups fit the pitch');
  assert.deepEqual(es, en);
  assert.deepEqual(pt, en);
});

test('G3: scoreboard events and statuses are the same in every language', () => {
  const [en, es, pt] = LANGS.map(l => parseScoreboard(fx(`scoreboard-esp.1-20261209-${l}.json`), 'esp.1')
    .map(m => [m.id, m.state, m.phase, m.home.score, m.away.score, m.events.map(e => [e.minute, e.kind, e.teamId])]));
  assert.ok(en[0][5].length > 3);
  assert.deepEqual(es, en);
  assert.deepEqual(pt, en);
});

test('G3: zones are the same in every language, relegation places included', () => {
  const [en, es, pt] = LANGS.map(l => parseStandings(fx(`standings-esp.1-${l}.json`)).map(r => [r.rank, r.note?.kind ?? null]));
  assert.deepEqual(en.slice(-3).map(r => r[1]), ['down', 'down', 'down']);
  assert.ok(en.slice(0, 5).every(r => r[1] === 'ucl'));
  assert.deepEqual(es, en);
  assert.deepEqual(pt, en);
});

// G10: the words ESPN translates are never what a decision is made from. Team names are compared only within one
// response (shots to sides), and a zone's note description stays English in every language (the test above).
test('G10: no parser decides from type.text, label, detail, displayName or a status description', () => {
  const src = readFileSync(new URL('../app/providers/espn.js', import.meta.url), 'utf8');
  for (const fn of ['eventKind', 'shotOutcome', 'detailKind', 'positionCode', 'phaseOf', 'words', 'isSecondYellow']) {
    for (const call of src.matchAll(new RegExp(`\b${fn}\(([^)]*)\)`, 'g'))) {
      assert.doesNotMatch(call[1], /\.text\b|\.label\b|\.detail\b|displayName|description|abbreviation/, `${fn}(${call[1]})`);
    }
  }
  assert.doesNotMatch(src, /\.test\([^)]*\.(text|detail|shortDetail|displayName)\b/, 'no regular expression is tested against translated text');
});

test('G10: the long-text layout run makes every text at least half as long again, plural forms too', async () => {
  const { longer } = await import('../scripts/check-layout.mjs');
  assert.ok(longer('Matches').length >= 'Matches'.length * 1.5);
  assert.match(longer('Updated {n} min ago'), /^Updated \{n\} min ago /);
  assert.deepEqual(Object.keys(longer({ one: 'a {n}', other: 'b {n}' })), ['one', 'other']);
});
