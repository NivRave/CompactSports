import { competitionBySlug } from '../config.js';

const MATCH_TABS = ['events', 'lineups', 'stats'];
const COMP_TABS = ['table', 'scorers', 'assists'];
const NOT_FOUND = { name: 'notfound' };

export function parseRoute(hash = '') {
  const [page = '', a, b, c, ...rest] = hash.replace(/^#\/?/, '').split('/');
  if (rest.length) return NOT_FOUND;
  if ((page === '' || page === 'matches') && !b) {
    if (a === undefined || a === '') return { name: 'matches', day: null };
    return /^\d{8}$/.test(a) ? { name: 'matches', day: a } : NOT_FOUND;
  }
  if (page === 'match' && competitionBySlug(a) && b && MATCH_TABS.includes(c ?? 'events')) {
    return { name: 'match', slug: a, id: b, tab: c ?? 'events' };
  }
  if (page === 'competitions' && !a) return { name: 'competitions' };
  if (page === 'settings' && !a) return { name: 'settings' };
  if (page === 'competition' && competitionBySlug(a) && !c && COMP_TABS.includes(b ?? 'table')) {
    return { name: 'competition', slug: a, tab: b ?? 'table' };
  }
  return NOT_FOUND;
}

export const href = {
  matches: day => (day ? `#/matches/${day}` : '#/'),
  match: (slug, id, tab) => `#/match/${slug}/${id}${tab && tab !== 'events' ? '/' + tab : ''}`,
  competition: (slug, tab) => `#/competition/${slug}${tab && tab !== 'table' ? '/' + tab : ''}`,
  competitions: () => '#/competitions',
  settings: () => '#/settings',
};
