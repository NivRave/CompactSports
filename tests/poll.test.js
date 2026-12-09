import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startPoll, backoffDelay } from '../app/lib/poll.js';

const flush = () => new Promise(r => setImmediate(r));
const fakes = (hidden = false) => {
  const doc = Object.assign(new EventTarget(), { hidden });
  const timers = [];
  const setT = (fn, ms) => { timers.push({ fn, ms, cleared: false }); return timers.length - 1; };
  const clearT = id => { timers[id].cleared = true; };
  return { doc, timers, opts: { doc, setT, clearT } };
};

test('backoffDelay doubles and caps', () => {
  assert.deepEqual([1, 2, 3, 4].map(f => backoffDelay(f, 30_000)), [60_000, 120_000, 240_000, 300_000]);
});

test('startPoll repeats on true, backs off on error, stops on false', async () => {
  const { timers, opts } = fakes();
  const results = [() => true, () => { throw new Error('net'); }, () => false];
  let calls = 0;
  startPoll(async () => results[calls++](), 30_000, opts);
  await flush();
  assert.deepEqual(timers.map(t => t.ms), [30_000]);
  timers[0].fn(); await flush();
  assert.deepEqual(timers.map(t => t.ms), [30_000, 60_000]);
  timers[1].fn(); await flush();
  assert.equal(calls, 3);
  assert.equal(timers.length, 2);
});

test('startPoll pauses while hidden and runs on visible', async () => {
  const { doc, timers, opts } = fakes(true);
  let calls = 0;
  startPoll(async () => { calls++; return true; }, 30_000, opts);
  await flush();
  assert.equal(calls, 1); assert.equal(timers.length, 0);
  doc.hidden = false; doc.dispatchEvent(new Event('visibilitychange')); await flush();
  assert.equal(calls, 2); assert.deepEqual(timers.map(t => t.ms), [30_000]);
  doc.hidden = true; doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(timers[0].cleared, true);
});

test('startPoll stop() cancels the timer and the listener', async () => {
  const { doc, timers, opts } = fakes();
  let calls = 0;
  const stop = startPoll(async () => { calls++; return true; }, 30_000, opts);
  await flush();
  stop();
  assert.equal(timers[0].cleared, true);
  doc.dispatchEvent(new Event('visibilitychange')); await flush();
  assert.equal(calls, 1);
});

test('run receives active(), which turns false once stopped', async () => { // Review: stale render after navigation
  const { opts } = fakes();
  let active;
  const stop = startPoll(async ({ active: a }) => { active = a; return false; }, 30_000, opts);
  await flush();
  assert.equal(active(), true);
  stop();
  assert.equal(active(), false);
});
