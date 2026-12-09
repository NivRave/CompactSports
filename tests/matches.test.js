import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pollAgain } from '../app/views/matches.js';

const g = (states, error) => ({ comp: { slug: 's', name: 'S' }, ...(error ? { error } : { matches: states.map(state => ({ state })) }) });

test('pollAgain: live keeps polling, a failed competition retries, otherwise stop', () => { // Review: failed group never retried
  assert.equal(pollAgain([g(['in']), g([], new Error('x'))]), 'live');
  assert.equal(pollAgain([g(['post']), g([], new Error('x'))]), 'retry');
  assert.equal(pollAgain([g(['post']), g(['pre'])]), 'stop');
});
