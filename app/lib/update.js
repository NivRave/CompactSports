// A new version of the app is ready. A page opened moments ago, before the user did anything, simply reloads;
// otherwise the user is offered a refresh, so nothing they are reading jumps away.
// reloadedBefore: this tab already reloaded for an update; while a deploy is still spreading, files can flip
// between versions, so a second reload could become a loop.
export const updateAction = ({ startedAt, interacted, now = Date.now(), reloadedBefore = false }) =>
  !interacted && !reloadedBefore && now - startedAt < 10_000 ? 'reload' : 'bar';

// V31: CHANGELOG.md as [{ date: 'YYYY-MM-DD', lines: { en, he, ... } }], newest first as written.
export function parseChangelog(md) {
  const out = [];
  for (const line of String(md).split(/\r?\n/)) {
    const date = /^## (\d{4}-\d{2}-\d{2})\s*$/.exec(line), text = /^- ([a-z]{2}): (.+)$/.exec(line);
    if (date) out.push({ date: date[1], lines: {} });
    else if (text && out.length) out.at(-1).lines[text[1]] = text[2].trim();
  }
  return out;
}

// V33: the app's own saved copies of provider data (localStorage "cs1:"), which "Something stuck?" clears.
// Settings and favourites ("csp:prefs") and everything else stay.
export const savedDataKeys = keys => keys.filter(k => k.startsWith('cs1:'));
