import { t } from './i18n.js';
import { TTL } from './cache.js';
// Days are local-time "YYYYMMDD" keys, the same format ESPN's ?dates= takes.
// shortcut: ESPN's day bucket is used as-is; a user far from Europe may see a late match under the wrong local day.
// Upgrade by fetching the neighbouring day and filtering on kickoff time if non-European leagues are added.

const pad = n => String(n).padStart(2, '0');
const toDate = key => new Date(+key.slice(0, 4), +key.slice(4, 6) - 1, +key.slice(6, 8));
const utcDay = key => Date.UTC(+key.slice(0, 4), +key.slice(4, 6) - 1, +key.slice(6, 8)) / 86_400_000;

const valid = d => !Number.isNaN(d.getTime());

export const dayKey = (date = new Date()) =>
  valid(date) ? `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` : null;

export function addDays(key, n) {
  const d = toDate(key);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}

let currentLocale = 'en-GB';
let dayFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
export const setLocale = loc => { currentLocale = loc; dayFormat = new Intl.DateTimeFormat(loc, { weekday: 'short', day: 'numeric', month: 'short' }); };

export function dayLabel(key, todayKey) {
  const diff = utcDay(key) - utcDay(todayKey);
  if (diff === 0) return t('Today');
  if (diff === 1) return t('Tomorrow');
  if (diff === -1) return t('Yesterday');
  return dayFormat.format(toDate(key)).replace(',', '');
}

// Fixed formats regardless of browser locale (a locale's "07:45 PM" wrapped in the narrow status column);
// the time zone stays the device's. 12-hour is opt-in from Settings, and the column widens for it.
const FORMATS = {
  24: new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
  12: new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }),
};
let timeFormat = FORMATS[24];
export const setTimeFormat = fmt => { timeFormat = FORMATS[fmt] ?? FORMATS[24]; };
export const kickoffTime = iso => {
  const d = new Date(iso ?? '');
  return valid(d) ? timeFormat.format(d) : '';
};

// Match days around `from` in a sorted or unsorted list of day keys.
export const nextMatchDay = (days, from) => [...days].sort().find(d => d > from) ?? null;
export const prevMatchDay = (days, from) => [...days].sort().reverse().find(d => d < from) ?? null;

// Weeks of a month (Monday first) as day keys, padded with null.
export function monthGrid(yyyymm) {
  const y = +yyyymm.slice(0, 4), m = +yyyymm.slice(4, 6) - 1;
  const first = new Date(y, m, 1), days = new Date(y, m + 1, 0).getDate();
  const cells = [...Array((first.getDay() + 6) % 7).fill(null),
    ...Array.from({ length: days }, (_, i) => dayKey(new Date(y, m, i + 1)))];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

const isLive = m => m.state === 'in';
const byLiveThenTime = (a, b) => isLive(b) - isLive(a) || a.date.localeCompare(b.date);

// Groups arrive in the user's competition order. "My matches" (followed teams) goes first, then followed
// competitions, then groups with a live match; a failed group keeps its place within its class.
export function orderGroups(groups, { teams = [], comps = [] } = {}) {
  const mineIds = new Set(teams);
  const isMine = m => mineIds.has(m.home?.id) || mineIds.has(m.away?.id);
  const mine = groups.flatMap(g => g.matches?.filter(isMine) ?? []);
  // V5: an international break is a day when no top domestic league ("eng.1", "isr.1") plays; internationals lead.
  const breakDay = !groups.some(g => /^[a-z]{3}\.1$/.test(g.comp.slug) && g.matches?.length);
  const rest = groups
    .map(g => (g.error ? g : { ...g, matches: g.matches.filter(m => !isMine(m)).sort(byLiveThenTime) }))
    .filter(g => g.error || g.matches.length)
    .sort((a, b) => comps.includes(b.comp.slug) - comps.includes(a.comp.slug)
      || (breakDay && !!b.comp.intl - !!a.comp.intl)
      || !!b.matches?.some(isLive) - !!a.matches?.some(isLive));
  if (!mine.length) return rest;
  return [{ comp: { slug: '', name: 'My matches' }, mine: true, matches: mine.sort(byLiveThenTime),
    stale: groups.some(g => g.stale && g.matches?.some(isMine)), savedAt: Math.min(...groups.map(g => g.savedAt ?? Infinity)) }, ...rest];
}

// Matches whose kick-off falls on this local day (ESPN's day for US leagues is US time).
export const onLocalDay = (matches, day) => matches.filter(m => dayKey(new Date(m.date)) === day);

// Dates in the current language; an invalid date formats as '' instead of throwing.
export function formatDate(iso, opts) {
  const d = new Date(iso ?? '');
  return Number.isNaN(d.getTime()) ? '' : new Intl.DateTimeFormat(currentLocale, opts).format(d);
}

// Months are "YYYYMM" keys, the other format ESPN's ?dates= takes.
export const addMonths = (yyyymm, n) => {
  const d = new Date(+yyyymm.slice(0, 4), +yyyymm.slice(4, 6) - 1 + n, 1);
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}`;
};
// A past month never changes, the current one changes during matches, a future one only when fixtures move.
export function monthTtl(yyyymm, now = new Date()) {
  const cur = dayKey(now).slice(0, 6);
  return yyyymm < cur ? TTL.day : yyyymm === cur ? TTL.table : TTL.stats;
}
// Matches grouped by local day, in kick-off order.
export function groupByDay(matches) {
  const days = new Map();
  for (const m of [...matches].sort((a, b) => a.date.localeCompare(b.date))) {
    const k = dayKey(new Date(m.date));
    if (k) (days.get(k) ?? days.set(k, []).get(k)).push(m);
  }
  return [...days].map(([day, list]) => ({ day, matches: list }));
}
// The round (UEFA "League Phase", "Rd of 16") a kick-off falls in.
export const roundOf = (iso, rounds) => rounds.find(r => iso >= r.start && iso < r.end)?.label ?? null;

// V5: a day is in a competition's season when it is one of its match days or inside one of its rounds.
export const inSeason = (day, { days = [], rounds = [] } = {}) => days.includes(day)
  || rounds.some(r => day >= dayKey(new Date(r.start)) && day <= dayKey(new Date(r.end)));
// Skipped from today on and inside the current calendar; a past day before the calendar starts is an earlier season.
export const quietDay = (day, season = {}, today = dayKey()) => {
  const first = [...(season.days ?? []), ...(season.rounds ?? []).map(r => dayKey(new Date(r.start)))].sort()[0];
  return !!first && (day >= first || day >= today) && !inSeason(day, season);
};
