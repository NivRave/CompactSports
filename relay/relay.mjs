#!/usr/bin/env node
// CompactSports push relay: run it on a machine you own (see relay/README.md).
// It polls ESPN the same way the app does, spots goals and other events with the app's own code,
// and sends Web Push to the subscribers who asked for them.
import http from 'node:http';
import { readFileSync, writeFileSync, existsSync, renameSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { detectChanges } from '../app/lib/alerts.js';
import { shouldNotify, pushPayload, liveFollowed, PUSH_EVENTS, preMatchChanges, digestFor, hidesScore } from '../app/lib/push.js';
import { dayKey } from '../app/lib/day.js';
import { fetchScoreboard as espnScoreboard, fetchSummary as espnSummary } from '../app/providers/espn.js';
import { sendPush } from './webpush.mjs';

const LIVE_MS = 30_000, IDLE_MS = 300_000, SOON_MS = 15 * 60_000;
const strings = v => (Array.isArray(v) ? v.filter(s => typeof s === 'string' && s.length < 80).slice(0, 200) : []);
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

// Keep only what the relay understands, whatever a client sends.
function cleanFilter(f = {}) {
  return {
    teams: strings(f.teams), players: strings(f.players).slice(0, 50), matches: strings(f.matches), comps: strings(f.comps).filter(s => SLUG.test(s)).slice(0, 40), muted: strings(f.muted),
    events: Object.fromEntries(PUSH_EVENTS.map(k => [k, f.events?.[k] === true])),
    spoilers: ['off', 'followed', 'all'].includes(f.spoilers) ? f.spoilers : 'off',
    quiet: HHMM.test(f.quiet?.from) && HHMM.test(f.quiet?.to) ? { from: f.quiet.from, to: f.quiet.to } : null,
    tz: typeof f.tz === 'string' && f.tz.length < 64 ? f.tz : 'UTC',
  };
}

// Only real browser push services: a subscriber can't make the relay call hosts on the owner's network.
const PUSH_HOSTS = ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'push.services.mozilla.com', 'notify.windows.com', 'push.apple.com'];
const secureEndpoint = u => {
  try {
    const url = new URL(u);
    return url.protocol === 'https:' && PUSH_HOSTS.some(h => url.hostname === h || url.hostname.endsWith('.' + h));
  } catch { return false; }
};
const SLUG = /^[a-z0-9_.]+$/;

export function createRelay({ store, vapid, subject, origin, fetchScoreboard = espnScoreboard, fetchSummary = espnSummary,
  send = (sub, payload) => sendPush(sub, payload, { vapid, subject }), now = () => new Date(),
  maxSubscribers = 1000, maxCompetitions = 60, sendTimeoutMs = 10_000, maxNewPerIpPerDay = 10 }) {
  let seen = new Map(), last = [], dates = {};
  const newByIp = new Map(); // IP address -> { since, n }: new subscriptions in the last day, in memory only
  const hourSent = new Set(), lineupsSent = new Set(), digestSent = new Map();

  const reply = (res, status, body, headers = {}) => {
    res.writeHead(status, { 'Content-Type': 'application/json', ...headers });
    res.end(JSON.stringify(body));
  };
  // Browsers may only call from the app's origin; requests without an Origin (curl, health checks) are fine.
  const corsFor = req => {
    const o = req.headers.origin;
    if (!o) return {};
    if (o !== origin) return null;
    return { 'Access-Control-Allow-Origin': o, Vary: 'Origin', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
  };
  async function readJson(req) {
    let s = '';
    for await (const chunk of req) { s += chunk; if (s.length > 20_000) throw new Error('too large'); }
    return JSON.parse(s || '{}');
  }

  async function handle(req, res) {
    const cors = corsFor(req);
    if (!cors) return reply(res, 403, { error: 'origin not allowed' });
    if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
    const path = new URL(req.url, 'http://relay').pathname;
    try {
      if (req.method === 'GET' && path === '/vapid-public-key') return reply(res, 200, { key: vapid.publicKey }, cors);
      if (req.method === 'GET' && path === '/health') return reply(res, 200, { ok: true, subscribers: store.subs.length }, cors);
      if (req.method === 'POST' && path === '/subscribe') {
        const { subscription: s, filter } = await readJson(req);
        if (!s || !secureEndpoint(s.endpoint) || typeof s.keys?.p256dh !== 'string' || typeof s.keys?.auth !== 'string') {
          return reply(res, 400, { error: 'bad subscription' }, cors);
        }
        const known = store.subs.some(x => x.subscription.endpoint === s.endpoint);
        // Limit new subscriptions per address, so one caller can't fill the relay with fake ones. Filter updates don't count.
        // shortcut: trusts CF-Connecting-IP (set by the Cloudflare Tunnel); if the relay is ever exposed without Cloudflare, use only the socket address.
        const ip = req.headers['cf-connecting-ip'] || req.socket.remoteAddress, t = now().getTime();
        for (const [k, v] of newByIp) if (t - v.since >= 86_400_000) newByIp.delete(k);
        const used = newByIp.get(ip) ?? { since: t, n: 0 };
        if (!known && used.n >= maxNewPerIpPerDay) return reply(res, 429, { error: 'too many new subscriptions' }, cors);
        if (!known && store.subs.length >= maxSubscribers) return reply(res, 503, { error: 'relay is full' }, cors);
        store.subs = store.subs.filter(x => x.subscription.endpoint !== s.endpoint);
        store.subs.push({ subscription: { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } }, filter: cleanFilter(filter) });
        store.save();
        if (!known) newByIp.set(ip, { ...used, n: used.n + 1 });
        return reply(res, 201, { ok: true }, cors);
      }
      if (req.method === 'POST' && path === '/unsubscribe') {
        const { endpoint } = await readJson(req);
        store.subs = store.subs.filter(x => x.subscription.endpoint !== endpoint);
        store.save();
        return reply(res, 200, { ok: true }, cors);
      }
      return reply(res, 404, { error: 'not found' }, cors);
    } catch {
      return reply(res, 400, { error: 'bad request' }, cors);
    }
  }

  // One polling round: today's scoreboards for every watched competition, then pushes for what changed.
  async function tick() {
    // Polite and bounded: at most maxCompetitions distinct competitions, however many subscribers ask.
    const comps = [...new Set(store.subs.flatMap(s => s.filter.comps))].slice(0, maxCompetitions);
    if (!comps.length) { last = []; return; }
    const today = dayKey(now()), yesterday = dayKey(new Date(now().getTime() - 86_400_000));
    // Basketball's ESPN day is US time, so last night's games can still be live: check both days.
    const jobs = comps.flatMap(slug => (slug === 'nba' ? [[slug, yesterday], [slug, today]] : [[slug, today]]));
    const results = await Promise.allSettled(jobs.map(([slug, day]) => fetchScoreboard(slug, day)));
    const byId = new Map(results.flatMap(r => (r.status === 'fulfilled' ? r.value : [])).map(m => [m.id, m]));
    const matches = [...byId.values()];
    last = matches;
    const { changes, next } = detectChanges(seen, matches);
    seen = new Map([...next].filter(([id]) => byId.has(id))); // only today's matches are remembered
    // T14: one hour to go, kick-off moved, and lineups for followed teams' matches starting within 75 minutes.
    const pre = preMatchChanges(dates, matches, now(), hourSent);
    dates = pre.dates;
    changes.push(...pre.changes);
    const followed = new Set(store.subs.filter(s => s.filter.events.lineups).flatMap(s => s.filter.teams));
    const soon = matches.filter(m => m.state === 'pre' && !lineupsSent.has(m.id) && (followed.has(m.home.id) || followed.has(m.away.id))
      && Date.parse(m.date) - now().getTime() < 75 * 60_000).slice(0, 10);
    for (const m of soon) {
      const d = await fetchSummary(m.slug, m.id).catch(() => null);
      if (d?.lineups?.length === 2 && d.lineups.every(l => l.starters.length)) { lineupsSent.add(m.id); changes.push({ kind: 'lineups', side: null, match: m }); }
    }
    const gone = new Set();
    // Each push has a time limit and they run in parallel, so one slow push service can't delay the others.
    const withTimeout = p => Promise.race([p, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), sendTimeoutMs))]);
    for (const change of changes) {
      const targets = store.subs.filter(s => !gone.has(s.subscription.endpoint) && shouldNotify(change, s.filter, now()));
      const results = await Promise.allSettled(targets.map(s => withTimeout(send(s.subscription, pushPayload(change, liveFollowed(matches, s.filter.teams), s.filter.tz, hidesScore(s.filter, change.match))))));
      results.forEach((r, i) => {
        const endpoint = targets[i].subscription.endpoint;
        if (r.status === 'fulfilled' && (r.value === 404 || r.value === 410)) gone.add(endpoint);
        else if (r.status === 'rejected' || r.value >= 400) console.warn(`push to ${new URL(endpoint).hostname} failed: ${r.status === 'rejected' ? r.reason.message : 'HTTP ' + r.value}`);
      });
    }
    // G11: each subscriber's morning digest, once a day.
    const digests = store.subs.filter(s => !gone.has(s.subscription.endpoint))
      .map(s => [s, digestFor(s.subscription.endpoint, s.filter, matches, now(), digestSent)]).filter(([, p]) => p);
    (await Promise.allSettled(digests.map(([s, p]) => withTimeout(send(s.subscription, p))))).forEach((r, i) => {
      if (r.status === 'fulfilled' && (r.value === 404 || r.value === 410)) gone.add(digests[i][0].subscription.endpoint);
      else if (r.status === 'rejected') console.warn(`digest push failed: ${r.reason.message}`);
    });
    // Remember only what still matters: today's matches and current subscribers.
    for (const set of [hourSent, lineupsSent]) for (const id of set) if (!byId.has(id)) set.delete(id);
    for (const k of digestSent.keys()) if (!store.subs.some(s => s.subscription.endpoint === k)) digestSent.delete(k);
    if (gone.size) { store.subs = store.subs.filter(s => !gone.has(s.subscription.endpoint)); store.save(); }
  }

  // Poll often only while it matters: a watched match is live or kicks off soon.
  function nextDelay() {
    if (!store.subs.length) return IDLE_MS;
    const t = now().getTime();
    const busy = last.some(m => m.state === 'in' || (m.state === 'pre' && Date.parse(m.date) - t < SOON_MS && Date.parse(m.date) - t > -SOON_MS));
    return busy ? LIVE_MS : IDLE_MS;
  }

  return { handle, tick, nextDelay };
}

// --- command line ---
function loadEnv(file) {
  if (!existsSync(file)) return {};
  return Object.fromEntries(readFileSync(file, 'utf8').split(/\r?\n/).filter(l => /^\w+=/.test(l)).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]));
}

async function main() {
  const dir = new URL('./', import.meta.url);
  const env = { ...loadEnv(new URL('.env', dir)), ...process.env };
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) {
    console.error('No VAPID keys. Run: node relay/keys.mjs');
    process.exit(1);
  }
  const dataFile = new URL(env.DATA_FILE || 'subscriptions.json', dir);
  const store = {
    subs: existsSync(dataFile) ? JSON.parse(readFileSync(dataFile, 'utf8')) : [],
    save() { writeFileSync(new URL(dataFile.href + '.tmp'), JSON.stringify(this.subs)); renameSync(new URL(dataFile.href + '.tmp'), dataFile); },
  };
  const relay = createRelay({
    store, vapid: { publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY },
    subject: env.VAPID_SUBJECT || 'mailto:relay@example.invalid', origin: env.APP_ORIGIN || 'https://compactsports.pages.dev',
  });
  const port = Number(env.PORT || 8787);
  http.createServer(relay.handle).listen(port, env.HOST || '127.0.0.1', () => console.log(`Relay on ${env.HOST || '127.0.0.1'}:${port}, ${store.subs.length} subscriber(s).`));
  const loop = async () => {
    try { await relay.tick(); } catch (e) { console.error('poll failed:', e.message); }
    setTimeout(loop, relay.nextDelay() + Math.random() * 5000); // jitter: never exactly on the minute
  };
  loop();
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
