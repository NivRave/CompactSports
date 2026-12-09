import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreboardWithFallback } from '../app/providers/index.js';

const espn = { id: 'espn', fetchScoreboard: async () => [{ id: 'e' }] };
const broken = { id: 'espn', fetchScoreboard: async () => { throw new Error('ESPN 403'); } };
const double = { id: 'double', name: 'Test double', attribution: 'Data from Test Double (licence X)', covers: slug => slug === 'ger.1', fetchScoreboard: async () => [{ id: 'f' }] };

test('E1: ESPN is used when it answers', async () => {
  assert.deepEqual(await scoreboardWithFallback('ger.1', '20261209', { primary: espn, fallback: double, enabled: true }), { matches: [{ id: 'e' }], source: null });
});

test('E1: the fallback answers when ESPN fails, carrying its attribution', async () => {
  assert.deepEqual(await scoreboardWithFallback('ger.1', '20261209', { primary: broken, fallback: double, enabled: true }),
    { matches: [{ id: 'f' }], source: { id: 'double', name: 'Test double', attribution: 'Data from Test Double (licence X)' } });
});

test('E1: off by default, competitions it does not cover, and no fallback configured all keep the ESPN error', async () => {
  await assert.rejects(scoreboardWithFallback('ger.1', 'x', { primary: broken, fallback: double, enabled: false }), /ESPN 403/);
  await assert.rejects(scoreboardWithFallback('eng.1', 'x', { primary: broken, fallback: double, enabled: true }), /ESPN 403/);
  await assert.rejects(scoreboardWithFallback('ger.1', 'x', { primary: broken, fallback: null, enabled: true }), /ESPN 403/);
});
