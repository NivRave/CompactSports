import { t } from '../lib/i18n.js';
import { buildFilter, liveFollowed, sameKey } from '../lib/push.js';
import { getPrefs, allCompetitions } from '../lib/prefs.js';

// Push alerts need the owner's relay (relay/README.md), a service worker and, on iPhone, the installed app.
export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const fromB64url = s => {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4));
  return Uint8Array.from(b, c => c.charCodeAt(0));
};
const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const relayUrl = path => getPrefs().relay.replace(/\/$/, '') + path;

async function post(path, body) {
  const res = await fetch(relayUrl(path), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(t('The relay answered {status}.', { status: res.status }));
}

export async function currentSubscription() {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return reg ? reg.pushManager.getSubscription() : null;
}

const filterNow = () => buildFilter(getPrefs(), allCompetitions(getPrefs()), tz());

// Ask permission, subscribe with the relay's key, and send the filter. Throws a readable message on failure.
export async function enablePush() {
  if (!pushSupported()) throw new Error(t('This browser does not support push. On iPhone, install the app to the Home Screen first.'));
  if (!getPrefs().relay) throw new Error(t('Enter your relay address first.'));
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error(t('Notifications are blocked for CompactSports in this browser.'));
  let key;
  try {
    ({ key } = await (await fetch(relayUrl('/vapid-public-key'))).json());
  } catch {
    throw new Error(t("Can't reach the relay. Check the address, that the relay is running, and that it is listed in app/_headers (relay/README.md)."));
  }
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (sub && !sameKey(sub.options?.applicationServerKey, key)) { await sub.unsubscribe(); sub = null; } // made for another relay
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromB64url(key) });
  await post('/subscribe', { subscription: sub.toJSON(), filter: filterNow() });
}

export async function disablePush() {
  const sub = await currentSubscription();
  if (!sub) return;
  try { await post('/unsubscribe', { endpoint: sub.endpoint }); } catch { /* relay gone: unsubscribe locally anyway */ }
  await sub.unsubscribe();
}

// Settings changed: send the new filter, so the relay always matches what the device shows.
let timer = null;
export function syncFilter() {
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const sub = await currentSubscription().catch(() => null);
    if (sub && getPrefs().relay) post('/subscribe', { subscription: sub.toJSON(), filter: filterNow() }).catch(() => {});
  }, 800);
}

// D2: icon badge with the number of live matches of followed teams.
export function updateBadge(matches) {
  if (!('setAppBadge' in navigator)) return;
  const n = liveFollowed(matches, getPrefs().teams.map(x => x.id));
  (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
}
