import { t } from '../lib/i18n.js';
import { buildIcs, cardLines, pipMatches } from '../lib/share.js';
import { getPrefs } from '../lib/prefs.js';
import { spoilerHidden } from '../lib/spoilers.js';
import { markClass } from '../lib/mark.js';
import { href } from '../lib/router.js';
import { h, svg, put, fill } from './dom.js';

const icon = d => svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d }));
const ICONS = {
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  share: 'M12 3v12M7 8l5-5 5 5M5 13v7h14v-7',
  pip: 'M3 5h18v14H3zM12 12h7v5h-7z',
  ticker: 'M4 6h16M4 12h10M4 18h13',
  big: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
};
export const iconButton = (name, label, onclick) =>
  h('button', { type: 'button', className: 'icon-btn', 'aria-label': label, title: label, onclick }, icon(ICONS[name]));

// Files are built on the device and handed to the browser as a download; nothing is uploaded.
export function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: name });
  put(document.body, a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// C4: an .ics for one match or a team's fixtures.
export function addToCalendar(matches, name) {
  download(name, buildIcs(matches), 'text/calendar;charset=utf-8');
}

// C3: a share card drawn on a canvas, sent through the system share sheet or downloaded.
const loadImage = src => new Promise(resolve => {
  if (!src) return resolve(null);
  const img = new Image();
  img.crossOrigin = 'anonymous'; // ESPN's image host allows it, so the canvas stays exportable
  const timer = setTimeout(() => resolve(null), 3000);
  img.onload = () => { clearTimeout(timer); resolve(img); };
  img.onerror = () => { clearTimeout(timer); resolve(null); };
  img.src = src;
});

export async function shareCard(m, recap = null) {
  const W = 1200, H = recap ? 900 : 630, c = h('canvas', { width: W, height: H }), g = c.getContext('2d');
  const css = getComputedStyle(document.documentElement), v = n => css.getPropertyValue(n).trim();
  const font = (size, weight = 400) => `${weight} ${size}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  const card = cardLines(m);
  g.fillStyle = v('--color-surface'); g.fillRect(0, 0, W, H);
  g.fillStyle = v('--color-primary'); g.fillRect(0, 0, W, 10);
  g.textAlign = 'center';
  g.fillStyle = v('--color-text-muted'); g.font = font(34, 600); g.fillText(card.comp.toUpperCase(), W / 2, 90);
  const [homeImg, awayImg] = await Promise.all([loadImage(m.home.logo), loadImage(m.away.logo)]);
  const side = (img, team, x) => {
    if (img) g.drawImage(img, x - 90, 150, 180, 180);
    else { g.fillStyle = v('--color-surface-alt'); g.beginPath(); g.arc(x, 240, 90, 0, Math.PI * 2); g.fill(); g.fillStyle = v('--color-text-muted'); g.font = font(56, 700); g.fillText(team.short || '', x, 260); }
    g.fillStyle = v('--color-text'); g.font = font(42, 600);
    const name = team.name.length > 22 ? team.name.slice(0, 21) + '…' : team.name;
    g.fillText(name, x, 390);
  };
  side(homeImg, m.home, 260);
  side(awayImg, m.away, W - 260);
  g.fillStyle = v('--color-text'); g.font = font(120, 800); g.fillText(card.score, W / 2, 285);
  g.fillStyle = m.phase === 'live' ? v('--color-live') : v('--color-text-muted'); g.font = font(36, 600); g.fillText(card.status, W / 2, 470);
  if (recap) {
    // Scorers under each team, then the key stats, centre-aligned.
    g.font = font(28); g.fillStyle = v('--color-text');
    recap.home.slice(0, 5).forEach((s, i) => g.fillText(s, 260, 540 + i * 38));
    recap.away.slice(0, 5).forEach((s, i) => g.fillText(s, W - 260, 540 + i * 38));
    g.fillStyle = v('--color-text-muted');
    recap.stats.forEach(([label, a, b], i) => g.fillText(`${a}   ${t(label)}   ${b}`, W / 2, 740 + i * 36));
  }
  g.fillStyle = v('--color-text-muted'); g.font = font(28); g.fillText('CompactSports · ad-free football scores', W / 2, H - 50);
  const blob = await new Promise(r => c.toBlob(r, 'image/png'));
  if (!blob) return;
  const file = new File([blob], `${m.home.short || 'home'}-${m.away.short || 'away'}.png`, { type: 'image/png' });
  const text = `${card.home} ${card.score} ${card.away} · ${card.status}`;
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: `${card.home} – ${card.away}`, text }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: file.name });
  put(document.body, a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// C2: a small always-on-top window with live matches (Document Picture-in-Picture, desktop Chrome/Edge/Firefox).
let pip = null;
export const pipSupported = () => 'documentPictureInPicture' in window;
export const pipOpen = () => !!pip && !pip.closed;

function drawPip(matches) {
  if (!pip || pip.closed) return;
  const doc = pip.document;
  const picked = pipMatches(matches, getPrefs().teams.map(x => x.id));
  doc.documentElement.dataset.theme = document.documentElement.dataset.theme ?? '';
  doc.documentElement.lang = document.documentElement.lang;
  doc.documentElement.dir = document.documentElement.dir;
  doc.title = 'CompactSports live';
  const body = doc.createElement('div');
  body.className = 'pip';
  put(body, ...(picked.length ? picked.map(m => {
    const row = doc.createElement('a');
    row.className = 'pip-row';
    row.href = new URL(href.match(m.slug, m.id), location.href).href;
    row.target = '_blank';
    const p = getPrefs();
    for (const [cls, text] of [['pip-clock', m.clock || t('Live')], ['pip-team ' + markClass(m.home.id, p), m.home.short || m.home.name], ['pip-score', spoilerHidden(m, getPrefs()) ? '• – •' : `${m.home.score ?? 0} – ${m.away.score ?? 0}`], ['pip-team ' + markClass(m.away.id, p), m.away.short || m.away.name]]) {
      const s = doc.createElement('span'); s.className = cls; s.textContent = text; put(row, s);
    }
    return row;
  }) : [Object.assign(doc.createElement('p'), { className: 'pip-empty', textContent: t('No live matches right now.') })]));
  const updated = doc.createElement('p');
  updated.className = 'pip-empty';
  updated.textContent = new Date().toLocaleTimeString(document.documentElement.lang || undefined, { hour: '2-digit', minute: '2-digit' });
  put(body, updated); // when it was last refreshed
  fill(doc.body, body);
}

export async function openPip(matches) {
  if (pip && !pip.closed) { pip.focus?.(); return; }
  pip = await documentPictureInPicture.requestWindow({ width: 300, height: 220 });
  for (const link of document.querySelectorAll('link[rel="stylesheet"]')) {
    const l = pip.document.createElement('link');
    l.rel = 'stylesheet'; l.href = link.href;
    put(pip.document.head, l);
  }
  drawPip(matches);
}

// Called on every Matches refresh so the floating window stays current.
export const updatePip = matches => drawPip(matches);
