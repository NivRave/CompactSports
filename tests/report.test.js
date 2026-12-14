import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CONTACT } from '../app/config.js';

const APP = new URL('../app/', import.meta.url);
const files = (d = '') => readdirSync(new URL(d, APP), { withFileTypes: true }).flatMap(e => (e.isDirectory() ? files(d + e.name + '/') : [d + e.name]));
const text = files().filter(f => /\.(js|css|html|webmanifest)$/.test(f)).map(f => [f, readFileSync(new URL(f, APP), 'utf8')]);

test('B1: contact details live in config.js, the address in two parts', () => {
  assert.equal(CONTACT.repo, 'https://github.com/NivRave/CompactSports');
  assert.equal(CONTACT.issues, true, 'the repository is public (13 Dec 2026)');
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

const ME = { email: ['me', 'example.org'], repo: 'https://github.com/someone/app', issues: false };
const EN = ['What happened:', 'What did you expect:'];
const rawBody = link => link.split('&body=')[1];

test('B4: the email has a subject, two prompts, then the details, encoded with CRLF line breaks', async () => {
  const { mailtoLink, reportDetails } = await import('../app/lib/report.js');
  const details = reportDetails(ENV);
  const link = mailtoLink(ME, details, EN, ENV.page);
  assert.ok(link.startsWith('mailto:me@example.org?subject=CompactSports%3A%20problem%20on%20%23%2Fcompetition%2Feng.1%2Ftable&body='));
  assert.ok(rawBody(link).includes('%0D%0A') && !/(?<!%0D)%0A/.test(rawBody(link)), 'every line break is %0D%0A');
  assert.equal(decodeURIComponent(rawBody(link)).replace(/\r\n/g, '\n'), `What happened:\n\n\nWhat did you expect:\n\n\n${details.join('\n')}`);
  assert.ok(link.length <= 1900);
});

test('B4: details switched off, Hebrew prompts, and no address configured', async () => {
  const { mailtoLink, reportDetails } = await import('../app/lib/report.js');
  const he = (await import('../app/i18n/he.js')).default;
  const off = decodeURIComponent(rawBody(mailtoLink(ME, null, EN, '#/')));
  assert.ok(!off.includes('App:') && off.startsWith('What happened:'));
  const hebrew = mailtoLink(ME, reportDetails(ENV), [he['What happened:'], he['What did you expect:']], ENV.page);
  assert.ok(hebrew.length <= 1900, `Hebrew link is ${hebrew.length} characters`);
  assert.ok(decodeURIComponent(rawBody(hebrew)).includes(he['What happened:']) && decodeURIComponent(rawBody(hebrew)).includes('Browser:'), 'short Hebrew prompts leave room for every line');
  assert.equal(mailtoLink({ ...ME, email: null }, reportDetails(ENV), EN, '#/'), null);
});

test('B4: a link over 1,900 characters drops Settings, then Followed, then Browser', async () => {
  const { mailtoLink, reportDetails } = await import('../app/lib/report.js');
  const has = (link, label) => decodeURIComponent(rawBody(link)).includes(label);
  const fill = n => reportDetails({ ...ENV, failed: Array.from({ length: n }, (_, i) => ({ time: '09:40:1' + (i % 10), what: 'eng.1 scoreboard 2026121' + (i % 10), status: 503 })) });
  const sizes = [...Array(40).keys()].map(n => [n, mailtoLink(ME, fill(n), EN, ENV.page)]);
  const first = (pred) => sizes.find(([, l]) => pred(l))?.[1];
  const a = first(l => !has(l, 'Settings:')), b = first(l => !has(l, 'Followed:')), c = first(l => !has(l, 'Browser:'));
  assert.ok(a && has(a, 'Followed:') && has(a, 'Browser:'), 'Settings goes first');
  assert.ok(b && !has(b, 'Settings:') && has(b, 'Browser:'), 'then Followed');
  assert.ok(c && !has(c, 'Settings:') && !has(c, 'Followed:'), 'then Browser');
  for (const [, l] of sizes) assert.ok(l.length <= 1900, `${l.length} characters`);
  assert.ok(has(sizes.at(-1)[1], 'App:'), 'past the three, lines go from the end, so the top lines stay');
});

test('B5: an issue link only while issues are on, prefilling the bug form, within 1,900 characters', async () => {
  const { issueLink, reportDetails } = await import('../app/lib/report.js');
  const details = reportDetails(ENV);
  assert.equal(issueLink(ME, details, ENV.page), null, 'issues off: no link');
  const link = issueLink({ ...ME, issues: true }, details, ENV.page);
  const u = new URL(link);
  assert.equal(u.origin + u.pathname, 'https://github.com/someone/app/issues/new');
  assert.equal(u.searchParams.get('template'), 'bug.yml');
  assert.equal(u.searchParams.get('title'), 'CompactSports: problem on #/competition/eng.1/table');
  assert.equal(u.searchParams.get('details'), details.join('\n'));
  assert.equal(new URL(issueLink({ ...ME, issues: true }, null, '#/')).searchParams.get('details'), null, 'details off: no details field');
  const long = reportDetails({ ...ENV, ua: 'x'.repeat(3000) });
  assert.ok(issueLink({ ...ME, issues: true }, long, ENV.page).length <= 1900);
});

test('B5: the bug form has a details field the link fills, and an idea form exists', () => {
  const read = f => readFileSync(new URL('../.github/ISSUE_TEMPLATE/' + f, import.meta.url), 'utf8');
  assert.match(read('bug.yml'), /id: details/);
  assert.match(read('bug.yml'), /id: what/);
  assert.match(read('bug.yml'), /id: expected/);
  assert.match(read('idea.yml'), /id: idea/);
  assert.match(read('config.yml'), /blank_issues_enabled/);
});

test('L1: every issue link names an existing form, and every field it fills is an id in that form', async () => {
  const { issueLink, reportDetails } = await import('../app/lib/report.js');
  const details = reportDetails(ENV);
  for (const idea of [false, true]) for (const d of [details, null]) {
    const u = new URL(issueLink(CONTACT, d, ENV.page, idea));
    assert.equal(u.origin + u.pathname, CONTACT.repo + '/issues/new');
    const form = readFileSync(new URL('../.github/ISSUE_TEMPLATE/' + u.searchParams.get('template'), import.meta.url), 'utf8');
    const ids = [...form.matchAll(/^\s*id: (\S+)/gm)].map(m => m[1]);
    for (const k of u.searchParams.keys()) if (k !== 'template' && k !== 'title') assert.ok(ids.includes(k), `${u.searchParams.get('template')} has no field "${k}"`);
  }
});

test('B6: a crash is offered to the report from that page only, in memory', async () => {
  const { noteCrash, crashFor } = await import('../app/lib/report.js');
  assert.equal(crashFor('#/about'), null);
  const err = new Error('boom');
  noteCrash('#/about', err);
  assert.equal(crashFor('#/about'), err);
  assert.equal(crashFor('#/settings'), null, 'a report from another page carries no error');
});

test('B6: failed screens, the crash screen and not-found offer a report; the Matches list does not', () => {
  const src = f => readFileSync(new URL('../app/' + f, import.meta.url), 'utf8');
  assert.match(src('views/dom.js'), /export const failNote = [\s\S]{0,200}onLine/, 'only when online');
  assert.match(src('views/dom.js'), /export const downNote = [\s\S]{0,40}failNote\(/, 'V32: the all-failed note is a failNote too');
  for (const f of ['views/matches.js', 'views/competitions.js', 'views/schedule.js', 'views/insights.js', 'views/ticker.js', 'views/match.js', 'views/team.js', 'views/myteam.js', 'views/compare.js', 'views/search.js']) {
    assert.match(src(f), /failNote\(|downNote\(/, f);
  }
  assert.match(src('app.js'), /catch \(err\) \{[\s\S]{0,400}noteCrash\(/);
  assert.match(src('app.js'), /const notFound[\s\S]{0,400}href\.report\(\)/);
  assert.doesNotMatch(src('views/matches.js').split('function groupsView')[1]?.split('\nexport')[0] ?? '', /report/i, 'no report link in match rows');
});

test('B3: a plain Error is not labelled twice', async () => {
  const { reportDetails } = await import('../app/lib/report.js');
  const lines = reportDetails({ ...ENV, error: { name: 'Error', message: 'test crash', stack: 'Error: test crash\n    at render (about.js:1:34)' } });
  assert.deepEqual(lines.slice(-2), ['Error: test crash', '  at render (about.js:1:34)']);
});

test('B7: the provider remembers the last five failed requests, as labels, in memory', async () => {
  const espn = await import('../app/providers/espn.js');
  const real = globalThis.fetch;
  try {
    globalThis.fetch = async () => ({ ok: false, status: 503, json: async () => ({}) });
    await assert.rejects(espn.fetchStandings('eng.1'));
    await assert.rejects(espn.fetchScoreboard('eng.1', '20261210'));
    await assert.rejects(espn.fetchSearch('my secret team name', 'team'));
    globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
    await assert.rejects(espn.fetchSummary('eng.1', '401879212'));
    const log = espn.failedRequests();
    assert.deepEqual(log.map(f => [f.what, f.status]), [
      ['eng.1 standings', 503], ['eng.1 scoreboard 20261210', 503], ['search', 503], ['eng.1 summary 401879212', 'network']]);
    assert.ok(log.every(f => /^\d\d:\d\d:\d\d$/.test(f.time)));
    assert.ok(!JSON.stringify(log).includes('espn.com') && !JSON.stringify(log).includes('secret'), 'labels, not addresses or search text');
    for (let i = 0; i < 6; i++) await assert.rejects(espn.fetchStatistics('ger.1'));
    assert.equal(espn.failedRequests().length, 5, 'only the last five');
    globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ children: [] }) });
    await espn.fetchStandings('eng.1').catch(() => {});
    assert.equal(espn.failedRequests().length, 5, 'successes are not logged');
  } finally { globalThis.fetch = real; }
});

test('B9: no file in app/ holds a complete email address, and no document holds the contact address', () => {
  const full = /[\w.+-]+@[\w-]+(\.[\w-]+)*\.[a-z]{2,}/i;
  assert.deepEqual(text.filter(([, s]) => full.test(s)).map(([f]) => f), []);
  const address = CONTACT.email.join('@');
  const ROOT = new URL('../', import.meta.url);
  const docs = d => readdirSync(new URL(d, ROOT), { withFileTypes: true })
    .flatMap(e => (e.name === 'node_modules' || e.name.startsWith('.git') && e.name !== '.github' ? [] : e.isDirectory() ? docs(d + e.name + '/') : [d + e.name]))
    .filter(f => /\.(md|yml|json)$/.test(f));
  assert.deepEqual(docs('').filter(f => readFileSync(new URL(f, ROOT), 'utf8').includes(address)), []);
});

test('B9: a report never holds a followed name, the relay address or a push subscription', async () => {
  const { reportDetails, mailtoLink, issueLink } = await import('../app/lib/report.js');
  const env = { ...ENV, prefs: { ...ENV.prefs, subscription: { endpoint: 'https://fcm.googleapis.com/fcm/send/SECRET' } } };
  const details = reportDetails(env);
  const all = [details.join('\n'), decodeURIComponent(mailtoLink(ME, details, EN, ENV.page)), decodeURIComponent(issueLink({ ...ME, issues: true }, details, ENV.page))].join('\n');
  for (const secret of ['Arsenal', 'Liverpool', 'Real Madrid', 'Saka', 'Declan Rice', 'Ligat', 'isr.1', 'relay.example.net', 'SECRET', 'fcm.googleapis']) {
    assert.ok(!all.includes(secret), `report leaks "${secret}"`);
  }
});

test('B9: the layout check covers the report page and About; nothing in app/ is a form that submits', async () => {
  const { ROUTES } = await import('../scripts/check-layout.mjs');
  assert.ok(ROUTES.includes('#/report') && ROUTES.includes('#/about'));
  assert.deepEqual(text.filter(([, s]) => /<form\b|h\('form'/.test(s)).map(([f]) => f), []);
});

// Node tests import only some views, so a syntax error in another one would pass npm test (it happened in B2).
test('B9: every script in app/ parses', async () => {
  const { spawnSync } = await import('node:child_process');
  const bad = files().filter(f => f.endsWith('.js'))
    .filter(f => spawnSync(process.execPath, ['--check', new URL(f, APP).pathname.replace(/^\/(\w:)/, '$1')]).status !== 0);
  assert.deepEqual(bad, []);
});

test('Feedback: #/report/idea is the idea page, with its own subject and GitHub form', async () => {
  const { parseRoute, href } = await import('../app/lib/router.js');
  const { mailtoLink, issueLink } = await import('../app/lib/report.js');
  assert.deepEqual(parseRoute('#/report/idea'), { name: 'report', idea: true });
  assert.equal(href.report(true), '#/report/idea');
  assert.equal(parseRoute('#/report/other').name, 'notfound');
  const mail = mailtoLink(ME, null, ['Your idea:', 'Why it would help:'], '#/settings', true);
  assert.ok(mail.startsWith('mailto:me@example.org?subject=CompactSports%3A%20an%20idea&body=Your%20idea%3A'));
  const u = new URL(issueLink({ ...ME, issues: true }, null, '#/settings', true));
  assert.equal(u.searchParams.get('template'), 'idea.yml');
  assert.equal(u.searchParams.get('title'), 'CompactSports: an idea');
});

test('Feedback: Settings opens with Report a problem, Suggest a feature and About', () => {
  const src = readFileSync(new URL('views/settings.js', APP), 'utf8');
  const first = src.indexOf("className: 'group-title'");
  assert.ok(src.slice(first, first + 60).includes("t('Help and feedback')"), 'the first Settings group');
  for (const to of ['href.report()', 'href.report(true)', 'href.about()']) assert.ok(src.includes(to), to);
});
