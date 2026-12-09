import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayKey, addDays, dayLabel, orderGroups, kickoffTime } from '../app/lib/day.js';

test('dayKey uses local date', () => assert.equal(dayKey(new Date(2026, 11, 9, 23, 30)), '20261209'));

test('addDays crosses month and year', () => {
  assert.equal(addDays('20261209', -1), '20261208');
  assert.equal(addDays('20261231', 1), '20270101');
  assert.equal(addDays('20260301', -1), '20260228');
});

test('dayLabel', () => {
  assert.equal(dayLabel('20261209', '20261209'), 'Today');
  assert.equal(dayLabel('20261210', '20261209'), 'Tomorrow');
  assert.equal(dayLabel('20261208', '20261209'), 'Yesterday');
  assert.equal(dayLabel('20261215', '20261209'), 'Tue 15 Dec');
});

const m = (id, state, date) => ({ id, state, date, home: {}, away: {}, events: [] });

test('orderGroups: live groups first, live matches first, then kickoff; empty dropped; failed kept', () => { // Review Focus 3
  const comp = name => ({ slug: name, name });
  const groups = [
    { comp: comp('A'), matches: [m('a1', 'pre', '2026-12-09T20:00Z'), m('a2', 'pre', '2026-12-09T17:00Z')] },
    { comp: comp('B'), matches: [m('b1', 'post', '2026-12-09T15:00Z'), m('b2', 'in', '2026-12-09T18:00Z')] },
    { comp: comp('C'), matches: [] },
    { comp: comp('D'), error: new Error('ESPN 500') },
  ];
  const out = orderGroups(groups);
  assert.deepEqual(out.map(g => g.comp.name), ['B', 'A', 'D']);
  assert.deepEqual(out[0].matches.map(x => x.id), ['b2', 'b1']);
  assert.deepEqual(out[1].matches.map(x => x.id), ['a2', 'a1']);
  assert.equal(out[2].error.message, 'ESPN 500');
  assert.equal(groups[0].matches[0].id, 'a1'); // input not mutated
});

test('a missing or invalid date never throws', () => { // Review: empty date froze Matches
  assert.equal(kickoffTime(''), '');
  assert.equal(kickoffTime(undefined), '');
  assert.equal(dayKey(new Date('')), null);
});
