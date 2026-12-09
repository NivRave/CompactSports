import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildIcs, cardLines, pipMatches } from '../app/lib/share.js';
import { exportPrefs, importPrefs, DEFAULTS } from '../app/lib/prefs.js';

const match = (over = {}) => ({
  id: '401915367', slug: 'uefa.champions', date: '2026-12-09T20:00Z', state: 'pre', phase: 'scheduled', status: 'Scheduled', clock: '',
  home: { id: '359', name: 'Arsenal', short: 'ARS', score: null }, away: { id: '86', name: 'Real Madrid', short: 'RMA', score: null }, comp: 'UEFA Champions League', ...over,
});

test('C4: one match as an .ics event, CRLF lines, two hours long, stable UID', () => {
  const ics = buildIcs([match()], new Date(Date.UTC(2026, 11, 9, 16, 0)));
  const lines = ics.split('\r\n');
  assert.equal(lines[0], 'BEGIN:VCALENDAR'); assert.equal(lines.at(-2), 'END:VCALENDAR'); assert.equal(lines.at(-1), '');
  assert.ok(lines.includes('UID:401915367@compactsports'));
  assert.ok(lines.includes('DTSTART:20261209T200000Z'));
  assert.ok(lines.includes('DTEND:20261209T220000Z'));
  assert.ok(lines.includes('DTSTAMP:20261209T160000Z'));
  assert.ok(lines.includes('SUMMARY:Arsenal v Real Madrid'));
  assert.ok(lines.includes('DESCRIPTION:UEFA Champions League'));
  assert.ok(!ics.includes('\n') || ics.split('\n').every(l => l === '' || l.endsWith('\r') || l === ics.split('\r\n').at(-1)), 'CRLF only');
});

test('C4: escaping and folding long lines at 75 octets', () => {
  const ics = buildIcs([match({ home: { id: '1', name: 'A, B; C\\D', short: 'A' }, comp: 'x'.repeat(100) })]);
  assert.ok(ics.includes('SUMMARY:A\\, B\\; C\\\\D v Real Madrid'));
  const raw = ics.split('\r\n');
  assert.ok(raw.every(l => new TextEncoder().encode(l).length <= 75));
  assert.ok(raw.some(l => l.startsWith(' ')), 'continuation lines start with a space');
  assert.equal(buildIcs([]).includes('BEGIN:VEVENT'), false);
});

test('C4: finished or undated matches are left out of a fixtures file', () => {
  const ics = buildIcs([match(), match({ id: '2', phase: 'ft', state: 'post' }), match({ id: '3', date: '' })]);
  assert.equal(ics.split('BEGIN:VEVENT').length - 1, 1);
});

test('C3: share card text for finished, live and upcoming matches', () => {
  assert.deepEqual(cardLines(match({ phase: 'ft', state: 'post', status: 'FT', home: { name: 'Arsenal', short: 'ARS', score: 2 }, away: { name: 'Real Madrid', short: 'RMA', score: 1 } })),
    { comp: 'UEFA Champions League', score: '2 – 1', status: 'Full time', home: 'Arsenal', away: 'Real Madrid' });
  assert.equal(cardLines(match({ phase: 'live', state: 'in', clock: "67'", home: { name: 'A', score: 0 }, away: { name: 'B', score: 0 } })).status, "Live · 67'");
  assert.equal(cardLines(match()).score, 'v');
});

test('C2: floating scoreboard shows followed live matches first, then other live ones, at most six', () => {
  const live = id => match({ id, state: 'in', phase: 'live', home: { id: 'h' + id, name: 'H', score: 0 }, away: { id: 'a' + id, name: 'A', score: 0 } });
  const all = [live('1'), live('2'), match({ id: '3' }), live('4'), live('5'), live('6'), live('7'), live('8')];
  const picked = pipMatches(all, ['h5']);
  assert.deepEqual(picked.map(m => m.id), ['5', '1', '2', '4', '6', '7']);
  assert.deepEqual(pipMatches([match()], []), []);
});

test('C7: export and import settings', () => {
  const p = { ...DEFAULTS, theme: 'dark', teams: [{ id: '359', name: 'Arsenal', short: 'ARS', logo: null, color: '#e20520', altColor: null, league: 'eng.1' }], primary: '359' };
  const text = exportPrefs(p);
  assert.equal(JSON.parse(text).app, 'CompactSports');
  assert.deepEqual(importPrefs(text), p);
  assert.throws(() => importPrefs('not json'), /not a CompactSports settings file/);
  assert.throws(() => importPrefs(JSON.stringify({ app: 'Other', prefs: {} })), /not a CompactSports settings file/);
  assert.deepEqual(importPrefs(JSON.stringify({ app: 'CompactSports', version: 1, prefs: { theme: 'neon', time: '12' } })), { ...DEFAULTS, time: '12' }, 'bad values fall back');
});
