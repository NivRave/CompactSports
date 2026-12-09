# CompactSports v1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An ad-free, installable football scores web app for eight competitions (matches by day with live scores, match page, tables, scorers, assists) that reads ESPN's site API from the user's browser and is hosted on Cloudflare Pages.

**Architecture:** Static files in `app/`, served as-is (no build). `app/providers/espn.js` is the only module that knows ESPN URLs and JSON; it returns a small app model. `app/lib/` holds pure, Node-tested logic (cache, polling, days, routing). `app/views/` renders the model with DOM APIs. A service worker caches the app's own files only.

**Tech Stack:** HTML, CSS custom properties, ES modules, Node 26 built-in test runner (`node --test`). No dependencies. Python 3.14 for the ui-ux-pro-max script and the local server.

**Spec:** `docs/superpowers/specs/2026-12-09-compactsports-v1-design.md` (read its "Confirmed by the owner" section and the ESPN field appendix).

## Global Constraints

- No dependencies, no build step, no framework, no Tailwind. `package.json` holds only `"type": "module"` and a `test` script.
- Only `app/providers/espn.js` contains ESPN URLs or ESPN field names. Views only see the model defined in Task 1 and Task 2.
- Never set `innerHTML` (or `outerHTML`, `insertAdjacentHTML`) with any value. All ESPN strings go in via `textContent` or attributes.
- No ads, trackers, analytics, odds or betting content. The provider drops `odds`, `pickcenter`, `news`, `article`, `videos`.
- All asset, manifest and service-worker paths are relative (`./…`), so the app works at any path and on any host.
- Refresh: scoreboard and open match page every 30 s while live and visible; tables cached 5 min; league stats cached 1 h; polling stops when the page is hidden; on failure, show last good data with "updated N min ago" and retry with backoff.
- Times in the device's time zone; UI copy in English; theme follows `prefers-color-scheme` (no toggle).
- Team logos from ESPN's image host with the team abbreviation as fallback.
- No personal data stored. `localStorage` holds only cached parsed ESPN data under keys prefixed `cs1:`.
- Competitions (config order): `eng.1` Premier League, `esp.1` La Liga, `ger.1` Bundesliga, `ita.1` Serie A, `fra.1` Ligue 1, `uefa.champions` Champions League, `uefa.europa` Europa League, `uefa.europa.conf` Conference League.
- Local run: `python -m http.server 8000 -d app`, then `http://localhost:8000`. Tests: `npm test` (runs `node --test`).
- Work on branch `v1`. Do not push until Task 9.

## Review Focus

1. **Postponed or abandoned matches** (state `post` but `completed: false`, or a `pre` match): show the status text ("Postponed") and no score. A "0 0" next to a postponed match reads as a real result. *Pinned in Task 1.*
2. **Missing or partial ESPN fields** (no logo, no `details`, no `rosters` before lineups are announced, unknown stat names): parsers return empty lists or `null` and never throw. *Pinned in Task 1 and Task 2.*
3. **One competition fails while the others load** (HTTP 500 or network error for one slug): the other groups render; the failed one shows a single "Couldn't load" row. *Pinned in Task 5.*
4. **`localStorage` unavailable or full** (private mode, quota): fresh network data still renders; only the offline fallback is lost. *Pinned in Task 3.*
5. **ESPN text containing markup or non-ASCII** (`Júnior Almeida`, or a hostile `<img onerror>` in a name): rendered as literal text. *Pinned in Task 5 by the `innerHTML` grep check and a `textContent` assertion in the DOM helper test.*

---

## File Structure

```
package.json                      type: module, "test": "node --test"
README.md                         what it is, run locally, test, deploy
app/                              Cloudflare Pages output directory
  index.html                      shell: header, <main id="view">, bottom nav
  manifest.webmanifest
  sw.js                           service worker (app files only)
  _headers                        Content-Security-Policy for Pages
  icons/icon.svg, icon-192.png, icon-512.png, apple-touch-icon.png
  styles/tokens.css               design tokens, light + dark
  styles/app.css                  layout and components
  config.js                       COMPETITIONS
  providers/espn.js               URLs, fetchers, parsers
  lib/cache.js                    cached(): TTL + last-good in localStorage
  lib/poll.js                     startPoll(), backoffDelay()
  lib/day.js                      dayKey(), addDays(), dayLabel(), kickoffTime(), orderGroups()
  lib/router.js                   parseRoute(), href helpers
  views/dom.js                    h(), crest(), staleNote(), errorRow()
  views/matches.js, match.js, competitions.js
  app.js                          route → view, cleanup, SW registration
design-system/compactsports/MASTER.md (+ tokens.css from the skill)
tests/*.test.js, tests/fixtures/espn/*.json (already saved)
```

---

### Task 1: Project setup, config, scoreboard and standings parsing

**Files:**
- Create: `package.json`, `.gitignore` (`node_modules/`, `.wrangler/`), `app/config.js`, `app/providers/espn.js`
- Test: `tests/espn.test.js`
- Commit too: `design/`, `research/`, `docs/`, `tests/fixtures/espn/` (already on disk, untracked)

**Interfaces:**
- Produces (`app/config.js`): `COMPETITIONS: {slug: string, name: string}[]` in the Global Constraints order; `competitionBySlug(slug): {slug,name}|undefined`.
- Produces (`app/providers/espn.js`), model as JSDoc typedefs at the top of the file:
  - `Side = {id: string, name: string, short: string, logo: string|null, score: number|null}` (`name` = `team.displayName`, `short` = `team.abbreviation`)
  - `MatchEvent = {minute: string, kind: 'goal'|'penalty'|'own-goal'|'yellow'|'red'|'sub', teamId: string, players: string[]}`
  - `Match = {id: string, slug: string, date: string /* ISO UTC */, state: 'pre'|'in'|'post', status: string /* shortDetail */, clock: string /* displayClock */, home: Side, away: Side, events: MatchEvent[]}`
  - `TableRow = {rank: number, teamId: string, team: string, short: string, logo: string|null, played: number, won: number, drawn: number, lost: number, gf: number, ga: number, gd: string, points: number}`
  - `scoreboardUrl(slug: string, day: string /* YYYYMMDD */): string`, `standingsUrl(slug)`, `summaryUrl(slug, id)`, `statisticsUrl(slug)`
  - `parseScoreboard(json: object, slug: string): Match[]`
  - `parseStandings(json: object): TableRow[]`
  - `eventKind(typeText: string): MatchEvent['kind']|null`
  - `fetchScoreboard(slug, day): Promise<Match[]>`, `fetchStandings(slug): Promise<TableRow[]>`: `fetch` → throw `Error('ESPN <status>')` when `!res.ok` → parse.

- [ ] **Step 1: Branch and setup.** `git checkout -b v1`. Write `package.json` (`{"name":"compactsports","private":true,"type":"module","scripts":{"test":"node --test"}}`) and `.gitignore`.

- [ ] **Step 2: Write the failing tests** in `tests/espn.test.js`. Load fixtures with `JSON.parse(readFileSync(new URL('./fixtures/espn/' + name, import.meta.url), 'utf8'))`.

```js
test('scoreboardUrl always passes dates', () => {
  assert.equal(scoreboardUrl('eng.1', '20261209'),
    'https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/scoreboard?dates=20261209');
  assert.equal(standingsUrl('eng.1'), 'https://site.api.espn.com/apis/v2/sports/soccer/eng.1/standings');
});

test('parseScoreboard: finished UCL match with goals and cards', () => {
  const ms = parseScoreboard(fx('scoreboard-uefa.champions-20261208.json'), 'uefa.champions');
  assert.equal(ms.length, 9);
  const m = ms.find(x => x.id === '401915290');
  assert.equal(m.state, 'post'); assert.equal(m.status, 'FT'); assert.equal(m.date, '2026-12-08T17:45Z');
  assert.deepEqual(m.home, { id: '510', name: 'Viking FK', short: 'VFK', score: 3,
    logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/510.png' });
  assert.equal(m.away.short, 'FEY'); assert.equal(m.away.score, 2);
  assert.equal(m.events.length, 9);
  assert.deepEqual(m.events[0], { minute: "13'", kind: 'goal', teamId: '510', players: ['Kristoffer Askildsen'] });
  assert.equal(m.events.find(e => e.minute === "77'").kind, 'goal');   // "Goal - Header"
  assert.equal(m.events.filter(e => e.kind === 'yellow').length, 4);
});

test('parseScoreboard: penalties and red cards', () => {
  const ms = parseScoreboard(fx('scoreboard-uefa.champions-20261208.json'), 'uefa.champions');
  const gal = ms.find(x => x.id === '401915289');
  const pen = gal.events.find(e => e.minute === "25'");
  assert.equal(pen.kind, 'penalty'); assert.deepEqual(pen.players, ['Luka Jovic']);
  assert.equal(gal.events.filter(e => e.kind === 'red').length, 2);
  const vil = ms.find(x => x.id === '401915372');
  assert.ok(vil.events.some(e => e.kind === 'red' && e.players[0] === 'Júnior Almeida'));
});

test('parseScoreboard: scheduled match has no score', () => {
  const m = parseScoreboard(fx('scoreboard-eng.1.json'), 'eng.1').find(x => x.id === '401879206');
  assert.equal(m.state, 'pre'); assert.equal(m.status, 'Scheduled');
  assert.equal(m.home.short, 'FUL'); assert.equal(m.home.score, null); assert.equal(m.away.score, null);
});

test('parseScoreboard: postponed match shows status, no score', () => {        // Review Focus 1
  const json = fx('scoreboard-uefa.champions-20261208.json');
  const ev = json.events[0];
  ev.status.type = { ...ev.status.type, name: 'STATUS_POSTPONED', state: 'post', completed: false, shortDetail: 'Postponed' };
  const m = parseScoreboard(json, 'uefa.champions')[0];
  assert.equal(m.status, 'Postponed'); assert.equal(m.home.score, null);
});

test('parseScoreboard: missing logo, details and odds never throw', () => {    // Review Focus 2
  const json = fx('scoreboard-uefa.champions-20261208.json');
  const c = json.events[0].competitions[0];
  delete c.details; delete c.odds; delete c.competitors[0].team.logo;
  const m = parseScoreboard(json, 'uefa.champions')[0];
  assert.deepEqual(m.events, []); assert.equal(m.home.logo, null);
  assert.deepEqual(parseScoreboard({}, 'eng.1'), []);
});

test('eventKind maps ESPN type texts', () => {
  assert.equal(eventKind('Goal - Free-kick'), 'goal'); assert.equal(eventKind('Penalty - Scored'), 'penalty');
  assert.equal(eventKind('Own Goal'), 'own-goal'); assert.equal(eventKind('Yellow Card'), 'yellow');
  assert.equal(eventKind('Red Card'), 'red'); assert.equal(eventKind('Substitution'), 'sub');
  assert.equal(eventKind('Halftime'), null); assert.equal(eventKind('Start Delay'), null);
});

test('parseStandings: Premier League', () => {
  const rows = parseStandings(fx('standings-eng.1.json'));
  assert.equal(rows.length, 20);
  assert.deepEqual(rows[0], { rank: 1, teamId: '359', team: 'Arsenal', short: 'ARS',
    logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/359.png',
    played: 14, won: 9, drawn: 4, lost: 1, gf: 21, ga: 11, gd: '+10', points: 31 });
  assert.equal(rows[1].team, 'Manchester City'); assert.equal(rows[1].points, 27);
});

test('parseStandings: UCL league phase has the same shape', () => {
  const rows = parseStandings(fx('standings-uefa.champions.json'));
  assert.equal(rows.length, 36); assert.equal(rows[0].team, 'Barcelona'); assert.equal(rows[0].points, 15);
  assert.deepEqual(parseStandings({}), []);
});
```

- [ ] **Step 3: Run** `npm test`. Expected: FAIL, cannot find `app/providers/espn.js`.

- [ ] **Step 4: Implement** `app/config.js` and the Task 1 exports of `app/providers/espn.js`. Rules the tests don't fully force:
  - `eventKind`: case-insensitive, in this order: `/own goal/` → own-goal, `/^penalty - scored/` → penalty, `/^goal/` → goal, `/yellow/` → yellow, `/red card/` → red, `/^substitution/` → sub, else `null`. Events with `null` kind are dropped.
  - Score is a number only when `state === 'in'` or (`state === 'post'` and `status.type.completed === true`); otherwise `null`.
  - `state` is ESPN `status.type.state`; anything other than `pre`/`in`/`post` maps to `pre`.
  - Read every nested field with optional chaining; default lists to `[]`, strings to `''`, logo to `null`.
  - Standings stats come from `stats[]` by `name`, numbers via `Number(displayValue)`; `gd` keeps `pointDifferential` `displayValue`; logo from `team.logos?.[0]?.href`.

- [ ] **Step 5: Run** `npm test`. Expected: all Task 1 tests PASS.

- [ ] **Step 6: Commit**

```bash
git add package.json .gitignore app/config.js app/providers/espn.js tests/ design/ research/ docs/
git commit -m "feat: ESPN scoreboard and standings provider with saved fixtures"
```

---

### Task 2: Summary and league statistics parsing

**Files:**
- Modify: `app/providers/espn.js`
- Test: `tests/espn.test.js`

**Interfaces:**
- Consumes: `Match`, `MatchEvent`, `eventKind` from Task 1.
- Produces:
  - `Player = {name: string, jersey: string, position: string, subbedIn: boolean, subbedOut: boolean}`
  - `Lineup = {teamId: string, team: string, formation: string, starters: Player[], subs: Player[]}`
  - `StatRow = {key: string, label: string, home: string, away: string}`
  - `MatchDetail = {match: Match, events: MatchEvent[], lineups: Lineup[] /* [home, away] or [] */, stats: StatRow[]}`
  - `Leader = {rank: number, name: string, team: string, matches: number, value: number}`
  - `parseSummary(json, slug): MatchDetail`, `parseStatistics(json): {scorers: Leader[], assists: Leader[]}`
  - `fetchSummary(slug, id): Promise<MatchDetail>`, `fetchStatistics(slug): Promise<{scorers, assists}>`
  - `STAT_ROWS` (exported constant, in this order): `possessionPct` "Possession", `totalShots` "Shots", `shotsOnTarget` "Shots on target", `totalPasses` "Passes", `wonCorners` "Corners", `foulsCommitted` "Fouls", `offsides` "Offsides", `saves` "Saves", `yellowCards` "Yellow cards", `redCards` "Red cards", `totalTackles` "Tackles".

- [ ] **Step 1: Write the failing tests**

```js
test('parseSummary: Everton 2-2 Fulham', () => {
  const d = parseSummary(fx('summary-eng.1-401879212.json'), 'eng.1');
  assert.equal(d.match.id, '401879212'); assert.equal(d.match.state, 'post');
  assert.equal(d.match.home.short, 'EVE'); assert.equal(d.match.home.score, 2);
  assert.equal(d.match.away.short, 'FUL'); assert.equal(d.match.away.score, 2);
  assert.equal(d.match.home.logo, 'https://a.espncdn.com/i/teamlogos/soccer/500/368.png');
  const goals = d.events.filter(e => e.kind === 'goal');
  assert.deepEqual(goals.map(g => g.minute), ["19'", "22'", "68'", "82'"]);
  assert.deepEqual(goals[0].players, ['Thierno Barry']);
  assert.equal(d.events[0].kind, 'yellow'); assert.deepEqual(d.events[0].players, ['Calvin Bassey']);
  assert.ok(d.events.some(e => e.kind === 'sub'));
  assert.ok(!d.events.some(e => e.kind === null));
});

test('parseSummary: lineups', () => {
  const [home, away] = parseSummary(fx('summary-eng.1-401879212.json'), 'eng.1').lineups;
  assert.equal(home.team, 'Everton'); assert.equal(home.formation, '4-2-3-1');
  assert.equal(home.starters.length, 11); assert.equal(home.subs.length, 9);
  assert.deepEqual(home.starters[0], { name: 'Jordan Pickford', jersey: '1', position: 'G', subbedIn: false, subbedOut: false });
  assert.equal(away.starters[0].name, 'Bernd Leno');
});

test('parseSummary: stats in STAT_ROWS order', () => {
  const { stats } = parseSummary(fx('summary-eng.1-401879212.json'), 'eng.1');
  assert.deepEqual(stats[0], { key: 'possessionPct', label: 'Possession', home: '48.8', away: '51.2' });
  assert.deepEqual(stats.find(s => s.key === 'wonCorners'), { key: 'wonCorners', label: 'Corners', home: '11', away: '5' });
  assert.deepEqual(stats.map(s => s.key), STAT_ROWS.map(r => r.key));
});

test('parseSummary: before lineups are announced', () => {               // Review Focus 2
  const json = fx('summary-eng.1-401879212.json');
  delete json.rosters; delete json.keyEvents; delete json.boxscore;
  const d = parseSummary(json, 'eng.1');
  assert.deepEqual([d.lineups, d.events, d.stats], [[], [], []]);
});

test('parseStatistics: scorers and assists', () => {
  const { scorers, assists } = parseStatistics(fx('statistics-eng.1.json'));
  assert.equal(scorers.length, 50); assert.equal(assists.length, 50);
  assert.deepEqual(scorers[0], { rank: 1, name: 'Erling Haaland', team: 'MNC', matches: 14, value: 12 });
  assert.deepEqual(assists[0], { rank: 1, name: 'Declan Rice', team: 'ARS', matches: 13, value: 6 });
  assert.deepEqual(parseStatistics({}), { scorers: [], assists: [] });
});
```

- [ ] **Step 2: Run** `npm test`. Expected: the new tests FAIL (`parseSummary is not a function`).

- [ ] **Step 3: Implement.** `parseSummary` builds `match` from `header.competitions[0]` (same `Side`/score rules as Task 1, `logo` from `team.logos[0].href`), `events` from `keyEvents[]` (`clock.displayValue`, `team.id`, `participants[].athlete.displayName`, `eventKind(type.text)`, nulls dropped), lineups from `rosters[]` ordered home then away (`starter` splits starters/subs; `position.abbreviation`), stats from `boxscore.teams[]` (home team matched by the header's home `team.id`), keeping only `STAT_ROWS` keys that exist. `parseStatistics`: `stats[]` by `name` (`goalsLeaders`, `assistsLeaders`); `rank` = index + 1; `matches` from `/Matches: (\d+)/` on `displayValue` (0 if absent); `value` = `Number(value)`; `team` = `athlete.team.abbreviation ?? ''`.

- [ ] **Step 4: Run** `npm test`. Expected: all PASS.

- [ ] **Step 5: Commit** `git commit -am "feat: ESPN summary and league statistics parsing"`

---

### Task 3: Cache and polling

**Files:**
- Create: `app/lib/cache.js`, `app/lib/poll.js`
- Test: `tests/cache.test.js`, `tests/poll.test.js`

**Interfaces:**
- Produces:
  - `cached(key: string, ttlMs: number, load: () => Promise<T>, {store = globalThis.localStorage, now = Date.now} = {}): Promise<{data: T, savedAt: number, stale: boolean}>`. If a stored entry is younger than `ttlMs`, return it without calling `load` (`stale: false`). Otherwise call `load`; on success store `{data, savedAt}` as JSON under `'cs1:' + key` and return it; on failure return the stored entry with `stale: true`, or rethrow when none exists. Every `store` access is wrapped in try/catch.
  - `TTL = {live: 0, table: 300_000, stats: 3_600_000}` exported from `cache.js`.
  - `backoffDelay(fails: number, everyMs: number): number` = `Math.min(everyMs * 2 ** fails, 300_000)`.
  - `startPoll(run: () => Promise<boolean>, everyMs: number, {doc = document, setT = setTimeout, clearT = clearTimeout} = {}): () => void`. It calls `run` immediately. `true` means poll again after `everyMs`; `false` means stop; a rejection means retry after `backoffDelay(fails, everyMs)`. While `doc.hidden` it schedules nothing; on `visibilitychange` to visible it calls `run` at once. The returned function stops it and removes the listener.

- [ ] **Step 1: Write the failing tests** (fake store = object with `getItem/setItem` over a `Map`; fake doc = `EventTarget` with a `hidden` field; fake timers record `[fn, ms]`).

```js
test('cached returns fresh entry without loading', async () => { /* store entry savedAt=1000, now=1000+299_999, ttl 300_000 → load not called, stale false */ });
test('cached loads and stores when expired', async () => { /* load → {a:1}; stored JSON under 'cs1:k' has data {a:1}, savedAt = now() */ });
test('cached falls back to last good on failure', async () => { /* expired entry + load rejects → {data: old, stale: true, savedAt: old} */ });
test('cached rethrows when nothing stored', async () => { await assert.rejects(cached('k', 0, () => Promise.reject(new Error('ESPN 500')), {store, now}), /ESPN 500/); });
test('cached works when storage throws', async () => {                   // Review Focus 4
  const store = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('quota'); } };
  const r = await cached('k', 0, async () => 42, { store, now: () => 5 });
  assert.deepEqual(r, { data: 42, savedAt: 5, stale: false });
});
test('backoffDelay doubles and caps', () => {
  assert.deepEqual([1, 2, 3, 4].map(f => backoffDelay(f, 30_000)), [60_000, 120_000, 240_000, 300_000]);
});
test('startPoll repeats on true, backs off on error, stops on false', async () => { /* run results: true, reject, false → scheduled delays [30_000, 60_000], then nothing */ });
test('startPoll pauses while hidden and runs on visible', async () => { /* hidden=true → after run, no timer; set hidden=false, dispatch visibilitychange → run called again */ });
```

Write the commented tests out in full, with assertions on exactly the values in the comments.

- [ ] **Step 2: Run** `npm test`. Expected: FAIL (modules missing).
- [ ] **Step 3: Implement** `cache.js` and `poll.js` per Interfaces.
- [ ] **Step 4: Run** `npm test`. Expected: all PASS.
- [ ] **Step 5: Commit** `git commit -m "feat: last-good cache and visibility-aware polling"` (add both files and tests).

---

### Task 4: Design system (ui-ux-pro-max)

**Files:**
- Create (by the skill): `design-system/compactsports/MASTER.md`, `design-system/compactsports/tokens.css`, `design-system/compactsports/preview.html`
- Create: `app/styles/tokens.css`

**Interfaces:**
- Produces `app/styles/tokens.css`: `:root` custom properties used by every later task, named in the skill's style (`--color-bg`, `--color-surface`, `--color-text`, `--color-text-muted`, `--color-border`, `--color-primary`, `--color-live`, `--color-win`, `--color-yellow-card`, `--color-red-card`, `--font-body`, `--font-mono` or tabular-number setting, `--fs-xs … --fs-lg`, `--space-1 … --space-6`, `--radius`, `--row-h`). Dark values live in `@media (prefers-color-scheme: dark) { :root { … } }`.

- [ ] **Step 1: Invoke the `ui-ux-pro-max:ui-ux-pro-max` skill** and follow it. Generate and persist the system from the project root:

```bash
python "<ui-ux-pro-max skill dir>/scripts/search.py" \
  "live football scores app" --design-system --persist --preview --tokens css \
  --density 9 --motion 2 --variance 3 -p "CompactSports" --output-dir "D:/Projects/CompactSports"
```

Expected: `design-system/compactsports/MASTER.md`, `tokens.css`, `preview.html` written. Per the skill, check that the top result fits the brief: compact and dense; mobile-first and good on desktop; light and dark; fast to scan mid-match; calm, with no ad-like or betting-style visuals. Retry once with a narrower query if it does not fit.

- [ ] **Step 2: Edit `MASTER.md`** to record the project constraints the generator doesn't know: plain CSS custom properties (no Tailwind, no component framework); system font stack (no web-font request); tabular numerals for scores, clocks and tables; one accent colour plus a single live colour; no gradients, glows or promo-style badges; 44 px minimum touch target with dense 32–36 px list rows on wide screens; WCAG AA contrast in both themes. Keep the generator's palette and scale where they meet these.

- [ ] **Step 3: Write `app/styles/tokens.css`** from the skill's `tokens.css`, adding the dark-theme block and the score-specific tokens listed in Interfaces.

- [ ] **Step 4: Verify.** Open `design-system/compactsports/preview.html` in a browser in light and dark mode. Expected: text contrast is AA in both themes (check the live, muted and primary colours on bg and surface).

- [ ] **Step 5: Commit** `git add design-system app/styles/tokens.css && git commit -m "design: CompactSports design system and tokens"`

---

### Task 5: App shell, router and Matches screen

**Files:**
- Create: `app/index.html`, `app/app.js`, `app/styles/app.css`, `app/lib/day.js`, `app/lib/router.js`, `app/views/dom.js`, `app/views/matches.js`
- Test: `tests/day.test.js`, `tests/router.test.js`, `tests/dom.test.js`

**Interfaces:**
- Consumes: `COMPETITIONS`; `fetchScoreboard`, `Match`; `cached`, `TTL`; `startPoll`; tokens.
- Produces:
  - `day.js`: `dayKey(date = new Date()): string` (local `YYYYMMDD`); `addDays(key, n): string`; `dayLabel(key, todayKey): string` → `'Today'|'Yesterday'|'Tomorrow'|'Tue 9 Dec'` (`en-GB`, weekday short + day + month short); `kickoffTime(iso): string` (device locale, `hour: '2-digit', minute: '2-digit'`); `orderGroups(groups: {comp, matches?: Match[], error?: Error}[]): same[]`.
  - `router.js`: `parseRoute(hash): {name: 'matches', day: string|null} | {name: 'match', slug, id, tab: 'events'|'lineups'|'stats'} | {name: 'competitions'} | {name: 'competition', slug, tab: 'table'|'scorers'|'assists'} | {name: 'notfound'}`. Hashes: `#/` and `#/matches` → matches (day null = today), `#/matches/20261209`, `#/match/eng.1/401879212[/lineups|/stats]`, `#/competitions`, `#/competition/eng.1[/scorers|/assists]`. Also `href.matches(day?)`, `href.match(slug, id, tab?)`, `href.competition(slug, tab?)`.
  - `dom.js`: `h(tag, props?, ...children): HTMLElement` (strings become text nodes; `props` set as properties or `aria-*`/`data-*` attributes); `crest(side: {short, logo}): HTMLElement` (an `<img alt="" loading="lazy">` that swaps to a `<span class="crest-fallback">` with `short` on `error` or a null logo); `staleNote(savedAt: number, now = Date.now()): HTMLElement` ("Updated N min ago"); `errorRow(text): HTMLElement`.
  - Each view: `render(el: HTMLElement, route): () => void` (returns cleanup that stops polling). `app.js` sets the header title and back link per route, marks the active bottom-nav link with `aria-current="page"`, and calls the previous cleanup on `hashchange`.

- [ ] **Step 1: Write the failing tests**

```js
// day.test.js
test('dayKey uses local date', () => assert.equal(dayKey(new Date(2026, 11, 9, 23, 30)), '20261209'));
test('addDays crosses month and year', () => {
  assert.equal(addDays('20261209', -1), '20261208'); assert.equal(addDays('20261231', 1), '20270101');
});
test('dayLabel', () => {
  assert.equal(dayLabel('20261209', '20261209'), 'Today'); assert.equal(dayLabel('20261210', '20261209'), 'Tomorrow');
  assert.equal(dayLabel('20261208', '20261209'), 'Yesterday'); assert.equal(dayLabel('20261215', '20261209'), 'Tue 15 Dec');
});
test('orderGroups: live groups first, live matches first, then kickoff; empty groups dropped; failed kept', () => {
  // groups in config order: A (2 pre: 20:00, 17:00), B (1 post + 1 in), C (0 matches), D (error)   // Review Focus 3
  // expect names [B, A, D]; B.matches[0].state === 'in'; A matches sorted 17:00 then 20:00; D.error kept
});

// router.test.js
test('parseRoute', () => {
  assert.deepEqual(parseRoute(''), { name: 'matches', day: null });
  assert.deepEqual(parseRoute('#/matches/20261209'), { name: 'matches', day: '20261209' });
  assert.deepEqual(parseRoute('#/match/eng.1/401879212'), { name: 'match', slug: 'eng.1', id: '401879212', tab: 'events' });
  assert.deepEqual(parseRoute('#/match/uefa.europa.conf/1/stats'), { name: 'match', slug: 'uefa.europa.conf', id: '1', tab: 'stats' });
  assert.deepEqual(parseRoute('#/competition/eng.1/assists'), { name: 'competition', slug: 'eng.1', tab: 'assists' });
  assert.deepEqual(parseRoute('#/competition/xxx.9'), { name: 'notfound' });   // unknown slug
  assert.deepEqual(parseRoute('#/matches/2026-12-09'), { name: 'notfound' });  // bad day
  assert.equal(href.match('eng.1', '7', 'stats'), '#/match/eng.1/7/stats');
});

// dom.test.js: before importing dom.js, set globalThis.document to a fake whose
// createTextNode(s) returns {nodeType: 3, nodeValue: s} and whose createElement(tag)
// returns {tagName, childNodes: [], append(...n) {this.childNodes.push(...n)}, setAttribute(k, v) {this[k] = v}}.
// h() may use only createElement, createTextNode, append, setAttribute and property assignment.
test('h renders strings as text nodes, never markup', () => {               // Review Focus 5
  const el = h('span', { className: 'x' }, '<img src=x onerror=alert(1)>', 'Júnior Almeida');
  assert.deepEqual(el.childNodes, [
    { nodeType: 3, nodeValue: '<img src=x onerror=alert(1)>' }, { nodeType: 3, nodeValue: 'Júnior Almeida' }]);
  assert.equal(el.className, 'x'); assert.equal(el.innerHTML, undefined);
});
```

Write the commented `orderGroups` test out in full with built `Match` objects.

- [ ] **Step 2: Run** `npm test`. Expected: FAIL (modules missing).

- [ ] **Step 3: Implement `day.js`, `router.js`, `dom.js`.** Run `npm test`. Expected: PASS.

- [ ] **Step 4: Implement the shell and Matches view.**
  - `index.html`: `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`, `<meta name="color-scheme" content="light dark">`, theme-color metas for light and dark, `./styles/tokens.css`, `./styles/app.css`, `<script type="module" src="./app.js">`. Header: back link (hidden on top-level screens), title, refresh button (`aria-label="Refresh"`). `<main id="view">`. Bottom nav: Matches / Competitions. A `<noscript>` line.
  - Matches header: `‹` previous day, `dayLabel`, `›` next day (links via `href.matches`).
  - Data: all eight `cached('sb:' + slug + ':' + day, TTL.live, () => fetchScoreboard(slug, day))` through `Promise.allSettled`, then `orderGroups`. Polls with `startPoll(…, 30_000)`, returning `true` only when any match has `state === 'in'`. A failed run (all competitions failed) rejects so backoff applies.
  - Row (one tap target, link to `href.match`): left column is the status (`kickoffTime` for pre; `clock` for in, styled live; `status` for post); then two stacked team lines, each with `crest`, `name` and score (tabular). Show red-card count beside the team when > 0.
  - Stale data: one `staleNote` under the date bar when any result is `stale`. If every competition fails and none is cached: "Can't reach ESPN right now." plus a Retry button.
  - No date in the route: on `visibilitychange` to visible, re-render if `dayKey()` changed (spec: "on day change").
  - Refresh button: `app.js` cleans up and re-renders the current route. Scoreboards and summaries refetch (`TTL.live` is 0); tables and stats keep their TTL.
  - `app.css`: mobile-first from tokens only (no raw hex). A centred max-width column on desktop (about 720 px) and sticky header and nav with safe-area insets.

- [ ] **Step 5: Verify safety.** Run `grep -rnE "innerHTML|outerHTML|insertAdjacentHTML" app/`. Expected: no output.

- [ ] **Step 6: Verify in a browser.** `python -m http.server 8000 -d app`, open `http://localhost:8000/#/matches/20261208`. Expected: a Champions League group with 9 FT rows (e.g. Viking FK 3, Feyenoord 2) and crests. `#/` shows today. At 375 px wide there is no horizontal scroll. Light and dark both follow `MASTER.md`. Block `site.api.espn.com` in DevTools and reload: cached day shows "Updated N min ago". Use the `run` skill or browser tools if available.

- [ ] **Step 7: Commit** `git add app tests && git commit -m "feat: app shell, router and Matches screen"`

---

### Task 6: Match page

**Files:**
- Create: `app/views/match.js`
- Modify: `app/app.js` (route `match`), `app/styles/app.css`

**Interfaces:**
- Consumes: `fetchSummary`, `MatchDetail`; `cached('sum:' + id, TTL.live, …)`; `startPoll`; `h`, `crest`, `staleNote`; `href.match`.

- [ ] **Step 1: Implement.** Header: both crests and names, the score (or kickoff time if pre), and the status or live clock. Tabs as links (`role="tablist"`, current tab `aria-current`) for Events, Lineups and Stats.
  - **Events:** chronological rows: minute, a kind marker (goal, penalty, own goal, yellow, red, sub; a text label as well as colour), player(s) (sub: "In → Out" from `players[0]`, `players[1]`). Home events align left, away right. Empty: "No events yet."
  - **Lineups:** per team: name and formation, then starters (jersey, name, position), then a "Substitutes" sub-list. Mark `subbedOut`/`subbedIn`. Empty: "Lineups not announced yet."
  - **Stats:** per `StatRow`: home value, label, away value, plus a thin two-sided bar from the numeric ratio (possession adds `%`). Empty: "No stats yet."
  - Polls every 30 s while `match.state === 'in'`.

- [ ] **Step 2: Verify in a browser:** `#/match/eng.1/401879212`. Expected: Everton 2–2 Fulham FT; Events lists goals at 19', 22', 68', 82' and Bassey's yellow at 10'; Lineups shows 4-2-3-1 with Pickford and Leno first; Stats shows Possession 48.8% / 51.2% and Corners 11 / 5. From the Matches screen for `20261208`, tapping a row opens its page and back returns to that day. The `innerHTML` grep from Task 5 is still empty.

- [ ] **Step 3: Commit** `git commit -am "feat: match page with events, lineups and stats"` (add `app/views/match.js`).

---

### Task 7: Competitions

**Files:**
- Create: `app/views/competitions.js`
- Modify: `app/app.js` (routes `competitions`, `competition`), `app/styles/app.css`

**Interfaces:**
- Consumes: `COMPETITIONS`, `competitionBySlug`; `fetchStandings` with `cached('tbl:' + slug, TTL.table, …)`; `fetchStatistics` with `cached('lead:' + slug, TTL.stats, …)`; `href.competition`.
- Produces: `renderList(el)` for `#/competitions`, `renderCompetition(el, route)` for `#/competition/…`.

- [ ] **Step 1: Implement.**
  - **List:** eight rows (name, chevron), linking to the table.
  - **Competition:** tabs Table, Scorers, Assists.
    - **Table:** a real `<table>` with `<th scope="col">`. Columns `#`, Team (crest and name), P, GD, Pts; W, D, L, GF, GA are added from 600 px wide.
    - **Scorers and Assists:** rank, name, team abbreviation, matches, value.
  - No polling. Show `staleNote` when stale.

- [ ] **Step 2: Verify in a browser:** `#/competition/eng.1`: 20 rows, Arsenal first, 14 / +10 / 31. `#/competition/uefa.champions`: 36 rows, Barcelona first. `/scorers`: Erling Haaland, MNC, 14, 12. `/assists`: Declan Rice, ARS, 13, 6. A second visit within 5 minutes makes no network request (DevTools Network).

- [ ] **Step 3: Commit** `git commit -am "feat: competitions with table, scorers and assists"` (add `app/views/competitions.js`).

---

### Task 8: Installable shell

**Files:**
- Create: `app/manifest.webmanifest`, `app/sw.js`, `app/_headers`, `app/icons/icon.svg`, `app/icons/icon-192.png`, `app/icons/icon-512.png`, `app/icons/apple-touch-icon.png`
- Modify: `app/index.html`, `app/app.js`
- Test: `tests/shell.test.js`

**Interfaces:**
- `sw.js` exports nothing; it declares `const SHELL = ['./', './index.html', './app.js', …every file under app/ except sw.js, _headers and icon.svg]`.

- [ ] **Step 1: Write the failing test** `tests/shell.test.js`: read `app/sw.js` as text, extract the `SHELL` array with a regex, and assert that every path exists under `app/` (`'./'` maps to `index.html`), and that every `.js`/`.css` file under `app/` except `sw.js` is listed. This catches a missing file that would make `cache.addAll` fail the install. Also assert that `manifest.webmanifest` parses as JSON, has `start_url: './'`, `display: 'standalone'`, and icons of sizes `192x192` and `512x512`.

- [ ] **Step 2: Run** `npm test`. Expected: FAIL (`app/sw.js` missing).

- [ ] **Step 3: Implement.**
  - **Manifest:** `name` "CompactSports", `short_name` "CompactSports", `start_url` and `scope` `./`, `display` `standalone`, `background_color` and `theme_color` from tokens, icons (`any` and `maskable` 512).
  - **`sw.js`:** `install` → `caches.open('cs-shell-v1').addAll(SHELL)` and `skipWaiting`. `activate` deletes other `cs-shell-*` caches and calls `clients.claim`. `fetch`: same-origin GET only, stale-while-revalidate (respond from cache, refresh the cache in the background). Cross-origin requests (ESPN data and logos) are not intercepted, so data is never served stale from the SW.
  - **`app.js`:** register `./sw.js` when `'serviceWorker' in navigator`.
  - **`index.html`:** add the manifest link and `apple-touch-icon`.
  - **`_headers`** for `/*`: `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' https://a.espncdn.com data:; connect-src https://site.api.espn.com; manifest-src 'self'; worker-src 'self'; base-uri 'none'; frame-ancestors 'none'`, `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`.
  - **Icons:** draw `icon.svg` (simple mark from the tokens' primary colour, fits the maskable safe zone). Render the PNGs at 512, 192 and 180 with headless Edge (`msedge --headless=new --screenshot=<out> --window-size=N,N <file:///…/icon.svg>`) or any available renderer. Commit the PNGs; no script is kept.

- [ ] **Step 4: Run** `npm test`. Expected: all PASS.

- [ ] **Step 5: Verify in a browser** (localhost counts as secure): DevTools → Application. Expected: manifest with no errors and both icons; SW activated; installability offered. Go offline and reload: the shell loads, with cached data and the stale note, or the "Can't reach ESPN" message. Compare the CSP's ESPN hosts against the Network panel: if any ESPN request goes to a host the CSP doesn't list, add that host.

- [ ] **Step 6: Commit** `git add app tests && git commit -m "feat: installable shell with manifest, service worker and CSP"`

---

### Task 9: README and Cloudflare Pages

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Write README.md:** one paragraph on what the app is and isn't (no ads, no tracking, no betting; data from ESPN's unofficial API, personal and open-source use). Run locally: `python -m http.server 8000 -d app`. Test: `npm test`. Deploy: Cloudflare Pages via Git integration, project `compactsports`, production branch `master`, build command none, output directory `app`. Add a competition: one line in `app/config.js`.

- [ ] **Step 2: Full verification.** `npm test` passes; the `innerHTML` grep is empty; Tasks 5 to 8 browser checks pass on the final tree.

- [ ] **Step 3: Finish the branch** with `superpowers:finishing-a-development-branch`: merge `v1` into `master`, then push only after the owner says so.

- [ ] **Step 4: Owner does the Cloudflare step** (the agent cannot sign in for them). In Cloudflare dashboard → Workers & Pages → Create → Pages → Connect to Git, authorise the GitHub app on `NivRave/CompactSports`, set the project name to `compactsports`, the production branch to `master`, the framework preset to None, the build command to empty and the output directory to `app`. Then Save and Deploy.

- [ ] **Step 5: Verify the deployment:** open `https://compactsports.pages.dev` on a phone. Expected: today's matches load (calls go from the phone to ESPN); the response headers include the CSP; Add to Home Screen works; the installed app opens standalone.

---

### Task 10 (when a match is in play): capture live fixtures

**Files:**
- Create: `tests/fixtures/espn/scoreboard-<slug>-live.json`, `tests/fixtures/espn/summary-<slug>-<id>-live.json`
- Modify: `tests/espn.test.js`

- [ ] **Step 1: Capture** with `curl -sS --compressed -o <file> <url>` (the spec's Step 0 URLs, with the live match's slug, `?dates=` and `event=`), during a live match (from this machine, or the owner saves the JSON from a browser).
- [ ] **Step 2: Add tests** asserting the observed live `status.type.state` maps to `'in'`, `clock` equals the fixture's `displayClock`, and scores are numbers. If ESPN's live state isn't `in`, fix `parseScoreboard`'s state mapping and note the value in the spec appendix.
- [ ] **Step 3: Live check** from the spec: compare the app's score and clock against a broadcast and record the lag in the spec.
- [ ] **Step 4: Commit** `git commit -m "test: live scoreboard and summary fixtures"`
