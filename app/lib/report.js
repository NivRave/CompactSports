// B2 to B5: a problem report, put together on the device. The app sends nothing: it builds a draft the
// reporter sees in full and sends from their own mail app or GitHub account. Pure functions, tested in Node.

// B6: the last screen that crashed, in memory only; its report carries the error, a report from elsewhere doesn't.
let crash = null;
export const noteCrash = (page, error) => { crash = { page, error }; };
export const crashFor = page => (crash?.page === page ? crash.error : null);

export const contactEmail = c => (c.email?.length === 2 ? c.email.join('@') : null);

// Mail apps and GitHub refuse very long links. Hebrew costs six characters a letter once encoded.
export const MAX_LINK = 1900;
const subject = (page, idea) => (idea ? 'CompactSports: an idea' : `CompactSports: problem on ${page}`);
// Builds the link, dropping detail lines until it fits: these three first, then lines from the end.
function fit(build, details) {
  let lines = details ?? [], link = build(lines);
  for (const label of ['Settings:', 'Followed:', 'Browser:']) {
    if (link.length <= MAX_LINK) break;
    lines = lines.filter(l => !l.startsWith(label));
    link = build(lines);
  }
  while (link.length > MAX_LINK && lines.length) link = build(lines = lines.slice(0, -1));
  return link;
}

// B4: a draft email. prompts are the two questions in the reporter's language; details is null when switched off.
export function mailtoLink(contact, details, prompts, page, idea = false) {
  const to = contactEmail(contact);
  const enc = s => encodeURIComponent(s).replace(/%0A/g, '%0D%0A');
  return to && fit(lines => `mailto:${to}?subject=${enc(subject(page, idea))}&body=${enc([prompts[0], '', '', prompts[1], '', '', ...lines].join('\n'))}`, details);
}

const two = n => String(n).padStart(2, '0');
// Local time in ISO form with its offset from UTC in minutes, e.g. 2026-12-10T09:41:05+02:00.
const localIso = (now, offset) => new Date(now.getTime() + offset * 60000).toISOString().slice(0, 19)
  + (offset < 0 ? '-' : '+') + two(Math.floor(Math.abs(offset) / 60)) + ':' + two(Math.abs(offset) % 60);
const onOff = v => (v ? 'on' : 'off');
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// B5: a new GitHub issue on the bug (or idea) form, its "details" field prefilled (issue forms take field ids as parameters).
export function issueLink(contact, details, page, idea = false) {
  if (!contact.issues || !contact.repo) return null;
  const enc = encodeURIComponent;
  return fit(lines => `${contact.repo}/issues/new?template=${idea ? 'idea' : 'bug'}.yml&title=${enc(subject(page, idea))}${lines.length ? '&details=' + enc(lines.join('\n')) : ''}`, details);
}

// The lines of the details block. Labels and values stay in English, so the owner can always read them.
// Only what helps reproduce a problem: settings that change behaviour, and counts (never names) of what is followed.
export function reportDetails(e) {
  const p = e.prefs;
  const lines = [
    `App: ${e.app || 'unknown'}`,
    `Page: ${e.page}`,
    `Time: ${localIso(e.now, e.offset)} (${e.timeZone})`,
    `Language: ${e.lang}`,
    `Theme: ${p.theme} → ${e.dark ? 'dark' : 'light'}`,
    `Display: ${e.standalone ? 'installed app' : 'browser tab'}, ${e.width} × ${e.height}, pixel ratio ${e.dpr}`,
    `Browser: ${e.ua}`,
    `Online: ${e.online ? 'yes' : 'no'}`,
    `Settings: data saver ${onOff(p.dataSaver)}, refresh ${p.refresh ? p.refresh + ' s' : 'manual'}, spoiler-free ${p.spoilers}, `
      + `team colours ${onOff(p.teamColours)}, time ${p.time}-hour, basketball ${onOff(p.sports?.nba)}`,
    `Followed: ${count(p.teams.length, 'team')}, ${count(p.players.length, 'player')}`,
  ];
  if (e.failed?.length) lines.push('Recent failed requests:', ...e.failed.map(f => `  ${f.time} ${f.what} (${f.status})`));
  if (e.error) {
    const head = `${e.error.name}: ${e.error.message}`;
    const stack = String(e.error.stack ?? '').split('\n').map(l => l.trim()).filter(l => l && l !== head);
    lines.push(`Error: ${e.error.name === 'Error' ? e.error.message : head}`, ...stack.slice(0, 3).map(l => '  ' + l));
  }
  return lines;
}
