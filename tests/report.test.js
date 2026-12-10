import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CONTACT } from '../app/config.js';

const APP = new URL('../app/', import.meta.url);
const files = (d = '') => readdirSync(new URL(d, APP), { withFileTypes: true }).flatMap(e => (e.isDirectory() ? files(d + e.name + '/') : [d + e.name]));
const text = files().filter(f => /\.(js|css|html|webmanifest)$/.test(f)).map(f => [f, readFileSync(new URL(f, APP), 'utf8')]);

test('B1: contact details live in config.js, the address in two parts', () => {
  assert.equal(CONTACT.repo, 'https://github.com/NivRave/CompactSports');
  assert.equal(CONTACT.issues, false, 'the repository is private');
  assert.ok(Array.isArray(CONTACT.email) && CONTACT.email.length === 2 && CONTACT.email.every(p => p && !p.includes('@')));
});

test('B1: no other file in app/ holds the repository address', () => {
  assert.deepEqual(text.filter(([f, s]) => f !== 'config.js' && /github\.com\/NivRave/i.test(s)).map(([f]) => f), []);
});

test('B2: #/report is a route, and the address is joined only when used', async () => {
  const { parseRoute, href } = await import('../app/lib/router.js');
  const { contactEmail } = await import('../app/lib/report.js');
  assert.deepEqual(parseRoute('#/report'), { name: 'report' });
  assert.equal(href.report(), '#/report');
  assert.equal(contactEmail({ email: ['a.b+c', 'example.org'] }), 'a.b+c@example.org');
  assert.equal(contactEmail({ email: null }), null, 'no email configured: the channel is hidden');
});

// A report environment as the page would gather it; personal values planted to prove they never leak.
export const ENV = {
  app: 'cs-shell-v21', page: '#/competition/eng.1/table',
  now: new Date('2026-12-10T07:41:05Z'), offset: 120, timeZone: 'Asia/Jerusalem',
  lang: 'he', dark: true, standalone: true, width: 360, height: 800, dpr: 3,
  ua: 'Mozilla/5.0 (Linux; Android 15) Chrome/143', online: true,
  prefs: {
    theme: 'auto', dataSaver: false, refresh: 30, spoilers: 'followed', teamColours: true, time: '24', sports: { nba: false },
    teams: [{ id: '359', name: 'Arsenal' }, { id: '364', name: 'Liverpool' }, { id: '86', name: 'Real Madrid' }],
    players: [{ id: '1', name: 'Bukayo Saka' }, { id: '2', name: 'Declan Rice' }], comps: ['eng.1'], extra: [{ slug: 'isr.1', name: "Ligat Ha'Al" }],
    relay: 'https://relay.example.net', alertMatches: ['401'],
  },
  failed: [], error: null,
};

test('B3: the details block, in English, with only what reproduces a problem', async () => {
  const { reportDetails } = await import('../app/lib/report.js');
  assert.deepEqual(reportDetails(ENV), [
    'App: cs-shell-v21',
    'Page: #/competition/eng.1/table',
    'Time: 2026-12-10T09:41:05+02:00 (Asia/Jerusalem)',
    'Language: he',
    'Theme: auto → dark',
    'Display: installed app, 360 × 800, pixel ratio 3',
    'Browser: Mozilla/5.0 (Linux; Android 15) Chrome/143',
    'Online: yes',
    'Settings: data saver off, refresh 30 s, spoiler-free followed, team colours on, time 24-hour, basketball off',
    'Followed: 3 teams, 2 players',
  ]);
  const lines = reportDetails({ ...ENV, app: null, offset: -300, timeZone: 'America/New_York', dark: false, standalone: false, online: false,
    prefs: { ...ENV.prefs, theme: 'light', refresh: 0, teams: [{ id: '1', name: 'X' }], players: [] } });
  assert.ok(lines.includes('App: unknown'));
  assert.ok(lines.includes('Time: 2026-12-10T02:41:05-05:00 (America/New_York)'));
  assert.ok(lines.includes('Theme: light → light'));
  assert.ok(lines.includes('Display: browser tab, 360 × 800, pixel ratio 3'));
  assert.ok(lines.includes('Online: no'));
  assert.ok(lines.some(l => l.includes('refresh manual')));
  assert.ok(lines.includes('Followed: 1 team, 0 players'));
});

test('B3: failed requests and a crash are listed when present', async () => {
  const { reportDetails } = await import('../app/lib/report.js');
  const error = { name: 'TypeError', message: "Cannot read properties of undefined (reading 'home')",
    stack: "TypeError: Cannot read properties of undefined (reading 'home')\n    at header (match.js:71:9)\n    at load (match.js:310:5)\n    at async run (poll.js:20:3)\n    at async tick (poll.js:40:1)" };
  const lines = reportDetails({ ...ENV, failed: [{ time: '09:40:12', what: 'eng.1 scoreboard 20261210', status: 503 }, { time: '09:40:45', what: 'eng.1 standings', status: 'network' }], error });
  assert.deepEqual(lines.slice(10), [
    'Recent failed requests:',
    '  09:40:12 eng.1 scoreboard 20261210 (503)',
    '  09:40:45 eng.1 standings (network)',
    "Error: TypeError: Cannot read properties of undefined (reading 'home')",
    '  at header (match.js:71:9)',
    '  at load (match.js:310:5)',
    '  at async run (poll.js:20:3)',
  ]);
});
