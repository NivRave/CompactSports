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

// Competitions read from FIFA's public API (providers/fifa.js) because ESPN has no current data for them.
// local: shown by default where the language or the device's time zone is the competition's; elsewhere they are
// in Settings → Add competitions. source: the credit FIFA's terms ask for (I9; FIFA's page for one match could not
// be derived, so it links to fifa.com). fifa: FIFA's ids for the competition, season and stage, and the season's dates.
export const FIFA_COMPETITIONS = [
  { slug: 'isr.1', name: 'Israeli Premier League', provider: 'fifa', local: { lang: 'he', zone: 'Asia/Jerusalem' }, source: { name: 'FIFA', url: 'https://www.fifa.com/' },
    fifa: { competition: '2000000137', season: 'cbr00ay9uda1ju0ooqvb1ufbo', stage: 'cco1xmhdns4i9ztqigia3irdg', from: '2026-08-01', to: '2027-06-30' } },
];

export const competitionBySlug = slug => COMPETITIONS.find(c => c.slug === slug) ?? FIFA_COMPETITIONS.find(c => c.slug === slug);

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
