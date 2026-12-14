import { t } from '../lib/i18n.js';
import { getPrefs, isFollowedPlayer } from '../lib/prefs.js';
import { markClass, barColours, crestSrc, tabFade } from '../lib/mark.js';
// All rendering goes through h(): strings become text nodes, so ESPN data can never inject markup.
export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('aria-') || k.startsWith('data-') || k === 'role') el.setAttribute(k, v);
    else el[k] = v;
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(typeof c === 'object' ? c : document.createTextNode(String(c)));
  }
  return el;
}

// Children for an element, by h()'s rules: arrays flattened, null and false skipped, other values as text.
const kids = children => children.flat(Infinity).filter(c => c != null && c !== false)
  .map(c => (typeof c === 'object' ? c : document.createTextNode(String(c))));
// Use these instead of the browser's append()/replaceChildren(), which print arrays as "[object …]" and false as "false".
export const put = (el, ...children) => { el.append(...kids(children)); return el; };
export const fill = (el, ...children) => { el.replaceChildren(...kids(children)); return el; };

// Team crest from ESPN's image host, falling back to the abbreviation.
export const isDark = () => { const th = document.documentElement.dataset.theme; return th === 'dark' || (th !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches); };
export function crest({ short = '', logo, logoDark }) {
  const fallback = () => h('span', { className: 'crest crest-fallback', 'aria-hidden': 'true' }, short.slice(0, 1));
  if (!logo || !images) return fallback();
  const src = crestSrc({ logo, logoDark }, isDark());
  const img = h('img', { className: 'crest', src, alt: '', loading: 'lazy', decoding: 'async', width: 20, height: 20 });
  // A team without a dark crest: use the normal one, then the abbreviation.
  img.addEventListener('error', () => { if (img.src !== logo) img.src = logo; else img.replaceWith(fallback()); });
  return img;
}

export function ago(savedAt, now = Date.now()) {
  const min = Math.floor((now - savedAt) / 60_000);
  if (min < 1) return t('just now');
  if (min < 60) return t('{n} min ago', { n: min });
  const hr = Math.floor(min / 60);
  return hr < 24 ? t('{n} h ago', { n: hr }) : t('{n} d ago', { n: Math.floor(hr / 24) });
}

export const staleNote = (savedAt, now = Date.now()) =>
  h('p', { className: 'stale', role: 'status' }, t('Offline. Updated {ago}', { ago: ago(savedAt, now) }));

export const errorRow = text => h('p', { className: 'error-row' }, text);

export const emptyNote = text => h('p', { className: 'empty' }, text);

// B6: a screen that failed to load offers a report, unless the device is offline (offline is not a bug).
export const failNote = text => [emptyNote(text), h('p', { className: 'empty' }, h('a', { href: '#/help' }, t('Help')),
  globalThis.navigator?.onLine && [' · ', h('a', { href: '#/report' }, t('Report a problem'))])];
// V32: when nothing loads, say whose side the problem is on. "Online" is the browser's word for it, so it is hedged.
export const downNote = sources => failNote(globalThis.navigator?.onLine === false
  ? t("You're offline. Scores will load when you're back online.")
  : t("{source} isn't answering right now. Your device is online, so the problem is probably on their side.",
    { source: sources.length > 1 ? t('{a} and {b}', { a: sources[0], b: sources[1] }) : sources[0] ?? 'ESPN' }));
// V32: when live data was last fetched, on screens that refresh during matches.
export const updatedAt = time => h('p', { className: 'empty updated-at', role: 'status' }, t('Updated at {time}', { time }));

// Tabs are plain links; the current one is marked for screen readers.
export function tabs(items, current) {
  const nav = h('nav', { className: 'tabs', 'aria-label': t('Sections') },
    items.map(([key, label, link]) => h('a', {
      href: link, 'aria-current': key === current ? 'page' : null,
      // Switching tabs replaces the history entry, so Back leaves the page instead of walking its tabs.
      onclick: e => { e.preventDefault(); location.replace(link); },
    }, label)));
  // N3: a fade marks the side where more tabs are hidden, and the active tab is scrolled into view.
  const sync = () => {
    const f = tabFade(nav.scrollLeft, nav.clientWidth, nav.scrollWidth, document.dir === 'rtl');
    nav.classList.toggle('fade-start', f.start);
    nav.classList.toggle('fade-end', f.end);
  };
  nav.addEventListener?.('scroll', sync, { passive: true });
  globalThis.requestAnimationFrame?.(() => {
    const a = nav.querySelector('[aria-current]');
    if (a) nav.scrollLeft += a.getBoundingClientRect().left - nav.getBoundingClientRect().left - (nav.clientWidth - a.offsetWidth) / 2;
    sync();
  });
  return nav;
}

// Data saver turns crest images off (the abbreviation fallback is shown instead).
let images = true;
export const setImages = on => { images = on; };
export const imagesOn = () => images;

// SVG elements need their own namespace; attributes are set, never markup.
const SVG_NS = 'http://www.w3.org/2000/svg';
export function svg(tag, attrs = {}, ...children) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) el.setAttribute(k, v);
  for (const c of children.flat(Infinity)) if (c != null && c !== false) el.append(typeof c === 'object' ? c : document.createTextNode(String(c)));
  return el;
}

const STAR = 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z';
// A toggle button with a star; `on()` reads the current state, `toggle()` flips it.
export function starButton(label, on, toggle) {
  const btn = h('button', { type: 'button', className: 'star-btn' });
  const sync = () => {
    const pressed = on();
    btn.setAttribute('aria-pressed', String(pressed));
    btn.setAttribute('aria-label', pressed ? t('Unfollow {name}', { name: label }) : t('Follow {name}', { name: label }));
    btn.replaceChildren(svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: STAR })));
  };
  btn.addEventListener('click', () => { toggle(); sync(); });
  sync();
  return btn;
}

// Last results as W/D/L chips (letter plus colour), oldest first.
const RESULT = { W: 'Win', D: 'Draw', L: 'Loss' };
export const formChips = results => h('span', { className: 'form' }, results.map(r =>
  h('span', { className: 'chip res-' + (r.result || 'x'), title: [RESULT[r.result] && t(RESULT[r.result]), r.score, r.opponent && (r.home ? 'v ' : 'at ') + r.opponent, r.comp].filter(Boolean).join(' · ') },
    r.result || '–')));

// P4: one treatment for followed teams on every screen. teamName() is the team's name, bold with a small star when
// followed; rowMark() tints a row (a match or table row) that involves my team. Neither changes the row's height.
const markStar = () => svg('svg', { viewBox: '0 0 24 24', class: 'mark-star', 'aria-hidden': 'true', focusable: 'false' }, svg('path', { d: STAR }));
export function teamName(id, name, tag = 'span', props = {}) {
  const mark = markClass(id, getPrefs());
  return h(tag, { ...props, className: ['name', props.className, mark].filter(Boolean).join(' ') },
    name, mark && markStar(), mark && h('span', { className: 'sr-only' }, ', ' + t('followed')));
}
export const rowMark = (...ids) => (ids.some(id => id && getPrefs().primary === id) ? ' is-mine-row' : '');
// The woven bar: a match row involving a followed team wears that team's two colours on its edge (barColours).
export function teamBar(el, ...ids) {
  const c = barColours(ids, getPrefs());
  if (!c) return el;
  el.classList.add('has-bar');
  if (c.length) { el.style.setProperty('--bar-a', c[0]); el.style.setProperty('--bar-b', c[1]); } // CSSOM: allowed by the CSP
  return el;
}
// A followed player's star (lineups, scorers and assists).
export const playerStar = id => id && isFollowedPlayer(getPrefs(), id) ? [markStar(), h('span', { className: 'sr-only' }, ', ' + t('followed'))] : null;

// I9: the credit a provider other than ESPN asks for, as plain text linking to its site. No logo, nothing more.
export const credit = source => source && h('p', { className: 'empty credit' },
  h('a', { href: source.url, rel: 'noopener', target: '_blank' }, t('Data: {name}', { name: source.name })));
