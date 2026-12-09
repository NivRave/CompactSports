// Pieces shared by the My team hub and team pages: season summary and the table around a team.
import { t } from '../lib/i18n.js';
import { formatDate } from '../lib/day.js';
import { tableSlice, zoneGaps } from '../lib/team.js';
import { formChips, teamName, rowMark } from './dom.js';
import { scoreText, spoilerHidden } from '../lib/spoilers.js';
import { headToHead } from '../lib/team.js';
import { getPrefs } from '../lib/prefs.js';
import { href } from '../lib/router.js';
import { h, crest } from './dom.js';
import { ordinal } from './match.js';
import { zoneRowProps, zoneLegend } from './competitions.js';
import { zoneRows, seasonGames } from '../lib/zones.js';

const STREAK = { W: 'Won the last {n}', D: '{n} draws in a row', L: 'Lost the last {n}' };
const record = r => `${r.won}-${r.drawn}-${r.lost}`;

// T4: played, won, drawn, lost, goals, clean sheets, home and away, runs and the biggest win.
export function seasonView(s, teamId) {
  if (!s.played) return null;
  const cell = (label, value, title) => h('div', { title }, h('dt', {}, label), h('dd', {}, value));
  const w = s.biggestWin, home = w && w.home.id === teamId;
  const lines = [
    t('Home {home} · Away {away}', { home: record(s.home), away: record(s.away) }),
    [s.streak?.n >= 2 && t(STREAK[s.streak.result], { n: s.streak.n }),
      s.unbeaten >= 3 && s.unbeaten > (s.streak?.result === 'L' ? 0 : s.streak?.n ?? 0) && t('Unbeaten in {n}', { n: s.unbeaten })].filter(Boolean).join(' · '),
    w && t('Biggest win: {score} v {team} ({date})', {
      score: home ? `${w.home.score}–${w.away.score}` : `${w.away.score}–${w.home.score}`,
      team: (home ? w.away : w.home).name, date: formatDate(w.date, { day: 'numeric', month: 'short' }) }),
  ].filter(Boolean);
  return h('section', { className: 'season' },
    h('h2', { className: 'group-title' }, t('Season so far (all competitions)')),
    h('dl', { className: 'stat-grid' },
      cell(t('P'), s.played, t('Played')), cell(t('W'), s.won, t('Won')), cell(t('D'), s.drawn, t('Drawn')), cell(t('L'), s.lost, t('Lost')),
      cell(t('GF'), s.gf, t('Goals for')), cell(t('GA'), s.ga, t('Goals against')), cell(t('CS'), s.cleanSheets, t('Clean sheets'))),
    lines.map(line => h('p', { className: 'season-line' }, line)));
}

// T7: five rows of one table around the team, and the gap to the next zone above and below.
export function sliceView(rows, teamId, { slug, name, zoneOf }) {
  const slice = tableSlice(rows, teamId);
  if (!slice.length) return null;
  const zr = zoneRows(rows, zoneOf, seasonGames(slug, rows.length)), first = rows.indexOf(slice[0]);
  const sz = zr.slice(first, first + slice.length).map((z, i) => ({ ...z, start: i > 0 && z.start }));
  const gaps = zoneGaps(rows, teamId, zoneOf);
  const place = g => g.place ?? ordinal(g.rank);
  const gapLine = [
    gaps.above && (gaps.above.points === 0 ? t('Level on points with {place}', { place: place(gaps.above) })
      : gaps.above.points === 1 ? t('1 pt behind {place}', { place: place(gaps.above) }) : t('{n} pts behind {place}', { n: gaps.above.points, place: place(gaps.above) })),
    gaps.below && (gaps.below.points === 0 ? t('Level on points with {place}', { place: place(gaps.below) })
      : gaps.below.points === 1 ? t('1 pt clear of {place}', { place: place(gaps.below) }) : t('{n} pts clear of {place}', { n: gaps.below.points, place: place(gaps.below) })),
  ].filter(Boolean).join(' · ');
  return h('section', { className: 'slice' },
    h('h2', { className: 'group-title' }, h('a', { href: href.competition(slug, 'table') }, name)),
    zoneLegend(sz),
    h('table', { className: 'standings zoned' },
      h('thead', {}, h('tr', {}, h('th', { scope: 'col', className: 'num' }, '#'), h('th', { scope: 'col', className: 'team-col' }, t('Team')),
        h('th', { scope: 'col', className: 'num', title: t('Played') }, t('P')), h('th', { scope: 'col', className: 'num', title: t('Goal difference') }, t('GD')),
        h('th', { scope: 'col', className: 'num', title: t('Points') }, t('Pts')))),
      h('tbody', {}, slice.map((r, i) => h('tr', { ...zoneRowProps(sz[i]), className: zoneRowProps(sz[i]).className + (r.teamId === teamId ? ' is-me' : ''), 'aria-current': r.teamId === teamId ? 'true' : null },
        h('td', { className: 'num muted' }, r.rank),
        h('td', { className: 'team-col' }, h('a', { className: 'team', href: href.team(slug, r.teamId) }, crest(r), teamName(r.teamId, r.team))),
        h('td', { className: 'num' }, r.played), h('td', { className: 'num' }, r.gd), h('td', { className: 'num pts' }, r.points))))),
    gapLine && h('p', { className: 'season-line' }, gapLine));
}

// T9: the record against the next opponent and the last meetings.
export function h2hView(r, opponent, seasons, teamId) {
  const p = getPrefs();
  // Spoiler-free: hidden meetings are left out of the record, not just their scores.
  if (r.meetings.some(m => spoilerHidden(m, p))) r = headToHead([r.meetings.filter(m => !spoilerHidden(m, p))], teamId, opponent.id);

  if (!r.played) return h('section', {}, h('h2', { className: 'group-title' }, t('Head-to-head v {team}', { team: opponent.name })),
    h('p', { className: 'season-line' }, t('No meetings in the last {n} seasons.', { n: seasons })));
  return h('section', {},
    h('h2', { className: 'group-title' }, t('Head-to-head v {team}', { team: opponent.name })),
    h('p', { className: 'season-line' }, t('{played} meetings in {n} seasons: won {won}, drew {drawn}, lost {lost} · goals {gf}–{ga}',
      { played: r.played, n: seasons, won: r.won, drawn: r.drawn, lost: r.lost, gf: r.gf, ga: r.ga })),
    h('ul', { className: 'plain-list' }, r.meetings.slice(0, 5).map(m => h('li', {}, h('a', { className: 'away-row', href: href.match(m.slug, m.id) },
      scoreText(m, getPrefs()),
      h('small', { className: 'muted' }, ` · ${formatDate(m.date, { day: 'numeric', month: 'short', year: 'numeric' })} · ${m.comp ?? ''}`))))));
}

// T8: the next fixtures with each opponent's table position and recent form.
export function runInView(rows) {
  if (!rows.length) return null;
  return h('section', {},
    h('h2', { className: 'group-title' }, t('Next {n} fixtures', { n: rows.length })),
    h('ul', { className: 'plain-list' }, rows.map(({ match: m, opponent, home, rank, form }) => h('li', {},
      h('a', { className: 'list-row run-in', href: href.match(m.slug, m.id) },
        h('span', { className: 'run-date muted' }, formatDate(m.date, { day: 'numeric', month: 'short' })),
        h('span', { className: 'grow' }, home ? '' : '@ ', teamName(opponent.id, opponent.name), rank && h('small', { className: 'muted' }, ` · ${ordinal(rank)}`)),
        form.length > 0 && formChips(form))))));
}
