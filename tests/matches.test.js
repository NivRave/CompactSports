import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pollAgain } from '../app/views/matches.js';

const g = (states, error) => ({ comp: { slug: 's', name: 'S' }, ...(error ? { error } : { matches: states.map(state => ({ state })) }) });

test('pollAgain: live keeps polling, a failed competition retries, otherwise stop', () => { // Review: failed group never retried
  assert.equal(pollAgain([g(['in']), g([], new Error('x'))]), 'live');
  assert.equal(pollAgain([g(['post']), g([], new Error('x'))]), 'retry');
  assert.equal(pollAgain([g(['post']), g(['pre'])]), 'stop');
});

import { statusLines, statusLong, finished } from '../app/views/matches.js';

const at = (h, min) => new Date(2026, 11, 9, h, min).toISOString();
const mk = (phase, extra = {}) => ({ phase, state: 'post', status: '', clock: '', date: at(21, 0), ...extra });
const now = new Date(2026, 11, 9, 18, 0).getTime();

test('F1/F2: status column lines for each phase', () => {
  assert.deepEqual(statusLines(mk('scheduled', { state: 'pre', date: at(19, 45) }), now), ['19:45']);
  assert.deepEqual(statusLines(mk('live', { state: 'in', clock: "67'" }), now), ["67'"]);
  assert.deepEqual(statusLines(mk('halftime', { state: 'in', clock: "45'" }), now), ['HT']);
  assert.deepEqual(statusLines(mk('ft'), now), ['FT']);
  assert.deepEqual(statusLines(mk('aet'), now), ['AET']);
  assert.deepEqual(statusLines(mk('pens'), now), ['Pens']);
  assert.deepEqual(statusLines(mk('postponed'), now), ['Postp.']);
  assert.deepEqual(statusLines(mk('cancelled'), now), ['Canc.']);
  assert.deepEqual(statusLines(mk('delayed', { state: 'pre' }), now), ['Delayed']);
  assert.deepEqual(statusLines(mk('abandoned', { clock: "60'" }), now), ["Aband. 60'"]);
  assert.deepEqual(statusLines(mk('other', { status: 'Odd' }), now), ['Odd']);
});

test('F2: suspended shows the minute, plus the resumption time while it is in the future', () => {
  assert.deepEqual(statusLines(mk('suspended', { clock: "33'" }), now), ["Susp. 33'", '21:00']);
  assert.deepEqual(statusLines(mk('suspended', { clock: "33'", date: at(17, 0) }), now), ["Susp. 33'"]);
  assert.equal(statusLong(mk('suspended', { clock: "33'" }), now), "Suspended at 33' · resumes 21:00");
  assert.equal(statusLong(mk('postponed'), now), 'Postponed');
  assert.equal(statusLong(mk('ft'), now), 'Full time');
});

test('F2: only finished matches have a winner', () => {
  assert.equal(finished(mk('ft')), true);
  assert.equal(finished(mk('pens')), true);
  assert.equal(finished(mk('suspended')), false);
  assert.equal(finished(mk('abandoned')), false);
});
