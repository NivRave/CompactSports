import { dir, getLang, locale, setLang, t, autoLang, langFiles } from './lib/i18n.js';
import { parseRoute } from './lib/router.js';
import { h, emptyNote, put, fill } from './views/dom.js';
import * as matches from './views/matches.js';
import { shortcutFor, splitPane, SPLIT_MIN } from './lib/keys.js';
import { href } from './lib/router.js';
import { addDays, dayKey } from './lib/day.js';
import { getPrefs, updatePrefs, firstRun, primaryTeam } from './lib/prefs.js';
import { teamAccent, THEMES } from './lib/colour.js';
import { barColours } from './lib/mark.js';
import { imagesOn } from './views/dom.js';
import { setTimeFormat, setLocale } from './lib/day.js';
import { setImages } from './views/dom.js';
import { showInstallHint } from './views/alerts.js';
import { updateAction, parseChangelog } from './lib/update.js';
import { LATEST_CHANGE } from './config.js';
import { lastVisit, markSeen } from './lib/visit.js';
import { noteCrash } from './lib/report.js';

const view = document.getElementById('view');
const title = document.getElementById('title');
const back = document.getElementById('back');
const actions = document.getElementById('actions');
let cleanup = () => {};
let parent = '#/';
let rendered = false; // true after the first render, so a language change re-renders
let from = null; // hash of the last different page, so a detail page's Back can return to the list it came from

const notFound = el => {
  shell.header({ title: t('Not found'), back: '#/' });
  put(el, emptyNote(t('This page does not exist.')), h('p', { className: 'empty' }, h('a', { href: '#/' }, t('Go to matches'))),
    h('p', { className: 'empty' }, h('a', { href: href.report() }, t('Report a problem'))));
};

// V1: Matches is in the first download; every other screen is fetched the first time it is opened.
const lazy = (path, name = 'render') => () => import(path).then(m => m[name]);
const VIEWS = {
  matches: async () => matches.render, match: lazy('./views/match.js'),
  competitions: lazy('./views/competitions.js', 'renderList'), competition: lazy('./views/competitions.js', 'renderCompetition'),
  settings: lazy('./views/settings.js'), my: lazy('./views/myteam.js'), search: lazy('./views/search.js'), ticker: lazy('./views/ticker.js'),
  big: lazy('./views/big.js'), vs: lazy('./views/compare.js', 'renderVs'), pvs: lazy('./views/compare.js', 'renderPvs'),
  team: lazy('./views/team.js'), player: lazy('./views/player.js'), about: lazy('./views/about.js'), report: lazy('./views/report.js'),
  help: lazy('./views/help.js'), new: lazy('./views/whatsnew.js'),
  notfound: async () => notFound,
};

const shell = {
  // back: the parent route used when there is no in-app history (e.g. a shared link).
  header({ title: text, back: parentHref = null }) {
    title.textContent = text;
    document.title = text === 'CompactSports' ? text : `${text} · CompactSports`;
    parent = parentHref;
    back.hidden = !parentHref;
  },
  heading: text => { title.textContent = text; }, // the title bar's text only (S3: the score on a scrolled match page)
  rerender: () => render(),
  action: el => put(actions, el), // optional buttons in the top bar, cleared on every route
  from: () => from,
};

// G10: on wide screens a match page keeps the day's match list in a pane beside it; moving between matches
// replaces only the match. The list pane uses a quiet shell: no title or buttons of its own.
let split = null; // { day, main, stop }
const listShell = { header() {}, heading() {}, action() {}, rerender: () => { split?.stop(); split = null; render(); }, from: () => null };
function placeView(route) {
  const pane = splitPane(route, innerWidth, from);
  // Moving from match to match keeps the list's day.
  if (pane && split && from && parseRoute(from).name === 'match') pane.day = split.day;
  if (!pane || (split && split.day !== pane.day)) { split?.stop(); split = null; }
  if (!pane) { fill(view); return view; }
  if (!split) {
    const aside = h('aside', { className: 'pane-list', 'aria-label': t('Matches') }), main = h('div', { className: 'pane-main' });
    fill(view, h('div', { className: 'split-view' }, aside, main));
    split = { day: pane.day, main, aside, stop: matches.render(aside, { name: 'matches', day: pane.day, pane: true }, listShell) ?? (() => {}) };
    new MutationObserver(markOpen).observe(aside, { childList: true, subtree: true });
  }
  fill(split.main);
  return split.main;
}
// The open match is marked in the list pane.
function markOpen() {
  for (const a of split?.aside.querySelectorAll('a.match') ?? []) {
    const open = location.hash.startsWith(a.getAttribute('href'));
    if (open !== (a.getAttribute('aria-current') === 'true')) { if (open) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }
  }
}

let drawn = 0; // counts renders, so a screen that finishes loading after the user moved on is not drawn
async function render(navigated = false) {
  const mine = ++drawn;
  cleanup();
  cleanup = () => {};
  fill(actions);
  const route = parseRoute(location.hash);
  const target = placeView(route);
  const section = route.name.startsWith('competition') ? 'competitions' : ['settings', 'about', 'report', 'help', 'new'].includes(route.name) ? 'settings' : route.name === 'my' ? 'my' : 'matches';
  for (const a of document.querySelectorAll('[data-nav]')) {
    if (a.dataset.nav === section) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  try {
    const draw = await (VIEWS[route.name] ?? VIEWS.notfound)();
    if (mine !== drawn) return;
    cleanup = draw(target, route, shell) ?? (() => {});
  } catch (err) {
    if (mine !== drawn) return;
    self.reportError?.(err); // heal.js recovers when a screen's file came from another deploy
    // B6: a screen that throws while drawing shows a way out instead of a blank or half-drawn page.
    // The error goes to the report page in memory, never in the address.
    cleanup = () => {};
    noteCrash(location.hash || '#/', err);
    fill(target, emptyNote(t('Something went wrong on this page.')), h('p', { className: 'empty button-row' },
      h('button', { type: 'button', className: 'btn', onclick: () => location.reload() }, t('Reload')),
      h('a', { className: 'btn', href: href.report() }, t('Report a problem'))));
  }
  markOpen();
  if (navigated) view.focus({ preventScroll: true }); // the tapped link is gone; give keyboard/screen-reader focus a home
}

// S3: where the pinned bars would pass the height budget, scrolling down slides the season bar away (see more.css)
// and any scroll up brings it back.
let lastY = scrollY;
addEventListener('scroll', () => { document.documentElement.classList.toggle('pins-down', scrollY > lastY && scrollY > 200); lastY = scrollY; }, { passive: true });

// Back is "up": it goes to the screen's parent and never leaves the app (e.g. after opening a shared link).
back.addEventListener('click', () => { location.hash = parent; });
document.getElementById('refresh').addEventListener('click', render);
const samePage = (a, b) => a.name === b.name && a.slug === b.slug && a.id === b.id; // tabs don't count
addEventListener('hashchange', e => {
  const old = new URL(e.oldURL).hash;
  if (!samePage(parseRoute(old), parseRoute(location.hash))) from = old || '#/';
  render(true);
});
// Settings that change how everything looks apply at once, everywhere.
let themeBefore = null;
async function applyPrefs() {
  const p = getPrefs(), root = document.documentElement, before = getLang();
  await setLang(p.lang === 'auto' ? autoLang() : p.lang);
  setLocale(locale());
  root.lang = getLang();
  root.dir = dir();
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  for (const el of document.querySelectorAll('[data-t-label]')) el.setAttribute('aria-label', t(el.dataset.tLabel));
  if (before !== getLang() && rendered) await render();
  if (p.theme === 'auto') root.removeAttribute('data-theme'); else root.dataset.theme = p.theme;
  if (themeBefore !== null && themeBefore !== p.theme && rendered) render(); // crests have dark variants (N1)
  themeBefore = p.theme;
  root.classList.toggle('time-12', p.time === '12');
  setTimeFormat(p.time);
  setImages(!p.dataSaver);
  teamLook(p);
  dispatchEvent(new Event('applied')); // drawn in the new settings
}

// T3: my team's colour as the accent where it is readable in the current theme, and its crest on the My team tab.
const darkQuery = matchMedia('(prefers-color-scheme: dark)');
function teamLook(p = getPrefs()) {
  const root = document.documentElement, team = primaryTeam(p);
  const dark = root.dataset.theme === 'dark' || (root.dataset.theme !== 'light' && darkQuery.matches);
  // The phone's status bar follows the app's theme, not only the device's (Settings can force light or dark).
  for (const m of document.querySelectorAll('meta[name="theme-color"]')) m.content = THEMES[dark ? 'dark' : 'light'][1];
  const accent = p.teamColours && team ? teamAccent([team.color, team.altColor], dark ? 'dark' : 'light') : null;
  if (accent) root.style.setProperty('--color-primary', accent); else root.style.removeProperty('--color-primary');
  // The scarf band on the title bar and the "My matches" swatch: my team's two colours, or the house claret.
  const scarf = p.teamColours && team ? barColours([team.id], p) : null;
  for (const [i, name] of ['--bar-a', '--bar-b'].entries()) if (scarf?.length) root.style.setProperty(name, scarf[i]); else root.style.removeProperty(name);
  const tab = document.querySelector('[data-nav="my"]');
  const icon = tab?.querySelector('svg, img');
  if (!icon) return;
  if (team?.logo && imagesOn()) {
    if (icon.tagName !== 'IMG' || icon.src !== team.logo) icon.replaceWith(h('img', { src: team.logo, alt: '', width: 24, height: 24, className: 'nav-crest' }));
  } else if (icon.tagName === 'IMG' && SHIELD) icon.replaceWith(SHIELD.cloneNode(true));
}
const SHIELD = document.querySelector('[data-nav="my"] svg')?.cloneNode(true);
darkQuery.addEventListener('change', () => { teamLook(); if (getPrefs().theme === 'auto') render(); });
addEventListener('prefs', applyPrefs);
// Crossing the split width re-renders, so the list pane appears or goes away.
let wide = innerWidth >= SPLIT_MIN;
addEventListener('resize', () => { if ((innerWidth >= SPLIT_MIN) !== wide) { wide = !wide; render(); } });

// Keyboard shortcuts; "?" lists them.
const HELP = [['/', 'Search'], ['m', 'Matches'], ['c', 'Competitions'], ['t', 'My team'], ['s', 'Settings'],
  ['[ ]', 'Previous or next day'], ['j k', 'Next or previous match in the list beside a match'], ['?', 'Keyboard shortcuts']];
addEventListener('keydown', e => {
  const el = e.target, typing = el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName);
  const action = shortcutFor(e, { typing });
  if (!action || document.querySelector('dialog[open]')) return;
  const route = parseRoute(location.hash);
  const go = hash => { e.preventDefault(); location.hash = hash; };
  if (action === 'search') go(href.search());
  else if (action === 'matches') go('#/');
  else if (action === 'competitions') go(href.competitions());
  else if (action === 'my') go(href.my());
  else if (action === 'settings') go(href.settings());
  else if ((action === 'prev-day' || action === 'next-day') && route.name === 'matches') go(href.matches(addDays(route.day ?? dayKey(), action === 'next-day' ? 1 : -1)));
  else if ((action === 'next-match' || action === 'prev-match') && split) {
    const rows = [...split.aside.querySelectorAll('a.match')], i = rows.findIndex(a => a.getAttribute('aria-current') === 'true');
    const next = rows[action === 'next-match' ? i + 1 : Math.max(0, i - 1)] ?? rows[0];
    if (next) go(next.getAttribute('href'));
  } else if (action === 'help') {
    e.preventDefault();
    const d = h('dialog', { className: 'picker sheet', 'aria-label': t('Keyboard shortcuts') },
      h('h2', { className: 'group-title' }, t('Keyboard shortcuts')),
      h('ul', { className: 'plain-list' }, HELP.map(([k, what]) => h('li', { className: 'list-row' }, h('kbd', {}, k), h('span', { className: 'grow' }, t(what))))),
      h('div', { className: 'cal-foot' }, h('span'), h('button', { type: 'button', className: 'btn', onclick: () => d.close() }, t('Close'))));
    d.addEventListener('close', () => d.remove());
    put(document.body, d);
    d.showModal();
  }
});
// Keep the relay's copy of the filter current; the push code is fetched only when a relay is set.
addEventListener('prefs', () => { if (getPrefs().relay) import('./views/push.js').then(m => m.syncFilter()); });
await applyPrefs(); // the chosen language's file arrives before anything is drawn
rendered = true;
lastVisit(); // read before this visit overwrites it
const returning = getPrefs().welcomed; // V31: someone who used the app before this load
addEventListener('visibilitychange', () => { if (document.hidden) markSeen(); });
addEventListener('pagehide', () => markSeen());
if (firstRun(getPrefs(), location.hash)) {
  updatePrefs(p => ({ ...p, welcomed: true })); // offered once; "Skip for now" or any tab moves on
  history.replaceState(null, '', '#/my');
} else if (!location.hash && getPrefs().start === 'competitions') history.replaceState(null, '', '#/competitions');
await render(); // the service worker below starts caching the other screens only after the first one is drawn
showInstallHint();
// V31: the first open after an update says in one line what changed, linking to the list. New users aren't told.
if (getPrefs().seenChange !== LATEST_CHANGE) {
  updatePrefs(p => ({ ...p, seenChange: LATEST_CHANGE }));
  if (returning) fetch('./CHANGELOG.md').then(r => r.text()).then(md => {
    const e = parseChangelog(md)[0], line = e && (e.lines[getLang()] ?? e.lines.en);
    if (!line) return;
    const toast = h('a', { className: 'toast toast-new', href: href.whatsNew(), onclick: () => toast.remove() }, t('Updated: {change}', { change: line }));
    put(document.getElementById('toasts'), toast);
    setTimeout(() => toast.remove(), 12_000);
  }).catch(() => {});
}

// Service workers need https or localhost; on other origins the app simply runs uncached.
if ('serviceWorker' in navigator && isSecureContext) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
  const keep = () => navigator.serviceWorker.ready.then(r => r.active?.postMessage({ type: 'keep', urls: langFiles() })).catch(() => {});
  keep();
  addEventListener('applied', keep); // a new language is kept as well
  // A new version finished downloading: reload if the app was only just opened, else offer a refresh.
  const startedAt = Date.now();
  let interacted = false;
  for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => { interacted = true; }, { once: true });
  navigator.serviceWorker.addEventListener('message', e => {
    if (e.data?.type !== 'updated') return;
    let before = false;
    try { before = !!sessionStorage.getItem('cs-updated'); } catch { /* storage off */ }
    if (updateAction({ startedAt, interacted, reloadedBefore: before }) === 'reload') {
      try { sessionStorage.setItem('cs-updated', '1'); } catch { /* storage off */ }
      return location.reload();
    }
    if (!document.querySelector('.toast-update')) {
      put(document.getElementById('toasts'), h('button', { type: 'button', className: 'toast toast-update', onclick: () => location.reload() }, t('Updated · Tap to refresh')));
    }
  });
}
