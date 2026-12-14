// G7 league insights and G8 what-if table: two competition tabs computed on the device from ESPN's results.
import { t } from '../lib/i18n.js';
import { fetchMonth, fetchCalendar, fetchStandings, sourceName } from '../providers/index.js';
import { cached, TTL } from '../lib/cache.js';
import { dayKey, monthTtl, addMonths, formatDate, kickoffTime } from '../lib/day.js';
import { seasonMonths, insights, sideTable, whatIf, upcoming } from '../lib/league.js';
import { href } from '../lib/router.js';
import { h, crest, emptyNote, formChips, fill, teamName, rowMark, failNote } from './dom.js';
import { current } from './schedule.js';
import { tableView } from './competitions.js';

const month = (slug, m) => cached(`month:${slug}:${m}`, monthTtl(m), () => fetchMonth(slug, m)).then(r => r.data, () => null);
// Some months may fail (shown as missing); all of them failing means offline.
const allMonths = lists => { if (lists.every(l => l === null)) throw new Error('offline'); return lists.map(l => l ?? []); };
const fail = (body, slug) => fill(body, failNote(t("Can't reach {source} right now.", { source: sourceName(slug) })));
const th = (text, cls = '', title) => h('th', { scope: 'col', className: cls, title }, text);
const teamCell = (r, slug) => h('td', { className: 'team-col' }, h('a', { className: 'team', href: href.team(slug, r.teamId) }, crest(r), teamName(r.teamId, r.team)));

// The season's results so far: one month scoreboard per month since the first match day (past months cached a day).
async function seasonResults(slug) {
  const today = dayKey();
  const [days, cur] = await Promise.all([cached('cal:' + slug, TTL.day, () => fetchCalendar(slug)).then(r => r.data, () => []), current(slug)]);
  const first = days.find(d => d <= today) ?? (cur.rounds[0] ? dayKey(new Date(cur.rounds[0].start)) : null);
  const months = seasonMonths(first, today).slice(-10);
  return allMonths(await Promise.all(months.map(m => month(slug, m)))).flat();
}

const VIEWS = [['form', 'Form'], ['home', 'Home'], ['away', 'Away'], ['cards', 'Discipline'], ['cs', 'Clean sheets']];
let view = 'form'; // kept while moving between competitions

export function renderInsights(body, route) {
  let live = true;
  Promise.all([seasonResults(route.slug), cached('tbl:' + route.slug, TTL.table, () => fetchStandings(route.slug)).then(r => r.data, () => [])])
    .then(([matches, table]) => {
      if (!live) return;
      body.removeAttribute('aria-busy');
      const rows = insights(matches);
      if (!rows.length) { fill(body, emptyNote(t('No results yet this season.'))); return; }
      const order = new Map(table.map(r => [r.teamId, r.rank]));
      // Discipline needs each match's cards; a provider whose results carry no events (FIFA) would show only zeros.
      const views = VIEWS.filter(([k]) => k !== 'cards' || matches.some(m => m.events?.length));
      if (!views.some(([k]) => k === view)) view = 'form';
      const out = h('div', {});
      const draw = () => {
        let table;
        if (view === 'home' || view === 'away') {
          table = h('table', { className: 'standings' },
            h('thead', {}, h('tr', {}, th('#', 'num'), th(t('Team'), 'team-col'), th(t('P'), 'num', t('Played')), th(t('W'), 'num wide', t('Won')),
              th(t('D'), 'num wide', t('Drawn')), th(t('L'), 'num wide', t('Lost')), th(t('GF'), 'num wide', t('Goals for')), th(t('GA'), 'num wide', t('Goals against')), th(t('Pts'), 'num', t('Points')))),
            h('tbody', {}, sideTable(rows, view).map(r => h('tr', {}, h('td', { className: 'num muted' }, r.rank), teamCell(r, route.slug),
              h('td', { className: 'num' }, r.p), h('td', { className: 'num wide' }, r.w), h('td', { className: 'num wide' }, r.d), h('td', { className: 'num wide' }, r.l),
              h('td', { className: 'num wide' }, r.gf), h('td', { className: 'num wide' }, r.ga), h('td', { className: 'num pts' }, r.pts)))));
        } else {
          const sorted = view === 'form' ? [...rows].sort((a, b) => (order.get(a.teamId) ?? 99) - (order.get(b.teamId) ?? 99))
            : view === 'cards' ? [...rows].sort((a, b) => (b.yellow + 3 * b.red) - (a.yellow + 3 * a.red))
              : [...rows].sort((a, b) => b.cleanSheets - a.cleanSheets);
          const cols = view === 'form' ? [th(t('Last 5'), 'num')] : view === 'cards' ? [th(t('Y'), 'num', t('Yellow cards')), th(t('R'), 'num', t('Red cards'))] : [th(t('CS'), 'num', t('Clean sheets'))];
          table = h('table', { className: 'standings' }, h('thead', {}, h('tr', {}, th('#', 'num'), th(t('Team'), 'team-col'), cols)),
            h('tbody', {}, sorted.map((r, i) => h('tr', {}, h('td', { className: 'num muted' }, view === 'form' ? order.get(r.teamId) ?? '' : i + 1), teamCell(r, route.slug),
              view === 'form' ? h('td', { className: 'num' }, formChips(r.form))
                : view === 'cards' ? [h('td', { className: 'num' }, r.yellow), h('td', { className: 'num pts' }, r.red)] : h('td', { className: 'num pts' }, r.cleanSheets)))));
        }
        fill(out, table, h('p', { className: 'empty' }, t('Worked out by CompactSports from this season\'s results ({n} matches).', { n: matches.filter(m => m.state === 'post').length })));
      };
      const pick = h('div', { className: 'segmented switch', role: 'group', 'aria-label': t('Insight') }, views.map(([k, label]) => h('button', {
        type: 'button', 'aria-pressed': String(view === k), onclick: e => { view = k; for (const b of pick.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); draw(); } }, t(label))));
      draw();
      fill(body, h('div', { className: 'view-switch' }, pick), out);
    }, () => { if (live) fail(body, route.slug); });
  return () => { live = false; };
}

// G8: enter scores for the coming fixtures and watch the table move. Nothing is stored.
export function renderWhatIf(body, route, comp) {
  let live = true;
  const now = new Date(), m0 = dayKey(now).slice(0, 6);
  Promise.all([cached('tbl:' + route.slug, TTL.table, () => fetchStandings(route.slug)).then(r => r.data), month(route.slug, m0), month(route.slug, addMonths(m0, 1))])
    .then(([rows, ...ms]) => {
      const [a, b] = allMonths(ms);
      if (!live) return;
      body.removeAttribute('aria-busy');
      const fixtures = upcoming([...a, ...b], now);
      if (!rows.length || !fixtures.length) { fill(body, emptyNote(t('No upcoming fixtures to play with.'))); return; }
      const scores = new Map(); // match id -> [home, away]
      const table = h('div', {});
      const redraw = () => {
        const entered = fixtures.filter(m => scores.get(m.id)?.every(v => Number.isInteger(v))).map(m => ({ match: m, home: scores.get(m.id)[0], away: scores.get(m.id)[1] }));
        fill(table, ...[tableView(whatIf(rows, entered), comp.zones, route.slug)].flat());
      };
      const box = (m, i) => h('input', { type: 'number', min: 0, max: 20, inputMode: 'numeric', className: 'score-box',
        'aria-label': t('{team} goals', { team: (i ? m.away : m.home).name }),
        oninput: e => { const s = scores.get(m.id) ?? [null, null]; s[i] = e.target.value === '' ? null : Math.max(0, Math.min(20, +e.target.value)); scores.set(m.id, s); redraw(); } });
      const list = h('ul', { className: 'plain-list' }, fixtures.map(m => h('li', { className: 'whatif-row' },
        h('span', { className: 'muted whatif-date' }, `${formatDate(m.date, { day: 'numeric', month: 'short' })} ${kickoffTime(m.date)}`),
        teamName(m.home.id, m.home.short || m.home.name, 'span', { className: 'whatif-team' }), box(m, 0), box(m, 1), teamName(m.away.id, m.away.short || m.away.name, 'span', { className: 'whatif-team' }))));
      redraw();
      fill(body, 
        h('p', { className: 'intro' }, t('Enter scores for the coming matches to see how the table would change. Nothing is saved.')),
        list,
        h('p', { className: 'empty' }, h('button', { type: 'button', className: 'btn', onclick: () => { scores.clear(); for (const i of list.querySelectorAll('input')) i.value = ''; redraw(); } }, t('Reset'))),
        table);
    }, () => { if (live) fail(body, route.slug); });
  return () => { live = false; };
}
