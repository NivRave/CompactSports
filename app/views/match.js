import { competitionBySlug } from '../config.js';
import { fetchSummary, fetchStandings } from '../providers/espn.js';
import { cached, TTL } from '../lib/cache.js';
import { startPoll } from '../lib/poll.js';
import { dayKey, kickoffTime } from '../lib/day.js';
import { href, parseRoute } from '../lib/router.js';
import { h, crest, staleNote, emptyNote, tabs, starButton, formChips } from './dom.js';
import { getPrefs, updatePrefs, isFollowed, toggleTeam, refreshMs } from '../lib/prefs.js';
import { statusLines, statusLong } from './matches.js';

const KIND_LABEL = { goal: 'Goal', penalty: 'Penalty goal', 'own-goal': 'Own goal', yellow: 'Yellow card', red: 'Red card', sub: 'Substitution' };

export function ordinal(n) {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  return n + (teen ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
}

function header(m, slug) {
  const score = s => (s.score ?? '');
  const noScore = m.home.score == null && m.away.score == null;
  const centre = m.phase === 'scheduled' ? h('span', { className: 'mh-score mh-time' }, kickoffTime(m.date))
    : noScore ? h('span', { className: 'mh-score mh-time' }, statusLines(m)[0])
      : h('span', { className: 'mh-score' }, `${score(m.home)} – ${score(m.away)}`);
  const date = new Date(m.date).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const follow = side => side.id && starButton(side.name, () => isFollowed(getPrefs(), side.id), () => updatePrefs(p => toggleTeam(p, side)));
  // Competitions outside the configured list (cups, friendlies) show ESPN's name, without a link.
  const known = competitionBySlug(slug);
  const comp = known ? h('a', { className: 'mh-comp', href: href.competition(slug) }, known.name)
    : h('span', { className: 'mh-comp' }, m.compName || '');
  const team = side => h('span', { className: 'mh-team' }, crest(side),
    side.id ? h('a', { href: href.team(slug, side.id) }, side.name) : h('span', {}, side.name), follow(side));
  return h('div', { className: 'match-head' + (m.state === 'in' ? ' is-live' : '') },
    comp,
    h('div', { className: 'mh-row' }, team(m.home), centre, team(m.away)),
    h('p', { className: 'mh-status' }, m.phase === 'scheduled' ? date : `${statusLong(m)} · ${date}`),
    m.ko && h('p', { className: 'mh-ko' }, [m.ko.round, m.ko.leg].filter(Boolean).join(' · '),
      m.ko.aggregate && m.ko.note && h('span', {}, m.ko.note.replace(/^\d\w+ Leg - /, ''))));
}

// Before kickoff the Events tab is a preview: form, table positions, venue.
function previewView({ match: m, form, venue }, slug) {
  const name = id => (id === m.home.id ? m.home.name : id === m.away.id ? m.away.name : '');
  const table = h('div', {});
  const parts = [
    form.length > 0 && h('section', { className: 'preview' },
      h('h2', { className: 'group-title' }, 'Form'),
      h('ul', { className: 'plain-list' }, form.map(f => h('li', { className: 'list-row' },
        h('span', { className: 'grow' }, name(f.teamId)), formChips(f.results))))),
    table,
    venue && h('section', { className: 'preview' },
      h('h2', { className: 'group-title' }, 'Venue'),
      h('p', { className: 'preview-line' }, venue.name, venue.city && h('span', { className: 'muted' }, ` · ${venue.city}`))),
  ].filter(Boolean);
  // Table positions come from the cached standings; leave them out if there is no table.
  cached('tbl:' + slug, TTL.table, () => fetchStandings(slug)).then(r => {
    const rows = [m.home, m.away].map(s => r.data.find(x => x.teamId === s.id)).filter(Boolean);
    if (rows.length && table.isConnected) table.replaceChildren(h('section', { className: 'preview' },
      h('h2', { className: 'group-title' }, 'Table'),
      h('ul', { className: 'plain-list' }, rows.map(x => h('li', { className: 'list-row' },
        h('span', { className: 'grow' }, x.team), h('span', { className: 'muted' }, `${ordinal(x.rank)} · ${x.points} pts`))))));
  }, () => {});
  return parts.length > 1 || form.length || venue ? h('div', {}, parts) : emptyNote('No events yet.');
}

function commentaryView({ commentary }) {
  if (!commentary.length) return emptyNote('Commentary starts at kickoff.');
  return h('ol', { className: 'commentary' }, commentary.map(c => h('li', {},
    h('span', { className: 'cm-min' }, c.minute), h('span', { className: 'cm-text' }, c.text))));
}

function eventsView({ match, events }) {
  if (!events.length) return emptyNote('No events yet.');
  return h('ol', { className: 'events' }, events.map(e => {
    const [first = '', second] = e.players;
    const who = e.kind === 'sub'
      ? [h('span', { className: 'ev-in' }, h('span', { className: 'sr-only' }, 'In: '), first),
         second && h('span', { className: 'ev-out' }, h('span', { className: 'sr-only' }, 'Out: '), second)]
      : [h('span', { className: 'ev-main' }, first),
         second && (e.kind === 'goal' || e.kind === 'penalty') && h('span', { className: 'ev-sub' }, `Assist: ${second}`)];
    const side = e.teamId === match.away.id ? 'away' : 'home';
    const detail = h('span', { className: 'ev-detail' },
      h('span', { className: `ev-marker kind-${e.kind}`, title: KIND_LABEL[e.kind] }, h('span', { className: 'sr-only' }, KIND_LABEL[e.kind] + ': ')),
      h('span', { className: 'ev-who' }, who));
    return h('li', { className: 'event ' + side },
      side === 'home' ? detail : h('span'),
      h('span', { className: 'ev-min' }, e.minute),
      side === 'away' ? detail : h('span'));
  }));
}

function lineupsView({ lineups }, slug) {
  if (!lineups.length) return emptyNote('Lineups not announced yet.');
  const player = p => h('li', { className: 'player' },
    h('span', { className: 'jersey' }, p.jersey),
    h('span', { className: 'pname' }, p.name),
    p.subbedOut && h('span', { className: 'tag' }, 'off'),
    p.subbedIn && h('span', { className: 'tag' }, 'on'),
    h('span', { className: 'pos' }, p.position));
  return h('div', { className: 'lineups' }, lineups.map(l => h('section', { className: 'lineup' },
    h('h2', { className: 'group-title' }, l.teamId ? h('a', { href: href.team(slug, l.teamId) }, l.team) : l.team, l.formation && h('span', { className: 'formation' }, l.formation)),
    h('ul', { className: 'players' }, l.starters.map(player)),
    l.subs.length > 0 && h('h3', { className: 'group-title' }, 'Substitutes'),
    l.subs.length > 0 && h('ul', { className: 'players' }, l.subs.map(player)))));
}

function statsView({ stats }) {
  if (!stats.length) return emptyNote('No stats yet.');
  return h('ul', { className: 'stats' }, stats.map(s => {
    const a = parseFloat(s.home) || 0, b = parseFloat(s.away) || 0;
    const share = a + b > 0 ? (a / (a + b)) * 100 : 50;
    const fmt = v => (s.key === 'possessionPct' && v !== '' ? v + '%' : v);
    const bar = h('span', { className: 'stat-bar', 'aria-hidden': 'true' });
    bar.style.setProperty('--share', share.toFixed(1) + '%'); // CSSOM, allowed under the CSP's style-src 'self'
    return h('li', { className: 'stat' },
      h('span', { className: 'stat-v' }, fmt(s.home)),
      h('span', { className: 'stat-label' }, s.label),
      h('span', { className: 'stat-v' }, fmt(s.away)),
      bar);
  }));
}

const VIEWS = { events: eventsView, lineups: lineupsView, stats: statsView, commentary: commentaryView };

export function render(el, route, shell) {
  const from = shell.from?.();
  const fromList = from && parseRoute(from).name === 'matches' ? from : null; // Back returns to the day list it came from
  shell.header({ title: 'Match', back: fromList ?? '#/' });
  const head = h('div', {});
  const body = h('div', { 'aria-busy': 'true' }, emptyNote('Loading…'));
  el.append(head,
    tabs([['events', 'Events'], ['lineups', 'Lineups'], ['stats', 'Stats'], ['commentary', 'Commentary']]
      .map(([k, label]) => [k, label, href.match(route.slug, route.id, k)]), route.tab),
    body);

  let lastOk = null; // savedAt of the data on screen, if any
  async function load({ active }) {
    let r;
    try {
      r = await cached('sum:' + route.id, TTL.live, () => fetchSummary(route.slug, route.id));
    } catch (err) {
      if (!active()) return false;
      body.removeAttribute('aria-busy');
      if (lastOk === null) body.replaceChildren(emptyNote("Can't load this match right now."));
      else if (!head.querySelector('.stale')) head.append(staleNote(lastOk)); // keep what's shown, mark it old
      throw err; // poller retries with backoff
    }
    if (!active()) return false; // user left while the summary was loading; don't touch the shell
    const d = r.data, m = d.match;
    lastOk = r.savedAt;
    body.removeAttribute('aria-busy');
    const day = dayKey(new Date(m.date));
    shell.header({ title: `${m.home.short || m.home.name} v ${m.away.short || m.away.name}`, back: fromList ?? href.matches(day && day !== dayKey() ? day : null) });
    head.replaceChildren(header(m, route.slug), ...(r.stale ? [staleNote(r.savedAt)] : []));
    const preview = route.tab === 'events' && m.phase === 'scheduled' && !d.events.length;
    body.replaceChildren(preview ? previewView(d, route.slug) : VIEWS[route.tab](d, route.slug));
    return m.state === 'in';
  }

  const every = refreshMs(getPrefs());
  return startPoll(every ? load : async ctx => { await load(ctx); return false; }, every || 30_000);
}
