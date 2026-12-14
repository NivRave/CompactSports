import { keepPolling } from '../lib/alerts.js';
import { getLang, locale, t } from '../lib/i18n.js';
import { fetchSummary, fetchStandings } from '../providers/index.js';
import { cached, TTL } from '../lib/cache.js';
import { startPoll } from '../lib/poll.js';
import { dayKey, kickoffTime } from '../lib/day.js';
import { href, parseRoute } from '../lib/router.js';
import { h, crest, staleNote, emptyNote, tabs, starButton, formChips, put, fill, teamName, playerStar, failNote } from './dom.js';
import { getPrefs, updatePrefs, isFollowed, toggleTeam, refreshMs, findCompetition, isFollowedPlayer } from '../lib/prefs.js';
import { recapLines } from '../lib/share.js';
import { runningScores, headerStatus } from '../lib/events.js';
import { eventIcon } from './icons.js';
import { momentum, chanceTotals, upTo } from '../lib/pitch.js';
import { minuteOf } from '../lib/ticker.js';
import { svg, credit, updatedAt } from './dom.js';
import { statusLines, statusLong } from './matches.js';
import { shotMap, lineupPitch, openPlayerSheet } from './pitchview.js';
import { watch, liveTitle, scoreLine, wakeLockButton } from './alerts.js';
import { iconButton, shareCard, addToCalendar } from './extras.js';
import { svg as svgEl } from './dom.js';
import { spoilerHidden, reveal } from '../lib/spoilers.js';

const KIND_LABEL = { goal: 'Goal', penalty: 'Penalty goal', 'own-goal': 'Own goal', 'pen-missed': 'Penalty missed', 'no-goal': 'Goal disallowed',
  yellow: 'Yellow card', red: 'Red card', sub: 'Substitution' };
const label = e => (e.second ? 'Second yellow card' : KIND_LABEL[e.kind]);

// A row of buttons that switches a view option; `pick` re-renders.
function switcher(label, options, value, pick) {
  return h('div', { className: 'segmented switch', role: 'group', 'aria-label': label }, options.map(([v, text]) =>
    h('button', { type: 'button', 'aria-pressed': String(v === value), onclick: () => pick(v) }, text)));
}

// D1: the bell asks the relay for alerts about this one match.
function bellButton(m) {
  const btn = h('button', { type: 'button', className: 'icon-btn bell' },
    svgEl('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svgEl('path', { d: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0' })));
  const sync = () => {
    const on = getPrefs().alertMatches.includes(m.id);
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', on ? t('Stop alerts for this match') : t('Alert me for this match'));
    btn.title = btn.getAttribute('aria-label');
  };
  btn.addEventListener('click', () => {
    updatePrefs(p => ({ ...p, alertMatches: p.alertMatches.includes(m.id) ? p.alertMatches.filter(x => x !== m.id) : [...p.alertMatches, m.id] }));
    sync();
  });
  sync();
  return btn;
}

export function ordinal(n) {
  if (getLang() !== 'en') return String(n); // other languages' ordinals aren't a suffix; the plain number reads right
  const teen = n % 100 >= 11 && n % 100 <= 13;
  return n + (teen ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
}

function header(m, slug, hide = false) {
  const score = s => (s.score ?? '');
  const noScore = m.home.score == null && m.away.score == null;
  const centre = hide ? h('span', { className: 'mh-score mh-time' }, '• – •')
    : m.phase === 'scheduled' ? h('span', { className: 'mh-score mh-time' }, statusLines(m)[0])
    : noScore ? h('span', { className: 'mh-score mh-time' }, statusLines(m)[0])
      : h('span', { className: 'mh-score' }, `${score(m.home)} – ${score(m.away)}`);
  const date = new Date(m.date).toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short' });
  const follow = side => side.id && starButton(side.name, () => isFollowed(getPrefs(), side.id), () => updatePrefs(p => toggleTeam(p, { ...side, league: side.league ?? slug })));
  // Competitions outside the configured list (cups, friendlies) show ESPN's name, without a link.
  const known = findCompetition(slug);
  const comp = known ? h('a', { className: 'mh-comp', href: href.competition(slug) }, known.name)
    : h('span', { className: 'mh-comp' }, m.compName || '');
  // Team pages cover football; basketball teams are shown without a link.
  // The crest is part of the team link, so the link is a full-size tap target (L1).
  const team = side => h('span', { className: 'mh-team' },
    side.id && m.sport !== 'basketball' ? h('a', { className: 'mh-link', href: href.team(slug, side.id) }, crest(side), teamName(side.id, side.name))
      : [crest(side), h('span', {}, side.name)], follow(side));
  return h('div', { className: 'match-head' + (m.state === 'in' ? ' is-live' : '') },
    comp,
    h('div', { className: 'mh-row' }, team(m.home), centre, team(m.away)),
    h('p', { className: 'mh-status' }, headerStatus(m, new Date(), statusLong, () => date)),
    m.ko && !hide && h('p', { className: 'mh-ko' }, [m.ko.round, m.ko.leg].filter(Boolean).join(' · '),
      m.ko.aggregate && m.ko.note && h('span', {}, m.ko.note.replace(/^\d\w+ Leg - /, ''))));
}

// Momentum: CompactSports' own rough measure of attacking pressure per 5 minutes, from play positions.
function momentumChart(match, plays, full = null) {
  if (plays.length < 20) return null;
  const last = full ?? Math.max(90, ...plays.map(p => p.minute));
  const values = momentum(plays, Math.min(last, 120));
  const w = 100 / values.length;
  const homeShare = values.filter(v => v > 0).length;
  return h('section', {},
    h('h2', { className: 'group-title' }, t('Momentum '), h('span', { className: 'tag' }, t('experimental'))),
    h('div', { className: 'pitch-wrap' },
      svg('svg', { viewBox: '0 0 100 40', class: 'momentum', role: 'img', preserveAspectRatio: 'none',
        'aria-label': t('Momentum: {home} on top in {a} of {n} five-minute spells, {away} in {b}.', { home: match.home.name, a: homeShare, n: values.length, away: match.away.name, b: values.filter(v => v < 0).length }) },
      svg('line', { x1: 0, y1: 20, x2: 100, y2: 20, class: 'mo-axis' }),
      svg('line', { x1: 50, y1: 0, x2: 50, y2: 40, class: 'mo-half' }),
      values.map((v, i) => svg('rect', { x: i * w + 0.4, width: w - 0.8, y: v > 0 ? 20 - v * 19 : 20, height: Math.abs(v) * 19, class: v > 0 ? 'mo-home' : 'mo-away' }))),
      h('p', { className: 'mo-legend' }, h('span', { className: 'mo-key home' }), match.home.short || match.home.name, h('span', { className: 'mo-key away' }), match.away.short || match.away.name,
        h('small', { className: 'muted block' }, t('Calculated by CompactSports from where play happened; not an official statistic.')))));
}

// Basketball: points per quarter (and overtime), then team stats.
function basketballView(d) {
  const m = d.match, periods = m.periods ?? [];
  const label = i => (i < 4 ? `Q${i + 1}` : `OT${i > 4 ? i - 3 : ''}`);
  const box = periods.length > 0 && h('table', { className: 'standings box-score' },
    h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, t('Team')), periods.map((_, i) => h('th', { scope: 'col', className: 'num' }, label(i))), h('th', { scope: 'col', className: 'num' }, t('Total')))),
    h('tbody', {}, [[m.home, 0], [m.away, 1]].map(([side, k]) => h('tr', {},
      h('th', { scope: 'row' }, side.short || side.name), periods.map(p => h('td', { className: 'num' }, p[k])), h('td', { className: 'num pts' }, side.score ?? '')))));
  return h('div', {}, box || emptyNote(t('No stats yet.')), d.stats.length > 0 && statsView({ ...d, shots: [], plays: [] }));
}

// Before kickoff the Events tab is a preview: form, table positions, venue.
function previewView({ match: m, form, venue }, slug) {
  const name = id => (id === m.home.id ? m.home.name : id === m.away.id ? m.away.name : '');
  const table = h('div', {});
  const parts = [
    form.length > 0 && h('section', { className: 'preview' },
      h('h2', { className: 'group-title' }, t('Form')),
      h('ul', { className: 'plain-list' }, form.map(f => h('li', { className: 'list-row' },
        h('span', { className: 'grow' }, name(f.teamId)), formChips(f.results))))),
    table,
    venue && h('section', { className: 'preview' },
      h('h2', { className: 'group-title' }, t('Venue')),
      h('p', { className: 'preview-line' }, venue.name, venue.city && h('span', { className: 'muted' }, ` · ${venue.city}`))),
  ].filter(Boolean);
  // Table positions come from the cached standings; leave them out if there is no table.
  cached('tbl:' + slug, TTL.table, () => fetchStandings(slug)).then(r => {
    const rows = [m.home, m.away].map(s => r.data.find(x => x.teamId === s.id)).filter(Boolean);
    if (rows.length && table.isConnected) fill(table, h('section', { className: 'preview' },
      h('h2', { className: 'group-title' }, t('Table')),
      h('ul', { className: 'plain-list' }, rows.map(x => h('li', { className: 'list-row' },
        h('span', { className: 'grow' }, x.team), h('span', { className: 'muted' }, t('{rank} · {points} pts', { rank: ordinal(x.rank), points: x.points })))))));
  }, () => {});
  return parts.length > 1 || form.length || venue ? h('div', {}, parts) : emptyNote(t('No events yet.'));
}

const NOT_HERE = () => emptyNote(t('Not available for this league.'));
function commentaryView({ commentary, source }) {
  if (source && !commentary.length) return NOT_HERE();
  if (!commentary.length) return emptyNote(t('Commentary starts at kickoff.'));
  return h('ol', { className: 'commentary' }, commentary.map(c => h('li', {},
    h('span', { className: 'cm-min' }, c.minute), h('span', { className: 'cm-text' }, c.text))));
}

// T15: after full time, a short recap of a followed team's match, shareable as an image.
function recapView(d) {
  const m = d.match, r = recapLines(d);
  const col = (side, list) => h('div', { className: 'recap-col' }, h('strong', {}, m[side].short || m[side].name), list.map(x => h('span', { className: 'block muted' }, x)));
  return h('section', { className: 'recap' },
    h('h2', { className: 'group-title split' }, t('Recap'),
      h('button', { type: 'button', className: 'mini-btn', onclick: () => shareCard(m, r) }, t('Share recap'))),
    h('div', { className: 'recap-goals' }, col('home', r.home), col('away', r.away)),
    r.stats.length > 0 && h('table', { className: 'standings recap-stats' }, h('tbody', {}, r.stats.map(([label, a, b]) =>
      h('tr', {}, h('td', { className: 'num' }, a), h('th', { scope: 'row' }, t(label)), h('td', { className: 'num' }, b))))),
    d.shots.length > 0 && h('div', { className: 'pitch-wrap recap-map' }, shotMap(m, d.shots)[0]));
}
const isRecap = m => ['ft', 'aet', 'pens'].includes(m.phase) && [m.home.id, m.away.id].some(id => isFollowed(getPrefs(), id));

function eventsView(d) {
  const { match, events } = d;
  if (!events.length) return emptyNote(t('No events yet.'));
  const scores = runningScores(events, match);
  const list = h('ol', { className: 'events' }, events.map((e, i) => {
    const [first = '', second] = e.players;
    const who = e.kind === 'sub'
      ? [h('span', { className: 'ev-in' }, h('span', { className: 'sr-only' }, t('In: ')), first),
         second && h('span', { className: 'ev-out' }, h('span', { className: 'sr-only' }, t('Out: ')), second)]
      : [h('span', { className: 'ev-main' }, first),
         second && (e.kind === 'goal' || e.kind === 'penalty') && h('span', { className: 'ev-sub' }, t('Assist: {name}', { name: second }))];
    const side = e.teamId === match.away.id ? 'away' : 'home';
    const detail = h('span', { className: 'ev-detail' },
      h('span', { className: `ev-marker kind-${e.kind}`, title: t(label(e)) }, eventIcon(e), h('span', { className: 'sr-only' }, t(label(e)) + ': ')),
      h('span', { className: 'ev-who' }, who));
    return h('li', { className: 'event ' + side },
      side === 'home' ? detail : h('span'),
      h('span', { className: 'ev-min' }, e.minute, scores[i] && h('span', { className: 'ev-score' }, scores[i])),
      side === 'away' ? detail : h('span'));
  }));
  return isRecap(match) ? h('div', {}, recapView(d), list) : list;
}

function lineupsView({ lineups }, slug, ui, redraw) {
  if (!lineups.length) return emptyNote(t('Lineups not announced yet.'));
  const sheet = l => p => openPlayerSheet(p, l, p.id ? href.player(slug, p.id) : null);
  const pitch = ui.lineup === 'pitch' ? lineupPitch(lineups, (p, l) => sheet(l)(p)) : null;
  const player = (p, l) => h('li', { className: 'player tappable', tabindex: '0', role: 'button', 'aria-label': t('{player}. Show match stats', { player: `${p.jersey} ${p.name}` }),
    onclick: () => sheet(l)(p), onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sheet(l)(p); } } },
    h('span', { className: 'jersey' }, p.jersey),
    h('span', { className: 'pname' }, p.name, p.captain && h('span', { className: 'muted' }, ' ' + t('(C)'))),
    playerStar(p.id),
    p.subbedOut && h('span', { className: 'tag' }, t('off')),
    p.subbedIn && h('span', { className: 'tag' }, t('on')),
    h('span', { className: 'pos' }, p.position));
  const lists = h('div', { className: 'lineups' }, lineups.map(l => h('section', { className: 'lineup' },
    h('h2', { className: 'group-title' }, l.teamId ? h('a', { href: href.team(slug, l.teamId) }, l.team) : l.team, l.formation && h('span', { className: 'formation' }, l.formation)),
    !pitch && h('ul', { className: 'players' }, l.starters.map(p => player(p, l))),
    l.subs.length > 0 && h('h3', { className: 'group-title' }, t('Substitutes')),
    l.subs.length > 0 && h('ul', { className: 'players' }, l.subs.map(p => player(p, l))),
    l.coach && h('p', { className: 'empty' }, t('Coach: {name}', { name: l.coach })))));
  const canPitch = ui.lineup !== 'pitch' ? !!lineupPitch(lineups, () => {}) : !!pitch;
  return h('div', {},
    canPitch && h('div', { className: 'view-switch' }, switcher(t('Lineup view'), [['pitch', t('Pitch')], ['list', t('List')]], ui.lineup, v => { ui.lineup = v; redraw(); })),
    pitch && h('div', { className: 'pitch-wrap' }, pitch),
    lists);
}

// G6: a minute slider replays the match: events, shot map, chance quality and momentum up to that minute.
// The slider only redraws what is below it, so dragging keeps its focus.
function statsView(d, slug, ui, redraw) {
  const { stats, shots, match, plays = [], events = [] } = d;
  // I5: FIFA gives possession only; the shot map, momentum and replay need ESPN's play-by-play.
  if (d.source) return h('div', {}, stats.length ? statsBody(d, ui, redraw) : emptyNote(t('No stats yet.')), emptyNote(t('Shot map, momentum and replay are not available for this league.')));
  if (!stats.length && !shots.length) return emptyNote(t('No stats yet.'));
  if (match.state === 'pre' || (!shots.length && plays.length < 20)) return statsBody(d, ui, redraw);
  const end = Math.max(90, ...plays.map(p => p.minute), ...events.map(e => minuteOf(e.minute)));
  const body = h('div', {});
  const label = h('span', {});
  const draw = () => {
    const cut = ui.upTo == null ? null : upTo(d, ui.upTo);
    label.textContent = cut ? t('Replay: up to {min}\' · {home}–{away}', { min: ui.upTo, home: cut.score.home, away: cut.score.away }) : t('Replay: whole match');
    fill(body, statsBody(cut ? { ...d, shots: cut.shots, plays: cut.plays, events: cut.events } : d, ui, redraw, cut ? end : null, cut));
  };
  const slider = h('input', { type: 'range', min: 0, max: end, step: 1, value: ui.upTo ?? end, className: 'replay-range', 'aria-label': t('Replay the match up to a minute'),
    oninput: e => { ui.upTo = +e.target.value >= end ? null : +e.target.value; draw(); } });
  draw();
  return h('div', {}, h('div', { className: 'replay' }, label, slider), body);
}

const EV_KINDS = { goal: 'Goal', penalty: 'Penalty goal', 'own-goal': 'Own goal', red: 'Red card' };
function statsBody({ stats, shots, match, plays = [] }, ui, redraw, full = null, cut = null) {
  const chances = shots.length > 0 && chanceTotals(shots);
  const sofar = cut && cut.events.filter(e => EV_KINDS[e.kind]);
  const map = shots.length > 0 && h('section', {},
    h('h2', { className: 'group-title' }, t('Shot map')),
    h('div', { className: 'view-switch' }, switcher(t('Shots by team'), [['all', t('Both')], ['home', match.home.short || t('Home')], ['away', match.away.short || t('Away')]], ui.shots, v => { ui.shots = v; redraw(); })),
    h('div', { className: 'pitch-wrap' }, shotMap(match, shots, ui.shots)),
    // G5: labelled as CompactSports' own experimental estimate wherever it appears; never called xG.
    h('p', { className: 'chance' }, h('strong', {}, t('Chance quality')), ' ', h('span', { className: 'tag' }, t('experimental')),
      h('span', { className: 'chance-v' }, `${match.home.short || match.home.name} ${chances.home.toFixed(1)} – ${chances.away.toFixed(1)} ${match.away.short || match.away.name}`),
      h('small', { className: 'muted block' }, t('CompactSports\' own estimate of how good the chances were, from where each shot was taken. Not an official statistic.'))));
  const flow = momentumChart(match, plays, full);
  // While replaying, the full-match stats would give the ending away, so they wait for the end of the slider.
  if (cut) return h('div', {}, sofar.length > 0 && h('ul', { className: 'plain-list' }, sofar.map(e => h('li', { className: 'tick-mini' },
    `${e.minute} ${t(EV_KINDS[e.kind])} · ${e.players[0] ?? ''} (${e.teamId === match.home.id ? match.home.short || match.home.name : match.away.short || match.away.name})`))), map, flow);
  return h('div', {}, map, flow, stats.length > 0 && h('h2', { className: 'group-title' }, t('Match stats')), stats.length > 0 && h('ul', { className: 'stats' }, stats.map(s => {
    const a = parseFloat(s.home) || 0, b = parseFloat(s.away) || 0;
    const share = a + b > 0 ? (a / (a + b)) * 100 : 50;
    const fmt = v => (s.key === 'possessionPct' && v !== '' ? v + '%' : v);
    const bar = h('span', { className: 'stat-bar', 'aria-hidden': 'true' });
    bar.style.setProperty('--share', share.toFixed(1) + '%'); // CSSOM, allowed under the CSP's style-src 'self'
    return h('li', { className: 'stat' },
      h('span', { className: 'stat-v' }, fmt(s.home)),
      h('span', { className: 'stat-label' }, t(s.label)),
      h('span', { className: 'stat-v' }, fmt(s.away)),
      bar);
  })));
}

const VIEWS = { events: eventsView, lineups: lineupsView, stats: statsView, commentary: commentaryView };

export function render(el, route, shell) {
  const from = shell.from?.();
  const fromList = from && parseRoute(from).name === 'matches' ? from : null; // Back returns to the day list it came from
  shell.header({ title: t('Match'), back: fromList ?? '#/' });
  const head = h('div', {});
  const body = h('div', { 'aria-busy': 'true' }, emptyNote(t('Loading…')));
  const basket = findCompetition(route.slug)?.sport === 'basketball';
  put(el, head,
    !basket && tabs([['events', t('Events')], ['lineups', t('Lineups')], ['stats', t('Stats')], ['commentary', t('Commentary')]]
      .map(([k, label]) => [k, label, href.match(route.slug, route.id, k)]), route.tab),
    body);

  let lastOk = null; // savedAt of the data on screen, if any
  let releaseWake = null; // match mode, offered while the match is live
  let actionsAdded = false;
  const ui = { lineup: 'pitch', shots: 'all' }; // view options survive the 30 s refresh
  let lastData = null;
  // S3: once the score header has gone under the pinned bars, the title bar shows the score instead of "ARS v RMA".
  let titles = null; // [plain, with the score]
  const syncTitle = () => {
    if (!titles) return;
    const pinned = document.querySelector('.topbar').getBoundingClientRect().bottom + (el.querySelector('.tabs')?.offsetHeight ?? 0);
    shell.heading(head.getBoundingClientRect().bottom <= pinned ? titles[1] : titles[0]);
  };
  addEventListener('scroll', syncTitle, { passive: true });
  const draw = () => {
    if (!lastData) return;
    const d = lastData, m = d.match;
    if (spoilerHidden(m, getPrefs())) {
      fill(body, h('div', { className: 'spoiler-gate' },
        h('p', {}, t('Scores are hidden (spoiler-free mode).')),
        h('button', { type: 'button', className: 'btn', onclick: () => { reveal(m.id); fill(head, header(m, route.slug)); draw(); } }, t('Show score'))));
      return;
    }
    const preview = route.tab === 'events' && m.phase === 'scheduled' && !d.events.length;
    const facts = [d.referee && t('Referee: {name}', { name: d.referee }), d.attendance && t('Attendance: {n}', { n: d.attendance.toLocaleString(locale()) })].filter(Boolean);
    fill(body, m.sport === 'basketball' ? basketballView(d) : preview ? previewView(d, route.slug) : VIEWS[route.tab](d, route.slug, ui, draw),
      route.tab === 'events' && facts.length > 0 && h('p', { className: 'empty' }, facts.join(' · ')), credit(d.source));
  };
  async function load({ active }) {
    let r;
    try {
      r = await cached('sum:' + route.id, TTL.live, () => fetchSummary(route.slug, route.id));
    } catch (err) {
      if (!active()) return false;
      body.removeAttribute('aria-busy');
      if (lastOk === null) fill(body, failNote(t("Can't load this match right now.")));
      else if (!head.querySelector('.stale')) put(head, staleNote(lastOk)); // keep what's shown, mark it old
      throw err; // poller retries with backoff
    }
    if (!active()) return false; // user left while the summary was loading; don't touch the shell
    const d = r.data, m = d.match;
    lastOk = r.savedAt;
    body.removeAttribute('aria-busy');
    const day = dayKey(new Date(m.date));
    shell.header({ title: t('{home} v {away}', { home: m.home.short || m.home.name, away: m.away.short || m.away.name }), back: fromList ?? href.matches(day && day !== dayKey() ? day : null) });
    const hide = spoilerHidden(m, getPrefs());
    fill(head, header(m, route.slug, hide), ...(r.stale ? [staleNote(r.savedAt)] : []), m.state === 'in' && !r.stale && updatedAt(kickoffTime(new Date(r.savedAt).toISOString())));
    const plain = t('{home} v {away}', { home: m.home.short || m.home.name, away: m.away.short || m.away.name });
    titles = m.state === 'pre' || hide ? null : [plain, scoreLine(m)];
    syncTitle();
    lastData = d;
    draw();
    watch([m], m.id);
    if (!actionsAdded) {
      actionsAdded = true;
      if (!spoilerHidden(m, getPrefs())) shell.action(iconButton('share', t('Share match card'), () => shareCard(lastData.match)));
      if (getPrefs().relay && m.state !== 'post') shell.action(bellButton(m));
      if (m.phase === 'scheduled') shell.action(iconButton('calendar', t('Add to calendar'), () => addToCalendar([{ ...m, comp: m.compName }], `${m.home.short || 'match'}-${m.away.short || ''}.ics`)));
    }
    if (m.state === 'in' && !hide) document.title = liveTitle(m);
    if (m.state === 'in' && !releaseWake) releaseWake = wakeLockButton(shell);
    return keepPolling(m);
  }

  const every = refreshMs(getPrefs());
  const stop = startPoll(every ? load : async ctx => { await load(ctx); return false; }, every || 30_000);
  return () => { stop(); releaseWake?.(); removeEventListener('scroll', syncTitle); };
}
