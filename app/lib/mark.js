import { contrast } from './colour.js';
// P4: how a team is marked wherever it appears. Followed: bold with a star. My team: that, plus a row tint.
export function markClass(id, p) {
  if (!id || !p.teams.some(x => x.id === id)) return '';
  return p.primary === id ? 'is-followed is-primary' : 'is-followed';
}

// The woven bar for a row involving these teams: the first followed one (my team first) as [colour, second colour],
// [] for the house claret, null when none is followed. A missing second colour is white. A white kit leads with its
// second colour, so the bar never vanishes on a white bar; a team with no colour but white wears the house claret.
const nearWhite = c => contrast(c, '#ffffff') < 1.5;
export function barColours(ids, p) {
  const team = ids.map(id => id && p.teams.find(x => x.id === id)).filter(Boolean).sort((a, b) => (b.id === p.primary) - (a.id === p.primary))[0];
  if (!team) return null;
  const c = [team.color, team.altColor].filter((x, i, all) => x && all.indexOf(x) === i);
  const lead = c.find(x => !nearWhite(x));
  return lead ? [lead, c.find(x => x !== lead) ?? '#ffffff'] : [];
}

// N1: in dark theme, ESPN's dark crest (its address swaps /500/ for /500-dark/); a missing one falls back in crest().
export const crestSrc = ({ logo, logoDark }, dark) => (!logo ? null : !dark ? logo : logoDark ?? (/\/500\//.test(logo) ? logo.replace('/500/', '/500-dark/') : logo));

// N3: which ends of a sideways-scrolling tab row hide more tabs. In right-to-left, scrollLeft runs from 0 to negative.
export function tabFade(scrollLeft, client, scroll, rtl) {
  if (scroll <= client + 1) return { start: false, end: false };
  const pos = rtl ? -scrollLeft : scrollLeft;
  return { start: pos > 1, end: pos + client < scroll - 1 };
}
