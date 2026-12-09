import { dir, getLang, locale, setLang, t } from './lib/i18n.js';
import { parseRoute } from './lib/router.js';
import { h, emptyNote } from './views/dom.js';
import * as matches from './views/matches.js';
import * as match from './views/match.js';
import * as competitions from './views/competitions.js';
import * as settings from './views/settings.js';
import * as team from './views/team.js';
import * as player from './views/player.js';
import * as about from './views/about.js';
import * as myteam from './views/myteam.js';
import * as search from './views/search.js';
import * as ticker from './views/ticker.js';
import * as big from './views/big.js';
import { getPrefs, updatePrefs, firstRun, primaryTeam } from './lib/prefs.js';
import { teamAccent } from './lib/colour.js';
import { imagesOn } from './views/dom.js';
import { setTimeFormat, setLocale } from './lib/day.js';
import { setImages } from './views/dom.js';
import { showInstallHint } from './views/alerts.js';
import { syncFilter } from './views/push.js';
import { updateAction } from './lib/update.js';
import { lastVisit, markSeen } from './lib/visit.js';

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
  el.append(emptyNote(t('This page does not exist.')), h('p', { className: 'empty' }, h('a', { href: '#/' }, t('Go to matches'))));
};

const VIEWS = {
  matches: matches.render, match: match.render,
  competitions: competitions.renderList, competition: competitions.renderCompetition,
  settings: settings.render, my: myteam.render, search: search.render, ticker: ticker.render, big: big.render, team: team.render, player: player.render, about: about.render,
  notfound: notFound,
};

const shell = {
  // back: the parent route used when there is no in-app history (e.g. a shared link).
  header({ title: text, back: parentHref = null }) {
    title.textContent = text;
    document.title = text === 'CompactSports' ? text : `${text} · CompactSports`;
    parent = parentHref;
    back.hidden = !parentHref;
  },
  rerender: () => render(),
  action: el => actions.append(el), // optional buttons in the top bar, cleared on every route
  from: () => from,
};

function render(navigated = false) {
  cleanup();
  view.replaceChildren();
  actions.replaceChildren();
  const route = parseRoute(location.hash);
  const section = route.name.startsWith('competition') ? 'competitions' : route.name === 'settings' || route.name === 'about' ? 'settings' : route.name === 'my' ? 'my' : 'matches';
  for (const a of document.querySelectorAll('[data-nav]')) {
    if (a.dataset.nav === section) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  cleanup = (VIEWS[route.name] ?? notFound)(view, route, shell) ?? (() => {});
  if (navigated) view.focus({ preventScroll: true }); // the tapped link is gone; give keyboard/screen-reader focus a home
}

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
function applyPrefs() {
  const p = getPrefs(), root = document.documentElement, before = getLang();
  setLang(p.lang === 'auto' ? (navigator.language || 'en').slice(0, 2) : p.lang);
  setLocale(locale());
  root.lang = getLang();
  root.dir = dir();
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  for (const el of document.querySelectorAll('[data-t-label]')) el.setAttribute('aria-label', t(el.dataset.tLabel));
  if (before !== getLang() && rendered) render();
  if (p.theme === 'auto') root.removeAttribute('data-theme'); else root.dataset.theme = p.theme;
  root.classList.toggle('time-12', p.time === '12');
  setTimeFormat(p.time);
  setImages(!p.dataSaver);
  teamLook(p);
}

// T3: my team's colour as the accent where it is readable in the current theme, and its crest on the My team tab.
const darkQuery = matchMedia('(prefers-color-scheme: dark)');
function teamLook(p = getPrefs()) {
  const root = document.documentElement, team = primaryTeam(p);
  const dark = root.dataset.theme === 'dark' || (root.dataset.theme !== 'light' && darkQuery.matches);
  const accent = p.teamColours && team ? teamAccent([team.color, team.altColor], dark ? 'dark' : 'light') : null;
  if (accent) root.style.setProperty('--color-primary', accent); else root.style.removeProperty('--color-primary');
  const tab = document.querySelector('[data-nav="my"]');
  const icon = tab?.querySelector('svg, img');
  if (!icon) return;
  if (team?.logo && imagesOn()) {
    if (icon.tagName !== 'IMG' || icon.src !== team.logo) icon.replaceWith(h('img', { src: team.logo, alt: '', width: 24, height: 24, className: 'nav-crest' }));
  } else if (icon.tagName === 'IMG') icon.replaceWith(SHIELD.cloneNode(true));
}
const SHIELD = document.querySelector('[data-nav="my"] svg').cloneNode(true);
darkQuery.addEventListener('change', () => teamLook());
addEventListener('prefs', applyPrefs);
addEventListener('prefs', syncFilter); // keep the relay's copy of the filter current
applyPrefs();
rendered = true;
lastVisit(); // read before this visit overwrites it
addEventListener('visibilitychange', () => { if (document.hidden) markSeen(); });
addEventListener('pagehide', () => markSeen());
if (firstRun(getPrefs(), location.hash)) {
  updatePrefs(p => ({ ...p, welcomed: true })); // offered once; "Skip for now" or any tab moves on
  history.replaceState(null, '', '#/my');
} else if (!location.hash && getPrefs().start === 'competitions') history.replaceState(null, '', '#/competitions');
render();
showInstallHint();

// Service workers need https or localhost; on other origins the app simply runs uncached.
if ('serviceWorker' in navigator && isSecureContext) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
  // A new version finished downloading: reload if the app was only just opened, else offer a refresh.
  const startedAt = Date.now();
  let interacted = false;
  for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => { interacted = true; }, { once: true });
  navigator.serviceWorker.addEventListener('message', e => {
    if (e.data?.type !== 'updated') return;
    if (updateAction({ startedAt, interacted }) === 'reload') return location.reload();
    if (!document.querySelector('.toast-update')) {
      document.getElementById('toasts').append(h('button', { type: 'button', className: 'toast toast-update', onclick: () => location.reload() }, t('Updated · Tap to refresh')));
    }
  });
}
