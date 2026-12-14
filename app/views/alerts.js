import { t } from '../lib/i18n.js';
import { detectChanges, installHint, scorer, liveFollowed } from '../lib/alerts.js';
import { getPrefs, updatePrefs, isFollowed } from '../lib/prefs.js';
import { href } from '../lib/router.js';
import { h, put, svg } from './dom.js';
import { spoilerHidden } from '../lib/spoilers.js';

let seen = new Map(); // shared by every screen, so moving between screens never re-announces anything
export const LABEL = { goal: 'Goal', red: 'Red card', kickoff: 'Kick-off', 'half-time': 'Half time', 'full-time': 'Full time' };
const toasts = () => document.getElementById('toasts');

// Feed every refresh's matches in. `own` is the id of the match whose page is open: it always alerts.
export function watch(matches, own = null) {
  const r = detectChanges(seen, matches);
  seen = r.next;
  const p = getPrefs();
  for (const c of r.changes) {
    const m = c.match;
    const followed = isFollowed(p, m.home.id) || isFollowed(p, m.away.id);
    const player = c.kind === 'goal' && p.players.some(x => x.name === scorer(m, c.side));
    const wanted = m.id === own || (p.alerts === 'all' && (c.kind === 'goal' || c.kind === 'red')) || (p.alerts !== 'off' && (followed || player));
    if (wanted && !spoilerHidden(m, p)) announce(c, p);
  }
}

function announce({ kind, side, match: m }, p) {
  const scorer = kind === 'goal' && [...(m.events ?? [])].reverse().find(e => ['goal', 'penalty'].includes(e.kind) && e.teamId === m[side].id)?.players?.[0];
  const text = [t(LABEL[kind]) + (scorer ? ` · ${scorer}` : ''),
    `${m.home.short || m.home.name} ${m.home.score ?? 0}–${m.away.score ?? 0} ${m.away.short || m.away.name}`,
    (kind === 'goal' || kind === 'red') && m.clock].filter(Boolean).join(' · ');
  const el = h('a', { className: 'toast toast-' + kind, href: href.match(m.slug, m.id), onclick: () => el.remove() }, text);
  const box = toasts();
  if (!box) return;
  while (box.children.length >= 3) box.firstChild.remove();
  put(box, el);
  setTimeout(() => el.remove(), 8000);
  // Browsers refuse (and log an error) before the user has interacted with the page.
  if (p.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate?.(kind === 'goal' ? [120, 60, 120] : 120);
  if (p.sound) tone(kind === 'goal' ? 2 : 1);
}

// A notice that isn't a match event (T14 kick-off moved), shown like an alert.
export function notice(text, link) {
  const box = toasts();
  if (!box) return;
  const el = h('a', { className: 'toast', href: link, onclick: () => el.remove() }, text);
  put(box, el);
  setTimeout(() => el.remove(), 12000);
}

// A short tone made in the browser: no sound files, nothing downloaded.
let audio = null;
function tone(beeps) {
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
    for (let i = 0; i < beeps; i++) {
      const at = audio.currentTime + i * 0.22, osc = audio.createOscillator(), gain = audio.createGain();
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.25, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.18);
      osc.connect(gain).connect(audio.destination);
      osc.start(at); osc.stop(at + 0.2);
    }
  } catch { /* audio unavailable: the toast is enough */ }
}

const score = m => `${m.home.short || m.home.name} ${m.home.score ?? 0}–${m.away.score ?? 0} ${m.away.short || m.away.name}`;
export const liveTitle = m => `${score(m)}${m.clock ? ' ' + m.clock : ''} · CompactSports`;
// S3: the match page's title bar once its score header has scrolled away: "ARS 2–4 RMA · 67'" while live.
// Isolated left to right (U+2066…U+2069), so in Hebrew the minute's apostrophe stays after the minute.
export const scoreLine = m => `\u2066${score(m)}${m.state === 'in' && m.clock ? ' · ' + m.clock : ''}\u2069`;

// Match mode: keep the screen awake while a live match page is open. Returns a cleanup function.
export function wakeLockButton(shell) {
  if (!('wakeLock' in navigator)) return () => {};
  let lock = null, wanted = false;
  const btn = h('button', { type: 'button', className: 'icon-btn wake-btn', 'aria-pressed': 'false', 'aria-label': t('Keep screen on'), title: t('Keep screen on') },
    svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('circle', { cx: 12, cy: 12, r: 4 }),
      svg('path', { d: 'M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4' })));
  if (!getPrefs().wakeHintSeen) {
    notice(t('The sun button keeps the screen on during the match.'), location.hash);
    updatePrefs(p => ({ ...p, wakeHintSeen: true }));
  }
  const acquire = async () => { try { lock = await navigator.wakeLock.request('screen'); } catch { wanted = false; sync(); } };
  const sync = () => btn.setAttribute('aria-pressed', String(wanted));
  btn.addEventListener('click', async () => {
    wanted = !wanted; sync();
    if (wanted) await acquire(); else { await lock?.release(); lock = null; }
  });
  // The browser drops the lock when the page is hidden; take it back on return.
  const onVisible = () => { if (wanted && !document.hidden) acquire(); };
  document.addEventListener('visibilitychange', onVisible);
  shell.action(btn);
  return () => { document.removeEventListener('visibilitychange', onVisible); lock?.release(); };
}

// Installation: the browser's own prompt where offered, otherwise instructions.
let deferred = null;
globalThis.addEventListener?.('beforeinstallprompt', e => { e.preventDefault(); deferred = e; });
export const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const canPrompt = () => !!deferred;
export async function promptInstall() {
  if (!deferred) return false;
  deferred.prompt();
  const { outcome } = await deferred.userChoice;
  deferred = null;
  return outcome === 'accepted';
}
export const iosHint = () => installHint(navigator.userAgent, standalone(), navigator.maxTouchPoints ?? 0);

// One-time hint on iPhone/iPad Safari. It floats over the page, so the Matches list never grows.
export function showInstallHint() {
  if (getPrefs().hintSeen || !iosHint()) return;
  const done = () => { updatePrefs(p => ({ ...p, hintSeen: true })); el.remove(); };
  const el = h('div', { className: 'install-hint', role: 'note' },
    h('p', {}, h('strong', {}, t('Install CompactSports. ')), t('Tap Share, then "Add to Home Screen". It opens full screen and is needed for alerts on iPhone.')),
    h('button', { type: 'button', className: 'btn', onclick: done }, t('Got it')));
  put(document.body, el);
}

// D2: icon badge with the number of live matches of followed teams.
export function updateBadge(matches) {
  if (!('setAppBadge' in navigator)) return;
  const n = liveFollowed(matches, getPrefs().teams.map(x => x.id));
  (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
}
