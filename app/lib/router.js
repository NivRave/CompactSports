import { competitionBySlug } from '../config.js';

const MATCH_TABS = ['events', 'lineups', 'stats', 'commentary'];
const TEAM_TABS = ['matches', 'squad', 'stats', 'seasons'];
// Match and team pages accept any well-formed ESPN slug: team schedules link to cups and friendlies too.
const SLUG = /^[a-z0-9_.]+$/, ID = /^[0-9a-z-]{1,40}$/; // FIFA's ids have letters, and its team ids start with "fifa-"
const COMP_TABS = ['table', 'matches', 'scorers', 'assists', 'bracket', 'insights', 'whatif'];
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
  if (page === 'help' && !a) return { name: 'help' };
  if (page === 'new' && !a) return { name: 'new' };
  if (page === 'report' && !a) return { name: 'report' };
  if (page === 'report' && a === 'idea' && !b) return { name: 'report', idea: true };
  if (page === 'report' && a === 'translation' && !b) return { name: 'report', translation: true };
  if (page === 'competition' && SLUG.test(a ?? '') && COMP_TABS.includes(b ?? 'table') && (!c || (b === 'matches' && /^\d{6}$/.test(c)))) {
    return { name: 'competition', slug: a, tab: b ?? 'table', month: c ?? null };
  }
  return NOT_FOUND;
}

export const href = {
  matches: day => (day ? `#/matches/${day}` : '#/'),
  match: (slug, id, tab) => `#/match/${slug}/${id}${tab && tab !== 'events' ? '/' + tab : ''}`,
  competition: (slug, tab, month) => `#/competition/${slug}${tab && tab !== 'table' ? '/' + tab : ''}${month ? '/' + month : ''}`,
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
  help: () => '#/help',
  whatsNew: () => '#/new',
  report: kind => (kind === 'translation' ? '#/report/translation' : kind ? '#/report/idea' : '#/report'),
};

// P5: a competition page's tabs, table first. Competitions without a table (cups) open on Matches instead.
// V5: international competitions have group tables, which Insights and What if (one league table) don't fit.
export const compTabs = ({ table, knockout, basket, intl = false }) => (basket ? ['table', 'matches']
  : [...(table ? ['table'] : []), 'matches', 'scorers', 'assists', ...(knockout ? ['bracket'] : []), ...(table && !intl ? ['insights', 'whatif'] : [])]);
// Configured competitions have a table; others as ESPN's catalogue says; unknown ones are given the benefit of the doubt.
// ESPN's catalogue flag is off between seasons (MLS in December), so a league slug ("usa.1") always counts as one.
export const hasTable = (slug, leagues) => !!competitionBySlug(slug) || /^[a-z]{3}\.\d+$/.test(slug) || (leagues.find(l => l.slug === slug)?.standings ?? true);
