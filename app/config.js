// Adding a competition is one line: its ESPN slug and display name (zones optional).
// zones: table positions marked in the standings, e.g. qualification places.
const UEFA_LEAGUE_PHASE = [
  { from: 1, to: 8, kind: 'r16', label: 'Round of 16' },
  { from: 9, to: 24, kind: 'playoff', label: 'Knockout play-off' },
];

export const COMPETITIONS = [
  { slug: 'eng.1', name: 'Premier League' },
  { slug: 'esp.1', name: 'La Liga' },
  { slug: 'ger.1', name: 'Bundesliga' },
  { slug: 'ita.1', name: 'Serie A' },
  { slug: 'fra.1', name: 'Ligue 1' },
  { slug: 'uefa.champions', name: 'Champions League', zones: UEFA_LEAGUE_PHASE },
  { slug: 'uefa.europa', name: 'Europa League', zones: UEFA_LEAGUE_PHASE },
  { slug: 'uefa.europa.conf', name: 'Conference League', zones: UEFA_LEAGUE_PHASE },
];

export const competitionBySlug = slug => COMPETITIONS.find(c => c.slug === slug);

export const zoneFor = (rank, zones) => zones?.find(z => rank >= z.from && rank <= z.to) ?? null;

// Other sports: off by default, switched on in Settings.
export const OTHER_SPORTS = [{ slug: 'nba', name: 'NBA', sport: 'basketball' }];

// B1: where problem reports go. The address is kept in two parts and joined only when used, so this file never
// holds it as one string for scrapers. issues: the public repository's GitHub issue forms are offered on the report page.
export const CONTACT = {
  email: ['nivikr+compactsports', 'gmail.com'],
  repo: 'https://github.com/NivRave/CompactSports',
  issues: true,
};
