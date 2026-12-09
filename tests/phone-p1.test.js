import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fx } from './helpers.js';
import { eventKind, parseSummary } from '../app/providers/espn.js';
import { iconName, runningScores, headerStatus } from '../app/lib/events.js';

// P1: every event kind gets its own icon: a goal is a ball, not a white dot.
test('P1: event kinds from ESPN\'s wording, including the rarer ones', () => {
  assert.equal(eventKind('Goal - Header'), 'goal');
  assert.equal(eventKind('Penalty - Scored'), 'penalty');
  assert.equal(eventKind('Own Goal'), 'own-goal');
  assert.equal(eventKind('Penalty - Missed'), 'pen-missed');
  assert.equal(eventKind('Penalty - Saved'), 'pen-missed');
  assert.equal(eventKind('Goal Disallowed'), 'no-goal');
  assert.equal(eventKind('Second Yellow Card'), 'red', 'a second yellow is a red card for counting');
  assert.equal(eventKind('Substitution'), 'sub');
});

test('P1: each event shows a distinct icon', () => {
  const name = (kind, extra = {}) => iconName({ kind, ...extra });
  const names = [name('goal'), name('penalty'), name('own-goal'), name('pen-missed'), name('yellow'), name('red'), name('red', { second: true }), name('sub')];
  assert.deepEqual(names, ['ball', 'ball-pen', 'ball-og', 'ball-miss', 'card-yellow', 'card-red', 'card-second', 'sub']);
  assert.equal(name('no-goal'), 'ball-miss');
});

test('P1: the score after each goal, own goals counted for the side ESPN credits', () => {
  const d = parseSummary(fx('summary-eng.1-401879212.json'), 'eng.1');
  const scores = runningScores(d.events, d.match).filter(Boolean);
  assert.deepEqual(scores, ['1–0', '1–1', '2–1', '2–2']);
  assert.equal(runningScores(d.events, d.match).length, d.events.length);
});

test('P1: the header status shows the date only when the match is not today', () => {
  const now = new Date('2026-12-09T21:00Z');
  const m = (phase, state, date = '2026-12-09T20:00Z') => ({ phase, state, date, clock: "67'", status: '' });
  assert.equal(headerStatus(m('halftime', 'in'), now, () => 'Half time', () => 'Wed 9 Dec'), 'Half time');
  assert.equal(headerStatus(m('live', 'in'), now, () => "67'", () => 'Wed 9 Dec'), "67'");
  assert.equal(headerStatus(m('ft', 'post'), now, () => 'Full time', () => 'Wed 9 Dec'), 'Full time');
  assert.equal(headerStatus(m('ft', 'post', '2026-12-06T15:00Z'), now, () => 'Full time', () => 'Sun 6 Dec'), 'Full time · Sun 6 Dec');
  assert.equal(headerStatus(m('scheduled', 'pre', '2026-12-12T15:00Z'), now, () => '', () => 'Sat 12 Dec'), 'Sat 12 Dec');
});

test('P1: icons are drawn locally, never emoji', () => {
  const src = readFileSync(new URL('../app/views/icons.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
  assert.doesNotMatch(src, /https?:\/\//);
});

test('N5: events keep ESPN\'s order (period and sequence), never re-sorted by the minute text', () => {
  const raw = fx('summary-eng.1-401879212.json');
  const d = parseSummary(raw, 'eng.1');
  const order = (raw.keyEvents ?? []).filter(k => eventKind(k.type?.text)).map(k => k.clock?.displayValue);
  assert.deepEqual(d.events.map(e => e.minute), order);
});
