import { t } from '../lib/i18n.js';
import { pitchRows } from '../lib/pitch.js';
import { h, svg, put } from './dom.js';
import { getPrefs, isFollowedPlayer } from '../lib/prefs.js';

// Pitch markings in metres (105 x 68), horizontal: home attacks right.
function markings(vertical) {
  const L = 105, W = 68;
  const p = (x, y) => (vertical ? [y, L - x] : [x, y]); // vertical: home goal at the bottom
  const rect = (x, y, w, hgt) => { const [a, b] = p(x, y), [c, d] = p(x + w, y + hgt); return svg('rect', { x: Math.min(a, c), y: Math.min(b, d), width: Math.abs(c - a), height: Math.abs(d - b) }); };
  const line = (x1, y1, x2, y2) => { const [a, b] = p(x1, y1), [c, d] = p(x2, y2); return svg('line', { x1: a, y1: b, x2: c, y2: d }); };
  const [cx, cy] = p(L / 2, W / 2);
  return svg('g', { class: 'pitch-lines' },
    rect(0, 0, L, W), line(L / 2, 0, L / 2, W), svg('circle', { cx, cy, r: 9.15 }),
    rect(0, (W - 40.3) / 2, 16.5, 40.3), rect(L - 16.5, (W - 40.3) / 2, 16.5, 40.3),
    rect(0, (W - 18.3) / 2, 5.5, 18.3), rect(L - 5.5, (W - 18.3) / 2, 5.5, 18.3));
}

const OUTCOME = { goal: 'Goal', on: 'On target', off: 'Off target', blocked: 'Blocked' };

function marker(s, x, y) {
  const label = `${s.minute} ${s.player} · ${t(OUTCOME[s.outcome])}`;
  const shape = s.outcome === 'blocked'
    ? svg('path', { d: `M${x - 1.1} ${y - 1.1}L${x + 1.1} ${y + 1.1}M${x - 1.1} ${y + 1.1}L${x + 1.1} ${y - 1.1}` })
    : svg('circle', { cx: x, cy: y, r: s.outcome === 'goal' ? 1.8 : 1.2 });
  return svg('g', { class: `shot ${s.team} o-${s.outcome}` }, svg('title', {}, label), shape);
}

// Every shot on one pitch: home attacking right, away attacking left. Filter: 'all' | 'home' | 'away'.
export function shotMap(match, shots, filter = 'all') {
  const shown = shots.filter(s => filter === 'all' || s.team === filter);
  const map = svg('svg', { viewBox: '-2 -2 109 72', class: 'pitch shotmap', role: 'img',
    'aria-label': t('Shot map: {n} shots. Counts are in the table below.', { n: shown.length }) },
  markings(false),
  shown.map(s => (s.team === 'home' ? marker(s, s.x * 1.05, s.y * 0.68) : marker(s, (100 - s.x) * 1.05, (100 - s.y) * 0.68))));
  const count = (team, o) => shots.filter(s => s.team === team && (!o || s.outcome === o)).length;
  const table = h('table', { className: 'standings shot-table' },
    h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, t('Shots')), h('th', { scope: 'col', className: 'num' }, match.home.short || t('Home')), h('th', { scope: 'col', className: 'num' }, match.away.short || t('Away')))),
    h('tbody', {}, [['Total', null], ['Goals', 'goal'], ['On target', 'on'], ['Off target', 'off'], ['Blocked', 'blocked']].map(([label, o]) => h('tr', {},
      h('th', { scope: 'row' }, h('span', { className: 'legend-mark o-' + (o ?? 'total'), 'aria-hidden': 'true' }), t(label)),
      h('td', { className: 'num' }, count('home', o)), h('td', { className: 'num' }, count('away', o))))));
  return [map, table];
}

// Both lineups on one vertical pitch: home in the bottom half, away in the top half.
// onPick(player, lineup) opens the player sheet. Returns null if either formation can't be drawn.
export function lineupPitch(lineups, onPick) {
  const rows = lineups.map(pitchRows);
  if (rows.length !== 2 || rows.some(r => !r)) return null;
  const nodes = [];
  rows.forEach((lines, side) => {
    const n = lines.length;
    lines.forEach((line, i) => {
      // Goalkeeper near the goal line, last line well short of halfway, so the two teams never overlap.
      const along = 4 + i * (43 / (n - 1));
      const y = side === 0 ? 105 - along : along;
      line.forEach((p, j) => {
        const x = (68 / (line.length + 1)) * (j + 1);
        const xx = side === 0 ? x : 68 - x; // away team faces the other way
        const short = p.name.split(' ').slice(-1)[0];
        const btn = svg('g', { class: `pl ${side ? 'away' : 'home'}${p.id && isFollowedPlayer(getPrefs(), p.id) ? ' is-followed' : ''}`, tabindex: '0', role: 'button', 'aria-label': t('{player}. Show match stats', { player: `${p.jersey} ${p.name}, ${p.position}` }) },
          svg('rect', { x: xx - 4.5, y: y - 3.5, width: 9, height: 10.5, class: 'pl-hit' }), // L1: a tap area of at least 40 × 40 px
          svg('circle', { cx: xx, cy: y, r: 3 }),
          // Sizes are pitch units: at phone width one unit is about 4.76 px, so 2.55 renders at about 12.1 px.
          svg('text', { x: xx, y: y + 1, class: 'pl-num', 'font-size': 2.8 }, p.jersey),
          svg('text', { x: xx, y: y + 6, class: 'pl-name', 'font-size': 2.55 }, short.length > 11 ? short.slice(0, 10) + '…' : short));
        const open = () => onPick(p, lineups[side]);
        btn.addEventListener('click', open);
        btn.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
        nodes.push(btn);
      });
    });
  });
  return svg('svg', { viewBox: '-2 -2 72 109', class: 'pitch lineup-pitch', role: 'group', 'aria-label': t('Lineups on the pitch') }, markings(true), nodes);
}

const STAT_LABELS = [['totalGoals', 'Goals'], ['goalAssists', 'Assists'], ['totalShots', 'Shots'], ['shotsOnTarget', 'On target'],
  ['saves', 'Saves'], ['goalsConceded', 'Goals conceded'], ['foulsCommitted', 'Fouls committed'], ['foulsSuffered', 'Fouls won'],
  ['yellowCards', 'Yellow cards'], ['redCards', 'Red cards'], ['ownGoals', 'Own goals']];

// A sheet with one player's match stats.
export function openPlayerSheet(p, lineup, playerHref) {
  const keeper = p.position === 'G';
  const rows = STAT_LABELS.filter(([k]) => p.stats?.[k] != null && p.stats[k] !== '' && (keeper || !['saves', 'goalsConceded'].includes(k)));
  const dialog = h('dialog', { className: 'picker sheet', 'aria-label': t('{name} match stats', { name: p.name }) },
    h('div', { className: 'sheet-head' },
      h('span', { className: 'jersey big' }, p.jersey),
      h('span', {}, h('strong', {}, p.name), h('small', { className: 'muted' }, `${lineup.team} · ${p.position}`))),
    rows.length
      ? h('ul', { className: 'plain-list sheet-stats' }, rows.map(([k, label]) => h('li', { className: 'list-row' }, h('span', { className: 'grow' }, t(label)), h('strong', {}, p.stats[k]))))
      : h('p', { className: 'empty' }, t('No match stats for this player.')),
    h('div', { className: 'cal-foot' },
      playerHref ? h('a', { className: 'btn', href: playerHref, onclick: () => dialog.close() }, t('Player page')) : h('span'),
      h('button', { type: 'button', className: 'btn', onclick: () => dialog.close() }, t('Close'))));
  dialog.addEventListener('close', () => dialog.remove());
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  put(document.body, dialog);
  dialog.showModal();
}
