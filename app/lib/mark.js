// P4: how a team is marked wherever it appears. Followed: bold with a star. My team: that, plus a row tint.
export function markClass(id, p) {
  if (!id || !p.teams.some(x => x.id === id)) return '';
  return p.primary === id ? 'is-followed is-primary' : 'is-followed';
}

// N1: in dark theme, ESPN's dark crest (its address swaps /500/ for /500-dark/); a missing one falls back in crest().
export const crestSrc = ({ logo, logoDark }, dark) => (!logo ? null : !dark ? logo : logoDark ?? (/\/500\//.test(logo) ? logo.replace('/500/', '/500-dark/') : logo));

// N3: which ends of a sideways-scrolling tab row hide more tabs. In right-to-left, scrollLeft runs from 0 to negative.
export function tabFade(scrollLeft, client, scroll, rtl) {
  if (scroll <= client + 1) return { start: false, end: false };
  const pos = rtl ? -scrollLeft : scrollLeft;
  return { start: pos > 1, end: pos + client < scroll - 1 };
}
