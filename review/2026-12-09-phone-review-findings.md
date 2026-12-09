# CompactSports — phone review findings

Date: 9 Dec 2026, 23:05 to 23:15 Asia/Jerusalem. Written for Claude Code.
Source: the owner used the live app on an Android phone (dark theme, English, 24-hour clock) and reported six problems with screenshots. Claude then read the code at commit `7bacff9` to find causes.
Screenshots: `review/screenshots/2026-12-09/`.

Items P1 to P6 are the owner's requests: build them. Items N1 to N5 are things Claude noticed in the same screenshots: fix them unless marked "check".

## The owner's six items

### P1. Match events need real icons, and the date should go

Screenshot: `01-match-events.png` (Arsenal 2–4 Real Madrid at half time).

**What the owner said:** the events list is not good enough. A goal should be more than a white circle, and the same goes for a substitution. Remove the date shown next to the match minute at the top.

**What's there now**
- `app/views/match.js` around line 164 renders every event as `span.ev-marker.kind-{goal|penalty|own-goal|yellow|red|sub}`, drawn purely in CSS. A goal is a plain white dot. A substitution is two thin vertical bars.
- `app/views/match.js` line 72 builds the status line as `${statusLong(m)} · ${date}` for every match that isn't scheduled, which gives "Half time · Wed 9 Dec".

**What to build**
- **Goal:** a football icon, clearly larger than today's dot (about 18 to 20 px). Penalty goal: the same ball with a small "P". Own goal: the ball in the red-card colour with "OG". Missed penalty and VAR-disallowed goal, if the data has them: a crossed-out ball.
- **Substitution:** two arrows, green up for the player coming on and red down for the player going off, with the "on" name first and the "off" name under it in muted text.
- **Cards:** keep the card shapes; make them the same visual size as the new icons. Second yellow: a yellow and red pair.
- **Running score on goal rows** (Claude's suggestion): show the score after each goal, e.g. "1–3", next to the minute.
- Icons are inline SVG built through `h()` or CSS masks from local files. No emoji (they render differently per device) and nothing from another host (the CSP forbids it). Every icon keeps its screen-reader label.
- **Status line:** while a match is in play or at half time, show only the status ("Half time", "67'"). Show the date only when the match is not today. For a finished match played today, show "Full time" alone.

**Done when:** a goal, a penalty, an own goal, both cards and a substitution are distinguishable at arm's length in both themes and in right-to-left layout; the live header shows no date.

### P2. Scorers and Assists tables are broken

Screenshots: `02-assists.png`, `03-scorers.png`.

**What the owner said:** the tabs look corrupt; fix each cell's size.

**What's wrong:** player names are cut to four or five letters ("Decl…", "Erlin…") while the Team column, which holds a three-letter code, takes most of the row.

**Cause:** `leadersView` in `app/views/competitions.js` (line 66) reuses the `standings` table styles. The Player cell has class `team-col` (`width: auto; max-width: 0`). In the league table that is the only flexible column, so it gets the space. Here the Team cell has no width rule at all, so the browser gives the space to Team and collapses Player.

**What to build**
- Make Team a narrow fixed column (`width: 1%; white-space: nowrap`), so Player takes the remaining width.
- Show the team as crest plus code, placed right after the player name or as a narrow column before MP.
- Full player names must fit on a 360 px wide screen for typical names; ellipsis only for very long ones.
- Check the same table in Hebrew.

**Done when:** on a 360 px screen "Erling Haaland" and "Declan Rice" are fully readable and no column is mostly empty. Add a test that fails if the Team cell has no width constraint.

### P3. League tables: divide into zones

Screenshot: `04-table.png`.

**What the owner said:** in a league, divide the table into zones: champion, Champions League qualification, relegation and so on.

**What's there now:** zones exist but are barely visible. Each zone is a 3 px stripe on the rank cell (`.standings td.zone`, `app/styles/app.css` line 247). Only three colours exist: `zone-top` and `zone-europe` reuse the two UEFA colours (a blue and a grey), and `zone-down` is red. In the screenshot, places 1 to 4 have a faint blue edge and place 5 a grey one. The legend sits under the table, off screen.

**What to build**
- **A distinct colour per zone**, as design tokens with light and dark values: leader or champion (gold), Champions League (blue), Europa League (orange), Conference League (green), promotion or play-off where a league has them, relegation play-off (amber), relegation (red). Map ESPN's note descriptions to these kinds; keep ESPN's wording for the label; unknown notes get a neutral colour.
- **Make each zone read as a block:** a wider stripe (4 px) across the row's leading edge, a faint tint of the zone colour on the row, and a divider line where one zone ends and the next begins.
- **First place:** mark as "Leader" during the season and "Champion" once the season is complete or the title is mathematically decided, if that can be worked out; otherwise "Leader".
- **Legend:** visible without scrolling to the bottom, e.g. a compact row of colour chips above the table or pinned under the header row.
- Apply the same treatment everywhere a table appears: competition page, My team table slices, What-if, past seasons, the live table.
- Colour is never the only signal: the legend and the row's title text carry the zone name.

**Done when:** on the Premier League table a user can tell at a glance, without reading the legend, where the Champions League places end and where relegation starts, in both themes.

### P4. Highlight my teams everywhere

**What the owner said:** in general, highlight my teams wherever they appear.

**What's there now:** the only marker is `.group.is-mine` on the "My matches" group title (`app/styles/app.css` line 260). In `04-table.png` Arsenal is followed (gold star in `01-match-events.png`) but its table row looks like every other row. In `06-competition-matches.png` Arsenal v Bournemouth is not marked.

**What to build**
- One shared treatment, defined once in the design system and applied through one helper (for example `markTeam(teamId)` returning a class), so no screen invents its own:
  - **Followed team:** team name in bold with a small star after it.
  - **Primary team ("My team"):** the same, plus a faint row tint in the app accent (or the team colour when team colours are on).
- Apply it in: Matches rows, competition Matches tab, league tables and table slices, scorers and assists (by the player's team), brackets, goal ticker, big-screen mode, floating scoreboard, search results, insights, what-if, head-to-head, run-in, team and player pages, compare.
- Followed players get the same star in lineups, scorers and assists.
- It must not change row height, and it must work with the zone tint from P3 (the zone stripe stays; the followed tint sits over the zone tint).

**Done when:** following Arsenal makes Arsenal stand out on every screen listed, with no change in row height.

### P5. Table first on competition pages

**What the owner said:** when entering a competition, the table should be the first tab.

**What's there now:** `app/lib/router.js` lines 33 to 42 default a competition route to `matches`, and `tabList` in `app/views/competitions.js` line 122 starts with Matches. (That order came from Claude's notes for G12; the owner is overriding it.)

**What to build**
- Tab order: Table, Matches, Scorers, Assists, then Bracket, Insights, What if.
- Default tab: Table. `#/competition/{slug}` opens the table; Matches moves to `#/competition/{slug}/matches`.
- Competitions with no table (cups, knockout-only): default to Matches, and hide the Table tab if it would be empty.
- Keep old links working: any saved or shared link to a competition's Matches tab must still open Matches.
- Basketball keeps its current behaviour unless the same rule fits.

**Done when:** tapping Premier League from Competitions, from a Matches group title or from search lands on the table.

### P6. My team is broken

Screenshot: `05-my-team.png`.

**What the owner said:** My Team is very corrupted.

**What's wrong:** with no primary team chosen, the page shows the raw text `[object HTMLHeadingElement],[object HTMLUListElement]` and the word `false`, the search box's frame is clipped at the screen edges, and the "Followed teams" list is missing even though the owner follows Arsenal.

**Cause:** `picker()` in `app/views/myteam.js` (lines 145 to 152) calls the browser's own `el.append(...)` with an array and with a boolean:

```js
p.teams.length > 0 && [h('h2', …), h('ul', …)],   // array → "[object …],[object …]"
!p.teams.length && h('p', …)                       // false → "false"
```

`h()` flattens arrays and skips `false`; the native `append` turns both into text. The array is the "Followed teams" block, which is why that list is missing.

**What to build**
- Fix the call (`el.append(...[ … ].flat().filter(Boolean))`, as other views do), or better, add one small helper in `app/views/dom.js` (for example `put(el, ...children)`) that applies `h()`'s rules, and use it for every direct `append` or `replaceChildren` in the views.
- Audit every view for the same mistake. A grep for native `append` and `replaceChildren` calls with `&&`, `?:` or array arguments found only this one unguarded, but check multi-line calls by hand.
- Add a test that renders every view with empty and non-empty preferences and fails if the page text contains `[object`, `false`, `undefined` or `null`.
- Fix the search box frame so it sits inside the page padding.
- **Use the teams already followed** (Claude's suggestion): if exactly one team is followed and no primary team is set, make it the primary team automatically. If several are followed, list them first as one-tap choices.
- After fixing, review the whole hub with a primary team set (next match, last result, table slices, season, head-to-head, run-in, followed players): nobody has seen it working on a phone yet.

**Done when:** My team shows no stray text in any state, the owner's followed team is offered or selected, and the hub renders for Arsenal on a 360 px screen in both languages.

## Also noticed in the screenshots

### N1. Dark crests disappear in dark theme

In `04-table.png` and `06-competition-matches.png` Tottenham's crest is almost invisible on the dark background. The provider already reads ESPN's `logoDark` (`app/providers/espn.js` line 310), but `crest()` in `app/views/dom.js` only uses `logo`. Use the dark variant in dark theme where one exists, carry it through scoreboards and tables as well as team pages, and fall back to `logo`.

### N2. The square icon in the match header is unclear

In `01-match-events.png` the header shows share, a square, search and refresh. The square is the keep-screen-awake "match mode" button (`wakeLockButton`). Nothing tells the user what it does or whether it's on. Give it a recognisable icon (a screen or a sun), a visible on state, and a one-time hint.

### N3. Competition tabs overflow on a phone

`02-assists.png` to `04-table.png` show six tabs, with "What if" running to the screen edge. Make sure the tab row scrolls sideways, shows a fade where more tabs are hidden, and scrolls the active tab into view. P5's new order helps: the most-used tabs come first.

### N4. A schedule row looks highlighted for no reason (check)

In `06-competition-matches.png` the Crystal Palace v Manchester United row has a lighter background. `app/views/schedule.js` adds no class to single rows, so this is probably a touch or hover state that stuck after scrolling. Check on a phone, and limit hover styles to devices that hover (`@media (hover: hover)`). Once P4 lands, the only tinted rows should be followed teams.

### N5. Events order around half time (check)

In `01-match-events.png` the 45'+3' goal is listed above a 45' substitution. That is right if the substitution was made at the break, but confirm events are ordered by ESPN's sequence and period, not by the minute text, so that a 45' event in the second half never sorts above first-half stoppage time by accident.

## Rules for this batch

- Use the ui-ux-pro-max skill and update `design-system/compactsports/MASTER.md` and the tokens for the new icons, zone colours and the followed-team treatment before changing screens.
- Test-first, as before. Every item needs a test that would have caught it.
- Check every change at 360 px width, in light and dark, in English and Hebrew.
- Update README.md where behaviour changes (default competition tab, zones, highlights).
- Log calls and anything unverified in `docs/roadmap-run-log.md` under "Phone review".
