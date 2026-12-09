import { competitionBySlug } from '../config.js';

const MATCH_TABS = ['events', 'lineups', 'stats', 'commentary'];
const TEAM_TABS = ['matches', 'squad', 'stats', 'seasons'];
// Match and team pages accept any well-formed ESPN slug: team schedules link to cups and friendlies too.
const SLUG = /^[a-z0-9_.]+$/, ID = /^[0-9]+$/;
const COMP_TABS = ['matches', 'table', 'scorers', 'assists', 'bracket', 'insights', 'whatif'];
const NOT_FOUND = { name: 'notfound' };

export function parseRoute(hash = '') {
  const [page = '', a, b, c, ...rest] = hash.replace(/^#\/?/, '').split('/');
  if (rest.length) return NOT_FOUND;
  if ((page === '' || page === 'matches') && !b) {
    if (a === undefined || a === '') return { name: 'matches', day: null };
    return /^\d{8}$/.test(a) ? { name: 'matches', day: a } : NOT_FOUND;
  }
  if (page === 'match' && SLUG.test(a ?? '') && ID.test(b ?? '') && MATCH_TABS.includes(c ?? 'events')) {
    return { name: 'match', slug: a, id: b, tab: c ?? 'events' };
  }
  if (page === 'team' && SLUG.test(a ?? '') && ID.test(b ?? '') && TEAM_TABS.includes(c ?? 'matches')) {
    return { name: 'team', slug: a, id: b, tab: c ?? 'matches' };
  }
  if (page === 'player' && SLUG.test(a ?? '') && ID.test(b ?? '') && !c) return { name: 'player', slug: a, id: b };
  if (page === 'competitions' && !a) return { name: 'competitions' };
  if (page === 'settings' && !a) return { name: 'settings' };
  if (page === 'my' && !a) return { name: 'my' };
  if (page === 'search' && !a) return { name: 'search' };
  if ((page === 'vs' || page === 'pvs') && SLUG.test(a ?? '') && ID.test(b ?? '') && ID.test(c ?? '')) return { name: page, slug: a, a: b, b: c };
  if (page === 'ticker' && !a) return { name: 'ticker' };
  if (page === 'big' && !a) return { name: 'big' };
  if (page === 'my' && a === 'pick' && !b) return { name: 'my', pick: true };
  if (page === 'about' && !a) return { name: 'about' };
  if (page === 'competition' && SLUG.test(a ?? '') && COMP_TABS.includes(b ?? 'matches') && (!c || (b === 'matches' && /^\d{6}$/.test(c)))) {
    return { name: 'competition', slug: a, tab: b ?? 'matches', month: c ?? null };
  }
  return NOT_FOUND;
}

export const href = {
  matches: day => (day ? `#/matches/${day}` : '#/'),
  match: (slug, id, tab) => `#/match/${slug}/${id}${tab && tab !== 'events' ? '/' + tab : ''}`,
  competition: (slug, tab, month) => `#/competition/${slug}${tab && tab !== 'matches' ? '/' + tab : month ? '/matches' : ''}${month ? '/' + month : ''}`,
  team: (slug, id, tab) => `#/team/${slug}/${id}${tab && tab !== 'matches' ? '/' + tab : ''}`,
  player: (slug, id) => `#/player/${slug}/${id}`,
  competitions: () => '#/competitions',
  settings: () => '#/settings',
  search: () => '#/search',
  vs: (slug, a, b) => `#/vs/${slug}/${a}/${b}`,
  pvs: (slug, a, b) => `#/pvs/${slug}/${a}/${b}`,
  ticker: () => '#/ticker',
  big: () => '#/big',
  my: pick => (pick ? '#/my/pick' : '#/my'),
  about: () => '#/about',
};
