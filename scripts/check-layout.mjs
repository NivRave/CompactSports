#!/usr/bin/env node
// L1: open every screen in a real browser at 360 × 800, in English and Hebrew, light and dark, with saved
// ESPN responses, and fail on layout bugs that Node tests can't see. Saves a screenshot per screen in layout-shots/.
//   npm run check-layout                 every screen
//   npm run check-layout -- settings     only routes containing "settings"
//   npm run check-layout -- --live       the deployed site instead of app/ (ESPN still answered from saved responses)
//   npm run check-layout -- --browser firefox   (or webkit) Playwright's own build instead of Chrome or Edge
//   npm run check-layout -- --crests     real crests from ESPN's image host instead of grey circles (needs the network)
//   npm run check-layout -- --record-speed   save this run's speed figures in scripts/speed.json instead of comparing
//   npm run check-layout -- --long       every screen once with artificially long text (G10)
// V3: in Chrome, every screen is also opened once more, cold and on a slowed connection, and fails if it makes more
// requests, downloads more or shows its first match row later than the figures recorded in scripts/speed.json.
// Needs Chrome or Edge installed (playwright-core drives it; nothing ships in app/). Firefox and WebKit need
// `npx playwright-core install firefox webkit` once (development only).
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { extname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const APP = new URL('../app/', import.meta.url);
const FX = new URL('../tests/fixtures/espn/', import.meta.url);
const FIFA_FX = new URL('../tests/fixtures/fifa/', import.meta.url);
const SHOTS = new URL('../layout-shots/', import.meta.url);
const LIVE = process.argv.includes('--live');
// G10: --long runs every screen once, light, with each text a good deal longer than its English (served as the
// Spanish file), to catch overflow before a real language does.
const LONG = process.argv.includes('--long');
export const longer = s => (typeof s === 'object' ? Object.fromEntries(Object.entries(s).map(([k, v]) => [k, longer(v)])) : s + ' ' + 'wxyz '.repeat(Math.ceil(s.length * 0.5 / 5)).trim());
// cs.test is not a secure context, so the service worker stays off and every request is ours.
const ORIGIN = LIVE ? 'https://compactsports.pages.dev' : 'http://cs.test';
const NOW = new Date('2026-12-09T18:30:00Z'); // the saved Champions League evening: live matches, Arsenal at home later
const W = 360, H = 800;
const { CONTACT, LATEST_CHANGE } = await import('../app/config.js');

export const ROUTES = [
  '#/', '#/matches/20261208', '#/ticker', '#/big', '#/search', '#/my', '#/my/pick', '#/settings', '#/about', '#/report', '#/report/idea', '#/report/translation', '#/help', '#/new', '#/competitions',
  '#/competition/eng.1', '#/competition/eng.1/matches/202612', '#/competition/fra.1/matches/202612', '#/competition/eng.1/scorers', '#/competition/eng.1/assists',
  '#/competition/eng.1/insights', '#/competition/eng.1/whatif',
  '#/competition/uefa.champions', '#/competition/uefa.champions/matches/202612', '#/competition/uefa.champions/bracket',
  '#/competition/ger.1', '#/competition/nba', '#/competition/uefa.euroq',
  '#/match/eng.1/401879212', '#/match/eng.1/401879212/lineups', '#/match/eng.1/401879212/stats', '#/match/eng.1/401879212/commentary',
  '#/match/uefa.champions/401915282', '#/match/esp.1/401882849', '#/match/nba/401937079',
  '#/team/eng.1/359', '#/team/eng.1/359/squad', '#/team/eng.1/359/stats', '#/team/eng.1/359/seasons',
  '#/player/eng.1/280555', '#/vs/eng.1/359/360', '#/nowhere',
  '#/competition/isr.1', '#/competition/isr.1/matches/202612', '#/competition/isr.1/insights', '#/competition/isr.1/scorers',
  '#/match/isr.1/8k8u1bqwoqegexgt5l8m46784', '#/match/isr.1/8k8u1bqwoqegexgt5l8m46784/lineups', '#/match/isr.1/8k8u1bqwoqegexgt5l8m46784/stats',
  '#/match/isr.1/8myhqbctc8ehc5epmnycgv40k', '#/team/isr.1/fifa-1882973',
];

// FIFA (I1): saved season, table and matches. A day's calendar call gets the season's matches in its window.
const FIFA_MATCHES = { '8k8u1bqwoqegexgt5l8m46784': 'match-finished', '82w018eq3n15mcln4fl9i3or8': 'match-awarded', '8myhqbctc8ehc5epmnycgv40k': 'match-upcoming' };
export function fifaFor(url) {
  const u = new URL(url), p = u.pathname, q = u.searchParams;
  const read = name => JSON.parse(readFileSync(new URL(name + '.json', FIFA_FX), 'utf8'));
  if (p.endsWith('/calendar/matches')) {
    const all = read('season');
    const [from, to] = [q.get('from'), q.get('to')];
    return { ...all, Results: all.Results.filter(r => r.Date >= from && r.Date < to) };
  }
  if (p.endsWith('/standing')) return read('standing');
  const name = FIFA_MATCHES[p.split('/').at(-1)];
  return p.includes('/live/football/') && name ? read(name) : null;
}

// Saved responses by name; the dated Champions League evening uses the 18:27 live snapshot.
const ALIAS = { 'scoreboard-uefa.champions-20261209': 'scoreboard-uefa.champions-20261209-live-1827',
  'summary-uefa.champions-401915282': 'summary-uefa.champions-401915282-live', 'team-all-360-schedule': 'team-all-359-schedule' };
export function fixtureFor(url) {
  const u = new URL(url), p = u.pathname, q = u.searchParams;
  let m, name = null;
  if (p.includes('/leagues/dropdown')) name = 'leagues-soccer';
  else if (p.endsWith('/search')) name = `search-${q.get('type') === 'player' ? 'player-saka' : 'team-arsenal'}`;
  else if ((m = p.match(/\/sports\/\w+\/([\w.]+)\/scoreboard$/))) {
    const d = q.get('dates');
    name = d ? `scoreboard-${m[1]}-${d}` : `scoreboard-${m[1]}`;
    if (d && !exists(ALIAS[name] ?? name)) return { events: [] }; // a day or month nobody saved: no matches
  } else if ((m = p.match(/\/sports\/\w+\/([\w.]+)\/standings$/))) name = `standings-${m[1]}${q.get('season') ? '-' + q.get('season') : ''}`;
  else if ((m = p.match(/\/sports\/\w+\/([\w.]+)\/summary$/))) name = `summary-${m[1]}-${q.get('event')}`;
  else if ((m = p.match(/\/sports\/\w+\/([\w.]+)\/statistics$/))) name = `statistics-${m[1]}`;
  else if ((m = p.match(/\/sports\/\w+\/([\w.]+)\/teams\/(\d+)\/(schedule|roster)$/))) {
    name = `team-${m[1]}-${m[2]}-${m[3] === 'roster' ? 'roster' : q.get('fixture') === 'true' ? 'fixtures' : 'schedule'}${q.get('season') ? '-' + q.get('season') : ''}`;
  } else if ((m = p.match(/leagues\/([\w.]+)\/seasons\/\d+\/types\/1\/teams\/(\d+)\/statistics$/))) name = `team-stats-${m[1]}-${m[2]}`;
  else if ((m = p.match(/(?:leagues|soccer)\/([\w.]+)\/athletes\/(\d+)(\/overview)?$/))) name = `athlete-${m[1]}-${m[2]}${m[3] ? '-overview' : ''}`;
  name = ALIAS[name] ?? name;
  return name && exists(name) ? JSON.parse(readFileSync(new URL(name + '.json', FX), 'utf8')) : null;
}
const exists = name => existsSync(new URL(name + '.json', FX));

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const CREST = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="5" fill="#888"/></svg>';
const ARSENAL = { id: '359', name: 'Arsenal', short: 'ARS', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/359.png', color: '#e20520', altColor: '#132257', league: 'eng.1' };

// Runs in the page after it settles; returns a list of problems.
function inspect([vw, vh, issues]) {
  const problems = [];
  const visible = el => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && !el.closest('[hidden], .sr-only, dialog:not([open])'); };
  const label = el => el.closest('.topbar, .bottomnav, .tabs, .daybar') ? `${el.tagName.toLowerCase()}${el.className ? '.' + String(el.className).split(' ')[0] : ''} in ${el.closest('.topbar, .bottomnav, .tabs, .daybar').className.split(' ')[0]}`
    : `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : ''} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30)}"`;

  // 1. Nothing wider than the screen. A phone widens the layout viewport to fit an overflow, so innerWidth
  // would grow with it: compare with the screen width instead. Content inside a scrolling or clipping box is fine.
  if (document.documentElement.scrollWidth > vw) problems.push(`page is ${document.documentElement.scrollWidth} px wide (screen ${vw})`);
  const clipped = el => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible') return true; return false; };
  const wide = [...document.body.querySelectorAll('*')].filter(el => {
    if (!visible(el) || clipped(el) || getComputedStyle(el).position === 'fixed' && el.tagName === 'DIALOG') return false;
    const r = el.getBoundingClientRect();
    return r.right > vw + 1 || r.left < -1;
  });
  for (const el of wide.filter(el => !wide.includes(el.parentElement)).slice(0, 5)) {
    const r = el.getBoundingClientRect();
    problems.push(`${label(el)} spans ${Math.round(r.left)}..${Math.round(r.right)} px`);
  }

  // N1: a day or month bar's title is centred on its arrows.
  for (const bar of document.querySelectorAll('.daybar')) {
    const day = bar.querySelector('.day'), arrow = bar.querySelector('.icon-btn');
    if (!day || !arrow || !visible(bar)) continue;
    const range = document.createRange();
    range.selectNodeContents(day);
    const text = range.getBoundingClientRect(), a = arrow.getBoundingClientRect();
    const off = (text.top + text.bottom) / 2 - (a.top + a.bottom) / 2;
    if (Math.abs(off) > 2) problems.push(`"${day.textContent}" sits ${Math.round(off)} px off its arrows' centre`);
  }

  // B5: while GitHub issues are off (CONTACT.issues), no screen links to the repository.
  if (!issues && document.querySelector('a[href*="github.com"]')) problems.push('links to the repository while CONTACT.issues is off');

  // I9: every screen of a FIFA competition credits FIFA.
  if (/\/isr\.1\b/.test(location.hash) && !document.querySelector('.credit a')) problems.push('no "Data: FIFA" credit');

  // 2. Stray text from a bad render.
  const text = document.body.innerText;
  for (const bad of ['[object', 'undefined', 'NaN']) if (text.includes(bad)) problems.push(`text contains "${bad}"`);
  for (const bad of ['null', 'false']) if (new RegExp(`(^|\\s)${bad}(\\s|$)`).test(text)) problems.push(`text contains "${bad}"`);

  // 3. Every control is at least 40 × 40 px (its label counts) and has a name. Links inside running text are exempt.
  const controls = document.querySelectorAll('a[href], button, input:not([type=hidden]), select, summary, [role=button], [tabindex="0"]');
  for (const el of controls) {
    if (!visible(el) && !(el.matches('input') && el.closest('label') && visible(el.closest('label')))) continue;
    if (el.closest('dialog:not([open])')) continue;
    if (el.tagName === 'A' && getComputedStyle(el).display === 'inline' && el.parentElement.closest('p, li, small') && el.parentElement.textContent.trim() !== el.textContent.trim()) continue;
    const box = (el.closest('label') ?? el).getBoundingClientRect();
    if (box.width < 39.5 || box.height < 39.5) problems.push(`${label(el)} is ${Math.round(box.width)} × ${Math.round(box.height)} px`);
    const name = el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') && document.getElementById(el.getAttribute('aria-labelledby'))?.textContent
      || (el.labels?.length && [...el.labels].map(l => l.textContent).join('')) || el.textContent || el.getAttribute('title') || el.querySelector('img[alt]')?.alt || '';
    if (!name.trim()) problems.push(`${label(el)} has no accessible name`);
  }
  return problems;
}

// After scrolling down: the title bar, tabs, secondary bar, table headings and bottom navigation are
// where they belong, the pinned stack fits the height budget, and a match page shows its score in the title.
function pinned([vw, vh]) {
  const problems = [];
  const shown = el => el && el.getBoundingClientRect().height > 0 && getComputedStyle(el).visibility !== 'hidden';
  const box = el => el.getBoundingClientRect();
  const top = box(document.querySelector('.topbar'));
  if (Math.abs(top.top) > 1) problems.push(`title bar is at ${Math.round(top.top)} px after scrolling`);
  const nav = box(document.querySelector('.bottomnav'));
  if (Math.abs(nav.bottom - vh) > 1 || Math.abs(nav.left) > 1 || Math.abs(nav.right - vw) > 1) problems.push(`bottom navigation is at ${Math.round(nav.left)},${Math.round(nav.bottom)} after scrolling`);
  let edge = top.bottom;
  const tabs = [...document.querySelectorAll('main .tabs')].find(shown);
  if (tabs) {
    if (Math.abs(box(tabs).top - edge) > 1) problems.push(`tabs are at ${Math.round(box(tabs).top)} px after scrolling (should be ${Math.round(edge)})`);
    edge = box(tabs).bottom;
  }
  const bar = [...document.querySelectorAll('main .daybar, main .table-tools')].find(el => shown(el) && !el.closest('.pane-list'));
  if (bar && box(bar.parentElement).bottom > edge + box(bar).height) {
    if (Math.abs(box(bar).top - edge) > 1) problems.push(`${bar.className} is at ${Math.round(box(bar).top)} px after scrolling (should be ${Math.round(edge)})`);
    edge = box(bar).bottom;
  }
  // A table that runs under the pinned bars keeps its headings visible right below them.
  const table = [...document.querySelectorAll('main table.standings')].find(t => t.tHead && box(t).top < edge && box(t).bottom > edge + 80);
  if (table) {
    const th = box(table.tHead.rows[0].cells[0]);
    if (Math.abs(th.top - edge) > 1) problems.push(`table headings are at ${Math.round(th.top)} px after scrolling (should be ${Math.round(edge)})`);
    edge = th.bottom;
  }
  if (edge > 145) problems.push(`pinned bars take ${Math.round(edge)} px (budget about 140)`);
  if (location.hash.startsWith('#/match/') && document.querySelector('.mh-score:not(.mh-time)') && !document.getElementById('title').textContent.includes('–')) {
    problems.push(`match title "${document.getElementById('title').textContent}" has no score after scrolling`);
  }
  return problems;
}

// As a page opens: a match page's title has no score while the big score is on screen, and a page that opens
// scrolled to a day (a competition's month) shows that day's heading right under the pinned bars.
function atLoad() {
  const big = document.querySelector('.mh-score');
  if (big && big.getBoundingClientRect().top > 100 && document.getElementById('title').textContent.includes('–')) return ['match title shows the score while the score header is on screen'];
  // At the top, or at the very bottom (the day is near the month's end and can't come any higher), there is nothing to judge.
  if (scrollY === 0 || scrollY + innerHeight >= document.documentElement.scrollHeight - 1) return [];
  const bars = [...document.querySelectorAll('.topbar, main .tabs, main .daybar')].map(el => el.getBoundingClientRect().bottom);
  const edge = Math.max(...bars);
  const day = [...document.querySelectorAll('.group[id]')].find(g => g.getBoundingClientRect().bottom > edge + 2);
  const at = day?.getBoundingClientRect().top;
  return at === undefined || Math.abs(at - edge) <= 2 ? [] : [`opened at a day whose heading is at ${Math.round(at)} px, under the pinned bars ending at ${Math.round(edge)} px`];
}

// S2: tapping the other language keeps the page against both edges and the Language row on screen.
async function switchLanguage(page, lang) {
  await page.evaluate(() => document.getElementById('set-lang').scrollIntoView({ block: 'center' }));
  await page.selectOption('#lang-pick', lang === 'en' ? 'he' : 'en');
  await page.waitForTimeout(150);
  return (await page.evaluate(([vw, vh]) => {
    const row = document.getElementById('set-lang').getBoundingClientRect(), out = [];
    if (scrollX !== 0 || document.documentElement.scrollWidth > vw) out.push(`after switching language the page is shifted (${scrollX}) or ${document.documentElement.scrollWidth} px wide`);
    if (row.top < 0 || row.bottom > vh) out.push(`after switching language the Language row is off screen (top ${Math.round(row.top)} px)`);
    return out;
  }, [W, H])).concat(await page.evaluate(inspect, [W, H, CONTACT.issues]));
}

// Command line: an optional route filter, --live, --crests, and --browser chromium|firefox|webkit (default chromium: Chrome or Edge).
export function options(args) {
  const at = args.findIndex(a => a === '--browser' || a.startsWith('--browser='));
  const browser = at < 0 ? 'chromium' : args[at].includes('=') ? args[at].split('=')[1] : args[at + 1];
  if (!['chromium', 'firefox', 'webkit'].includes(browser)) throw new Error(`--browser takes firefox or webkit, not "${browser}"`);
  const value = at >= 0 && !args[at].includes('=') ? at + 1 : -1;
  return { browser, only: args.find((a, i) => !a.startsWith('--') && i !== value), live: args.includes('--live'), crests: args.includes('--crests'), record: args.includes('--record-speed') };
}

// Answers every request: app files from app/ (or the live site), ESPN from saved responses, crests as grey circles.
// Returns the body it sent, so the speed pass can count it.
function answer(route, crests, missing, delay = 0) {
  const url = route.request().url();
  const send = opts => (delay ? new Promise(r => setTimeout(r, delay(opts.body))) : Promise.resolve()).then(() => route.fulfill(opts));
  if (url.startsWith(ORIGIN) && LIVE) return route.continue();
  if (url.startsWith(ORIGIN)) {
    const path = new URL(url).pathname.replace(/^\/$/, '/index.html').slice(1);
    if (LONG && path === 'i18n/es.js') return import(new URL(path, APP)).then(m => send({ contentType: 'text/javascript',
      body: 'export default ' + JSON.stringify(Object.fromEntries(Object.keys(m.default).map(k => [k, longer(k)]))) + ';' }));
    const file = new URL(path, APP);
    return existsSync(file) ? send({ body: readFileSync(file), contentType: TYPES[extname(path)] ?? 'application/octet-stream' }) : send({ status: 404, body: '' });
  }
  if (url.startsWith('https://a.espncdn.com/') || url.startsWith('https://api.fifa.com/api/v3/picture/')) return crests ? route.continue() : send({ body: CREST, contentType: 'image/svg+xml' });
  if (url.startsWith('https://api.fifa.com/')) {
    const json = fifaFor(url);
    if (!json) missing.add(url.replace(/^https:\/\//, ''));
    return send({ status: json ? 200 : 404, body: JSON.stringify(json ?? {}), contentType: 'application/json' });
  }
  if (/espn\.com\//.test(url)) {
    const json = fixtureFor(url);
    if (!json) missing.add(url.replace(/^https:\/\//, ''));
    return send({ status: json ? 200 : 404, body: JSON.stringify(json ?? {}), contentType: 'application/json' });
  }
  return route.abort();
}

// V3: a slowed connection, about Chrome's "Slow 4G": every response waits one round trip, then its gzipped bytes
// go through one shared line at 1.6 Mbit/s. Returns how long the response takes from `now`.
const SLOW = { roundTrip: 150, bytesPerMs: 200 };
export function slowLine(now, size, line) {
  const start = Math.max(now + SLOW.roundTrip, line.free);
  line.free = start + size / SLOW.bytesPerMs;
  return line.free - now;
}
// Worse than recorded: any extra request, 2 % more bytes, or the first row 20 % and 100 ms later.
export function speedProblems(now, was) {
  if (!was) return ['no recorded speed: run npm run check-layout -- --record-speed'];
  const out = [];
  if (now.requests > was.requests) out.push(`${now.requests} requests (recorded ${was.requests})`);
  if (now.kb > was.kb * 1.02) out.push(`${now.kb} KB downloaded (recorded ${was.kb})`);
  if (now.ms > was.ms * 1.2 + 100) out.push(`first row after ${now.ms} ms on a slow connection (recorded ${was.ms})`);
  return out;
}
const SPEED = new URL('speed.json', import.meta.url);

// Opens each screen in a fresh, cold browser context (English, light, Arsenal followed) on the slowed connection.
// The time is from asking for the page until its first match row, or for screens without one, until its main
// area has content and nothing in it is still loading.
async function speedPass(browser, routes, crests, missing) {
  const figures = {};
  for (const hash of routes) {
    const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: 'Asia/Jerusalem', locale: 'en-GB', colorScheme: 'light', serviceWorkers: 'block' });
    const line = { free: 0 }, zipped = new Map();
    let requests = 0, bytes = 0, shown = null;
    const start = Date.now();
    await context.route('**/*', route => answer(route, crests, missing, body => {
      const raw = Buffer.from(body ?? ''), key = route.request().url();
      if (!zipped.has(key)) zipped.set(key, gzipSync(raw).length);
      requests++;
      bytes += zipped.get(key);
      return slowLine(Date.now(), zipped.get(key), line);
    }));
    await context.exposeBinding('__csShown', () => { shown ??= Date.now() - start; });
    await context.addInitScript(p => {
      try { localStorage.setItem('csp:prefs', p); } catch {}
      new MutationObserver((_, obs) => {
        const main = document.querySelector('main');
        if (!main) return;
        const ready = main.querySelector('a.match') || (main.children.length && !main.querySelector('[aria-busy="true"]') && !main.textContent.includes('Loading…'));
        if (ready) { obs.disconnect(); window.__csShown(); }
      }).observe(document, { childList: true, subtree: true });
    }, JSON.stringify({ teams: [ARSENAL], primary: '359', welcomed: true, hintSeen: true, wakeHintSeen: true, seenChange: LATEST_CHANGE, lang: 'en', theme: 'light' }));
    const page = await context.newPage();
    await page.clock.setFixedTime(NOW);
    await page.goto(ORIGIN + '/' + hash);
    await page.waitForLoadState('networkidle').catch(() => {});
    figures[hash] = { requests, kb: Math.round(bytes / 102.4) / 10, ms: shown ?? -1 };
    await context.close();
  }
  return figures;
}

async function launch(browser) {
  const pw = await import('playwright-core'); // loaded here, so npm test can import fixtureFor without it
  if (browser !== 'chromium') return pw[browser].launch();
  const { chromium } = pw;
  for (const channel of ['chrome', 'msedge']) {
    try { return await chromium.launch({ channel }); } catch { /* try the next */ }
  }
  throw new Error('check-layout needs Chrome or Edge installed');
}

async function run() {
  const { browser: engine, only, crests, record } = options(process.argv.slice(2));
  const routes = ROUTES.filter(r => !only || r.includes(only));
  mkdirSync(SHOTS, { recursive: true });
  const browser = await launch(engine);
  const missing = new Set();
  let failed = 0;
  // G10: English and Hebrew in both themes on every screen; Spanish, Portuguese and Arabic light on every screen and
  // dark on five key screens. --long: one pass with long text.
  const variants = LONG ? [['es', 'light']] : [['en', 'light'], ['en', 'dark'], ['he', 'light'], ['he', 'dark'], ['es', 'light'], ['pt', 'light'], ['ar', 'light'], ['es', 'dark'], ['pt', 'dark'], ['ar', 'dark']];
  const KEY_SCREENS = ['#/', '#/competition/eng.1', '#/match/eng.1/401879212', '#/my', '#/settings'];
  const screensFor = (lang, theme) => (!LONG && theme === 'dark' && !['en', 'he'].includes(lang) ? routes.filter(r => KEY_SCREENS.includes(r)) : routes);
  await Promise.all(variants.map(async ([lang, theme]) => {
    // Phone mode only in Chromium: Firefox has none, and mobile WebKit takes no wheel scrolls.
    const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, isMobile: engine === 'chromium', hasTouch: true, timezoneId: 'Asia/Jerusalem', locale: 'en-GB', colorScheme: theme, serviceWorkers: 'block' });
    await context.route('**/*', route => answer(route, crests, missing));
    const prefs = { teams: [ARSENAL], primary: '359', welcomed: true, hintSeen: true, wakeHintSeen: true, seenChange: LATEST_CHANGE, lang, theme };
    await context.addInitScript(p => { try { localStorage.setItem('csp:prefs', p); } catch {} }, JSON.stringify(prefs));
    const page = await context.newPage();
    await page.clock.setFixedTime(NOW);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    for (const hash of screensFor(lang, theme)) {
      errors.length = 0;
      await page.goto('about:blank');
      await page.goto(ORIGIN + '/' + hash);
      await page.waitForLoadState('networkidle').catch(() => {});
      await page.waitForFunction(() => !document.querySelector('[aria-busy="true"]'), null, { timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(150);
      const name = `${hash.replace(/^#\/?/, '').replace(/\//g, '_') || 'matches'}-${LONG ? 'long' : lang}-${theme}${engine === 'chromium' ? '' : '-' + engine}`;
      await page.screenshot({ path: fileURLToPath(new URL(name + '.png', SHOTS)) });
      const problems = [...await page.evaluate(inspect, [W, H, CONTACT.issues]), ...await page.evaluate(atLoad), ...errors.map(e => 'script error: ' + e)];
      // A spacer makes every screen scrollable, even a short one; real wheel scrolls so scroll-direction code runs.
      await page.evaluate(h => { const d = document.createElement('div'); d.style.height = h + 'px'; document.querySelector('main').append(d); }, H);
      for (const dy of [500, 40000]) {
        await page.mouse.wheel(0, dy);
        await page.waitForTimeout(400);
        problems.push(...await page.evaluate(pinned, [W, H]));
      }
      if (hash === '#/settings') problems.push(...await switchLanguage(page, lang));
      if (problems.length) { failed++; console.log(`FAIL ${hash} (${lang}, ${theme}${engine === 'chromium' ? '' : ', ' + engine})\n  ${[...new Set(problems)].join('\n  ')}`); }
    }
    await context.close();
  }));
  let slow = 0;
  if (engine === 'chromium' && !LIVE && !LONG) {
    const figures = await speedPass(browser, routes, crests, missing);
    let saved = existsSync(SPEED) ? JSON.parse(readFileSync(SPEED, 'utf8')) : { screens: {} };
    if (record) {
      saved = { note: 'V3: per screen, cold, English, light, on the slowed connection in scripts/check-layout.mjs: requests, KB transferred (gzipped), ms until the first match row or the first content. Rewritten by npm run check-layout -- --record-speed.', screens: { ...saved.screens } };
      Object.assign(saved.screens, figures);
      writeFileSync(SPEED, JSON.stringify(saved, null, 1) + '\n');
      console.log(`Recorded speed for ${Object.keys(figures).length} screens in scripts/speed.json.`);
    } else {
      for (const [hash, first] of Object.entries(figures)) {
        let now = first, problems = speedProblems(now, saved.screens[hash]);
        // Timing on a shared machine wobbles: a screen is measured once more, and the better of the two runs counts.
        if (problems.length && saved.screens[hash]) {
          const again = (await speedPass(browser, [hash], crests, missing))[hash];
          now = { requests: Math.min(first.requests, again.requests), kb: Math.min(first.kb, again.kb), ms: Math.min(first.ms, again.ms) };
          problems = speedProblems(now, saved.screens[hash]);
        }
        if (problems.length) { slow++; console.log(`SLOWER ${hash}\n  ${problems.join('\n  ')}`); }
      }
      console.log(`${routes.length - slow}/${routes.length} screens no slower than recorded (requests, bytes, first row on a slowed connection).`);
    }
  }
  await browser.close();
  if (missing.size) console.log(`No saved response for ${missing.size} request(s) (answered 404):\n  ${[...missing].sort().join('\n  ')}`);
  const total = variants.reduce((n, [lang, theme]) => n + screensFor(lang, theme).length, 0);
  console.log(`${total - failed}/${total} screen loads clean at ${W} × ${H} in ${engine}${LIVE ? ' on ' + ORIGIN : ''}. Screenshots: layout-shots/`);
  process.exit(failed || slow ? 1 : 0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) run().catch(e => { console.error(e); process.exit(1); });
