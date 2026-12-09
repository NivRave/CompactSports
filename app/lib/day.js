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

const dayFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

export function dayLabel(key, todayKey) {
  const diff = utcDay(key) - utcDay(todayKey);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return dayFormat.format(toDate(key)).replace(',', '');
}

// Fixed 24-hour HH:mm (a locale's "07:45 PM" wraps in the narrow status column); time zone stays the device's.
const timeFormat = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const kickoffTime = iso => {
  const d = new Date(iso ?? '');
  return valid(d) ? timeFormat.format(d) : '';
};

const isLive = m => m.state === 'in';

// Groups arrive in config order. Groups with a live match go first; a failed group keeps its place.
export function orderGroups(groups) {
  return groups
    .filter(g => g.error || g.matches?.length)
    .map(g => (g.error ? g : {
      ...g,
      matches: [...g.matches].sort((a, b) => isLive(b) - isLive(a) || a.date.localeCompare(b.date)),
    }))
    .sort((a, b) => !!b.matches?.some(isLive) - !!a.matches?.some(isLive));
}
