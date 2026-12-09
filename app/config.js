// Adding a competition is one line: its ESPN slug and display name.
export const COMPETITIONS = [
  { slug: 'eng.1', name: 'Premier League' },
  { slug: 'esp.1', name: 'La Liga' },
  { slug: 'ger.1', name: 'Bundesliga' },
  { slug: 'ita.1', name: 'Serie A' },
  { slug: 'fra.1', name: 'Ligue 1' },
  { slug: 'uefa.champions', name: 'Champions League' },
  { slug: 'uefa.europa', name: 'Europa League' },
  { slug: 'uefa.europa.conf', name: 'Conference League' },
];

export const competitionBySlug = slug => COMPETITIONS.find(c => c.slug === slug);
