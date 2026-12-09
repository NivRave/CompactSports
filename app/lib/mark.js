// P4: how a team is marked wherever it appears. Followed: bold with a star. My team: that, plus a row tint.
export function markClass(id, p) {
  if (!id || !p.teams.some(x => x.id === id)) return '';
  return p.primary === id ? 'is-followed is-primary' : 'is-followed';
}
