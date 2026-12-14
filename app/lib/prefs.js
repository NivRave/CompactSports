import { t, LANGS, getLang } from './i18n.js';
import { COMPETITIONS, FIFA_COMPETITIONS, OTHER_SPORTS } from '../config.js';

// Personal settings and favourites. Stored on this device only, under a key the offline cache never prunes.
const KEY = 'csp:prefs';
const SLUG = /^[a-z0-9_.]+$/;

export const DEFAULTS = Object.freeze({
  teams: [],         // followed teams: {id, name, short, logo, color, altColor}
  players: [],       // followed players: {id, name, slug}
  primary: '',       // id of "my team" (one of the followed teams): the hub, colours, default alerts
  comps: [],         // followed competition slugs (sorted first)
  order: [],         // user's competition order (slugs); others follow in config order
  hidden: [],        // competitions not shown or fetched
  time: '24',        // '24' | '12'
  theme: 'auto',     // 'auto' | 'light' | 'dark'
  refresh: 30,       // seconds between live refreshes; 0 = manual
  dataSaver: false,  // 60 s refresh and no crest images
  start: 'matches',  // 'matches' | 'competitions'
  alerts: 'followed', // in-app alerts for: 'followed' | 'all' | 'off'
  sound: false,      // a short tone with each alert
  vibrate: true,     // vibrate with each alert, where supported
  hintSeen: false,   // the one-time install hint was shown
  welcomed: false,   // the first-run team picker was offered
  seenChange: '',    // V31: the newest change the user was told about (a CHANGELOG.md date)
  wakeHintSeen: false, // the keep-screen-on button was explained once
  extra: [],         // competitions added from ESPN's catalogue: {slug, name}
  relay: '',         // push relay address (the owner's own relay)
  alertMatches: [],  // match ids with the bell on
  muted: [],         // competitions with push alerts muted
  pushEvents: { kickoff: true, goal: true, red: true, 'half-time': false, 'full-time': true, lineups: true, hour: false, moved: true, digest: true },
  quietFrom: '',     // quiet hours, 'HH:MM' in the device time zone
  quietTo: '',
  lang: 'auto',      // 'auto' (from the browser) or a key of LANGS in i18n.js
  spoilers: 'off',   // hide scores: 'off' | 'followed' (my teams' matches) | 'all'
  teamColours: true, // tint the accent with my team's colour where it is readable
  sports: { nba: false }, // other sports shown alongside football
});

// Each field keeps its stored value only if valid, so a bad value never breaks the app.
const VALID = {
  teams: v => Array.isArray(v),
  primary: v => typeof v === 'string',
  players: v => Array.isArray(v),
  comps: v => Array.isArray(v),
  order: v => Array.isArray(v),
  hidden: v => Array.isArray(v),
  time: v => v === '24' || v === '12',
  theme: v => ['auto', 'light', 'dark'].includes(v),
  refresh: v => [0, 15, 30, 60].includes(v),
  dataSaver: v => typeof v === 'boolean',
  start: v => v === 'matches' || v === 'competitions',
  alerts: v => ['followed', 'all', 'off'].includes(v),
  sound: v => typeof v === 'boolean',
  vibrate: v => typeof v === 'boolean',
  hintSeen: v => typeof v === 'boolean',
  welcomed: v => typeof v === 'boolean',
  seenChange: v => typeof v === 'string',
  wakeHintSeen: v => typeof v === 'boolean',
  extra: v => Array.isArray(v),
  relay: v => typeof v === 'string' && (v === '' || /^https:\/\/[^\s/]+(\/\S*)?$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/\S*)?$/.test(v)),
  alertMatches: v => Array.isArray(v),
  muted: v => Array.isArray(v),
  pushEvents: v => v && typeof v === 'object' && !Array.isArray(v),
  quietFrom: v => typeof v === 'string' && (v === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(v)),
  quietTo: v => typeof v === 'string' && (v === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(v)),
  lang: v => v === 'auto' || Object.hasOwn(LANGS, v),
  teamColours: v => typeof v === 'boolean',
  spoilers: v => ['off', 'followed', 'all'].includes(v),
  sports: v => v && typeof v === 'object' && !Array.isArray(v),
};

// Fields cleaned entry by entry, so one bad entry doesn't wipe the rest.
const strings = v => v.filter(s => typeof s === 'string');
const HEX = /^#[0-9a-f]{6}$/;
const CLEAN = {
  teams: v => v.filter(x => x && typeof x === 'object' && typeof x.id === 'string')
    .map(x => ({ id: x.id, name: String(x.name ?? ''), short: String(x.short ?? ''), logo: typeof x.logo === 'string' ? x.logo : null,
      color: HEX.test(x.color) ? x.color : null, altColor: HEX.test(x.altColor) ? x.altColor : null,
      league: SLUG.test(x.league ?? '') ? x.league : null })),
  players: v => v.filter(x => x && typeof x === 'object' && /^\d+$/.test(x.id ?? '') && typeof x.name === 'string' && SLUG.test(x.slug ?? ''))
    .map(x => ({ id: x.id, name: x.name, slug: x.slug })),
  comps: strings, order: strings, hidden: strings, alertMatches: strings, muted: strings,
  extra: v => v.filter(e => e && typeof e === 'object' && SLUG.test(e.slug ?? '') && typeof e.name === 'string').map(e => ({ slug: e.slug, name: e.name })),
  sports: v => ({ nba: v.nba === true }),
  pushEvents: v => Object.fromEntries(Object.entries(DEFAULTS.pushEvents).map(([k, d]) => [k, typeof v[k] === 'boolean' ? v[k] : d])),
};

export function sanitize(raw) {
  const p = {};
  for (const k of Object.keys(DEFAULTS)) p[k] = raw && VALID[k](raw[k]) ? (CLEAN[k]?.(raw[k]) ?? raw[k]) : DEFAULTS[k];
  if (!p.teams.some(x => x.id === p.primary)) p.primary = '';
  // One followed team and no choice made (e.g. followed before "my team" existed): that team is mine.
  if (!p.primary && p.teams.length === 1) p.primary = p.teams[0].id;
  return p;
}

function defaultStore() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

export function loadPrefs(store = defaultStore()) {
  try { return sanitize(JSON.parse(store.getItem(KEY))); } catch { return sanitize(null); }
}

export function savePrefs(p, store = defaultStore()) {
  try { store.setItem(KEY, JSON.stringify(p)); } catch { /* storage off or full: settings last for this visit only */ }
}

let current = null;
export const getPrefs = () => (current ??= loadPrefs());

export function updatePrefs(fn) {
  current = sanitize(fn(getPrefs()));
  savePrefs(current);
  globalThis.dispatchEvent?.(new Event('prefs'));
  return current;
}

// I10: a FIFA competition is shown by default, first, where it is local (the app's language or the device's time zone).
const zone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return ''; } };
export const isLocal = (c, lang = getLang(), tz = zone()) => !!c.local && (c.local.lang === lang || c.local.zone === tz);
const named = c => ({ ...c, name: t(c.name) }); // their names are in the language files (ESPN's names stay as sent)

// The default competitions plus any added from the catalogue.
export const allCompetitions = p => [...FIFA_COMPETITIONS.filter(c => isLocal(c)).map(named), ...COMPETITIONS.map(c => (c.intl ? named(c) : c)),
  ...FIFA_COMPETITIONS.filter(c => !isLocal(c) && p.extra.some(e => e.slug === c.slug)).map(c => ({ ...named(c), added: true })),
  ...p.extra.filter(e => !COMPETITIONS.some(c => c.slug === e.slug) && !FIFA_COMPETITIONS.some(c => c.slug === e.slug)).map(e => ({ ...e, added: true })),
  ...OTHER_SPORTS.filter(s => p.sports[s.slug])];

export const findCompetition = slug => allCompetitions(getPrefs()).find(c => c.slug === slug)
  ?? FIFA_COMPETITIONS.filter(c => c.slug === slug).map(named)[0]; // a FIFA competition opened from a link, not added

// Milliseconds between live refreshes; 0 means manual only.
export const refreshMs = p => (p.dataSaver ? 60_000 : p.refresh * 1000);

const without = (list, v) => list.filter(x => x !== v);

export const isFollowed = (p, teamId) => p.teams.some(t => t.id === teamId);

// V5: a followed national team besides my team, shown on My team ("club and country").
export const countryTeam = (p, intl) => p.teams.find(x => x.id !== p.primary && intl(x.league)) ?? null;

// The first team followed becomes "my team"; unfollowing my team leaves none until another is chosen.
export function toggleTeam(p, team) {
  if (isFollowed(p, team.id)) return { ...p, teams: p.teams.filter(t => t.id !== team.id), primary: p.primary === team.id ? '' : p.primary };
  return { ...p, teams: [...p.teams, { id: team.id, name: team.name, short: team.short, logo: team.logo ?? null, color: team.color ?? null, altColor: team.altColor ?? null, league: team.league ?? null }],
    primary: p.primary || team.id };
}
export const setPrimary = (p, team) => ({ ...(isFollowed(p, team.id) ? p : toggleTeam(p, team)), primary: team.id });
export const primaryTeam = p => p.teams.find(t => t.id === p.primary) ?? null;

export const toggleComp = (p, slug) => ({ ...p, comps: p.comps.includes(slug) ? without(p.comps, slug) : [...p.comps, slug] });

export const toggleHidden = (p, slug) => ({ ...p, hidden: p.hidden.includes(slug) ? without(p.hidden, slug) : [...p.hidden, slug] });

// Move one competition up (-1) or down (+1) within the full current order.
export function moveComp(p, slug, dir, slugs) {
  const order = [...p.order.filter(s => slugs.includes(s)), ...slugs.filter(s => !p.order.includes(s))];
  const i = order.indexOf(slug), j = i + dir;
  if (i < 0 || j < 0 || j >= order.length) return { ...p, order };
  [order[i], order[j]] = [order[j], order[i]];
  return { ...p, order };
}

// Shown competitions: followed first, then the user's order, then the rest in config order.
export function orderedCompetitions(all, p) {
  const rank = c => {
    const i = p.order.indexOf(c.slug);
    return i < 0 ? p.order.length + all.indexOf(c) : i;
  };
  return all.filter(c => !p.hidden.includes(c.slug))
    .sort((a, b) => p.comps.includes(b.slug) - p.comps.includes(a.slug) || rank(a) - rank(b));
}

// Moving settings between devices without an account: a small JSON file the user keeps.
export const exportPrefs = p => JSON.stringify({ app: 'CompactSports', version: 1, exported: new Date().toISOString(), prefs: p }, null, 2);

export function importPrefs(text) {
  let d;
  try { d = JSON.parse(text); } catch { d = null; }
  if (!d || d.app !== 'CompactSports' || typeof d.prefs !== 'object' || d.prefs === null) {
    throw new Error(t('This is not a CompactSports settings file.'));
  }
  return sanitize(d.prefs);
}

// T16: the very first open (no team followed, not opened from a link) goes to the team picker, once.
export const firstRun = (p, hash) => !p.welcomed && !p.teams.length && !hash;

// Keep a followed team's stored details (crest, colours) current with what ESPN last said.
export const refreshTeam = (p, team) => ({ ...p, teams: p.teams.map(x => (x.id === team.id
  ? { ...x, logo: team.logo ?? x.logo, color: team.color ?? x.color, altColor: team.altColor ?? x.altColor, league: team.league ?? x.league } : x)) });

// T13: followed players (their goals alert like a followed team's; they are marked in lineups and listed on My team).
export const isFollowedPlayer = (p, id) => p.players.some(x => x.id === id);
export const togglePlayer = (p, player) => ({ ...p, players: isFollowedPlayer(p, player.id)
  ? p.players.filter(x => x.id !== player.id) : [...p.players, { id: player.id, name: player.name, slug: player.slug }] });
