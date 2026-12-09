# CompactSports — roadmap 2: "My team" and more

Date: 9 Dec 2026, evening. Written for the owner and for Claude Code.
Status: suggestions. Nothing here is decided until the owner picks it.
Follows `research/2026-12-09-feature-roadmap.md` (all of Tiers A to E built, except E1 and D0).

## Status (Roadmap 2 run, 9 Dec 2026)

Updated by the unattended run; details, calls and the owner's checklist are in `docs/roadmap-run-log.md` under "Roadmap 2" and "Roadmap 2 summary". Every item is done except where marked.

| Item | Status |
|---|---|
| X1 coach line | done |
| X2 update bar | done |
| G12 competition schedule | done |
| T2 primary team | done |
| T1 My team hub | done |
| T7 table around us | done |
| T4 season at a glance | done |
| G1 search | done |
| T16 first-run picker | done |
| T3 team colours | done |
| T5 team season stats | partly done (no league ranks: ESPN gives none) |
| T6 squad leaders | done |
| T11 while you were away | done |
| T9 head-to-head | done |
| T8 run-in | done |
| T10 results that matter | done |
| T12 season archive | done |
| T13 follow players | done |
| T14 more team alerts | done (relay side built and tested, not deployed) |
| T15 recap card | done |
| G2 spoiler-free mode | done |
| G3 goal ticker | done |
| G4 big-screen mode | done |
| G5 chance quality | done |
| G6 replay scrubber | done |
| G11 morning digest | done (relay side built and tested, not deployed) |
| G7 league insights | done |
| G8 what-if table | done |
| G9 compare | done |
| G10 desktop layout | done |

## What I looked at

- The repo at commit `22ca44e` and `docs/roadmap-run-log.md`.
- The live site in a real browser on the owner's computer at about 20:50 Asia/Jerusalem, while two Champions League matches were in play.
- ESPN endpoints called from that browser. Everything under "Data verified" was seen in a live response, for one team (Arsenal, id 359) unless stated.

## Where favourites stand today

- A Follow button on team pages and match pages.
- A followed team's match moves into a pinned "My matches" group, only on days that team plays.
- A team page with league position (only for the competition it was opened from), last-five form, fixtures and results across competitions, squad, and a calendar download.
- In-app and push alerts can be limited to followed teams.

What's missing is a home for your team. On a day without a match, following a team changes nothing on screen.

## Fix first (seen on the live site)

| # | Problem | Detail | Suggested fix |
|---|---|---|---|
| X1 | **Wrong coach on squad pages** | Arsenal's squad page shows "Coach Arsene Wenger". ESPN's roster `coach` field is stale. | Remove the coach line. Don't show a field that can't be trusted. |
| X2 | **A new version only appears on the second open** | After today's deploys, the first load in a browser that had visited earlier showed the old app (no Settings, no team links). A reload brought the new one. Installed users will hit this after every release. | When a new service worker is ready, show a small "Updated — tap to refresh" bar, or reload automatically if the app has just been opened. |

## Part 1 — My team

| # | Feature | Why | Effort | Data |
|---|---|---|---|---|
| T1 | **My team hub.** A third tab (or a card pinned above Matches) for one primary team: next match with countdown, last result, position in every competition it plays in, form, top scorer. | Gives the app a reason to open on days with no match. The centre of everything below. | M | Team schedule, standings |
| T2 | **Primary team and followed teams.** One team is "mine" (hub, colours, default alerts); others are "also following". | Today all followed teams are equal, so the app can't decide what to put first. | S | Device only |
| T3 | **Team colours.** Tint the accent with the primary team's colour, with a contrast check and an off switch; crest in the header. | Small, and it makes the app feel like yours. | S | `team.color`, `alternateColor`, `logoDark` |
| T4 | **Season at a glance.** Played, won, drawn, lost; home and away split; goals for and against; clean sheets; current streaks; biggest win. | A team page today is a list of matches with no summary. | M | Computed from the schedule |
| T5 | **Team season stats.** Possession, shots, passing and defensive numbers for the season, with the league rank where it can be worked out. | 112 season stats per team are available and unused. | M | Core API team statistics |
| T6 | **Squad leaders.** Top scorers, assists, cards and appearances inside the squad; sortable squad list. | The squad tab is a plain list. | S-M | Roster `statistics` |
| T7 | **The table around us.** A five-row slice of each table around the team, with the gap to the next zone above and below. | Answers "where do we stand" without scrolling a 20 or 36-row table. | S | Standings and zone notes |
| T8 | **Run-in.** The next five fixtures with each opponent's position and form. | A quick read on how hard the coming weeks are. | M | Schedule plus standings |
| T9 | **Head-to-head with the next opponent.** Past meetings and the overall record. | ESPN's own head-to-head list was empty; past seasons' schedules fill the gap. | M | Schedule `?season=` for earlier years |
| T10 | **Results that matter to you.** On matchday, mark the matches of teams within three points of yours in the table. | Fans watch rivals' scores as closely as their own. | M | Standings plus scoreboard |
| T11 | **While you were away.** On opening, a short strip of your teams' results since the last visit. | Replaces scrolling back through days. | S | Schedule, last-visit time on the device |
| T12 | **Season archive.** Earlier seasons' results for the team. | Cheap once T9 fetches past seasons. | S | Schedule `?season=` |
| T13 | **Follow players.** Star a player; highlight them in lineups; show their season tally on the hub; alert when they score. | The natural next level after teams. | M | Player overview, match events |
| T14 | **More team alerts.** Lineups announced, kickoff time changed, one hour to kickoff. | Kickoff changes are common and easy to miss. Time changes can be detected in the app by comparing saved fixtures; the others need the relay. | M | Schedule diff; relay |
| T15 | **Post-match recap card.** After full time, an auto-built summary for your team's match: score, scorers, key stats, small shot map; shareable. | Builds on the share card that already exists. | S-M | Match summary |
| T16 | **First-run team picker.** On first open, "Pick your team" with search, which sets up the hub. | Without it most users never find Follow. | S | Needs G1 |

## Part 2 — More features

| # | Feature | Why | Effort | Data |
|---|---|---|---|---|
| G1 | **Search.** Teams, players and competitions from one box. | With 220 competitions available, browsing isn't enough. | M | ESPN search endpoint |
| G2 | **Spoiler-free mode.** Hide scores until tapped, globally or for followed teams only. | For anyone watching a match later. Rare in score apps and cheap to build. | S | Device only |
| G3 | **Goal ticker.** One live feed of goals and red cards across every match in play; on desktop, a multi-column view. | The "conference" experience on a busy night. | M | Scoreboards already polled |
| G4 | **Big-screen mode.** A fullscreen scoreboard that rotates through live matches, for a second monitor or TV. | Complements the floating window. | S-M | Same |
| G5 | **Chance quality.** The app's own estimate of how good each shot was, from distance and angle, summed per team. Labelled experimental, like momentum. | The closest free substitute for xG. Must be clearly marked as CompactSports' own estimate. | M | Shot coordinates |
| G6 | **Match replay scrubber.** Drag a minute slider; events, momentum and shot map show the match up to that point. | Makes the existing charts tell the story of the match. | M | Match summary |
| G7 | **League insights.** Form column, home and away tables, discipline table, clean sheets. | Fills the gap left in the tables work: ESPN's standings carry no form, but results do. | M | Computed from results |
| G8 | **What-if table.** Enter results for upcoming matches and watch the table change. | Fun late in a season; no server needed. | M | Standings, fixtures |
| G9 | **Compare.** Two teams or two players side by side. | Uses data already fetched for team and player pages. | S-M | T5, player overview |
| G10 | **Desktop layout.** Two panes (list and match) and keyboard shortcuts. | The app is phone-shaped on a wide screen. | M | None |
| G11 | **Morning digest.** One push on matchday listing your teams' fixtures. | The only alert most people want before kickoff. Needs the relay. | S | Relay |
| G12 | **Competition schedule.** A "Matches" tab on every competition page: all fixtures and results, grouped by day, opening at the current round, with previous and next month. **Requested by the owner: build it.** | A competition page has tables and scorers but no way to see its fixtures. | M | Monthly scoreboard |

### Notes for G12

- **One call per month.** `{slug}/scoreboard?dates=YYYYMM` returns the whole month in the normal scoreboard shape, so the existing parser applies.
- **Don't store the raw response.** A month is about 600 KB; a few months across several competitions would overflow the browser's storage. Cache only the normalised rows.
- **Cache by age.** Past months for a day or more, the current month for five minutes, future months for an hour.
- **Don't poll the month.** For matches in play, take live scores from the day scoreboard the app already polls, and patch them into the list.
- **Open at the right place.** Calling the scoreboard with no date returns the next match day (`day.date`); scroll there. Domestic leagues list every match day in `leagues[0].calendar`; UEFA competitions list rounds with start and end dates, which can head the groups.
- **Tab order.** Put "Matches" first on the competition page, before Table.
- **Rows.** Reuse the Matches screen's row, so times, live state, abandoned and postponed matches behave the same.

## Part 3 — Left over from roadmap 1

These need the owner, not more code:

1. **Deploy the push relay** (`relay/README.md`). Until then push alerts don't work.
2. **Run the D0 spike** to learn whether a Cloudflare Worker can reach ESPN.
3. **Test on real phones.** The run log lists what was never checked on a device: push on iPhone, the share sheet, calendar import, wake lock, install prompts, Safari and Firefox rendering.
4. **Review the Hebrew wording** in `app/i18n/he.js`.
5. **Second data source.** No free provider's terms fit; decide whether a paid one is worth it.
6. **Make the repository public**, if the open-source launch should go ahead.

## Data verified on 9 Dec 2026

Paths are relative to `https://site.api.espn.com/apis/site/v2/sports/soccer/` unless a full URL is given.

| Data | Where | Notes |
|---|---|---|
| Past seasons for a team | `{slug}/teams/{id}/schedule?season=2025` | 38 league matches for 2025; `?season=2018` also returned 38. |
| Team colours and summaries | any team schedule → `team` | `color` ("e20520"), `logoDark`, `recordSummary` ("9-4-1"), `standingSummary` ("1st in English Premier League"). |
| Player season stats in the squad | `{slug}/teams/{id}/roster` → `athletes[].statistics.splits.categories` | 24 of 33 players had stats. Groups: general (fouls, cards, own goals, appearances, sub appearances), offensive (assists, offsides, shots on target, shots, goals), goalkeeping (saves, shots faced, goals conceded). |
| Team season stats | `https://sports.core.api.espn.com/v2/sports/soccer/leagues/{slug}/seasons/{year}/types/1/teams/{id}/statistics` | 112 stats in four groups: defensive 11, general 33, goalkeeping 21, offensive 47. |
| Team record | same path ending `/record` | One "overall" record with stats. |
| Search | `https://site.web.api.espn.com/apis/common/v3/search?query={text}&limit=5` | Returns teams with id, league slug, colours and logos. Players and leagues not checked. |
| A competition's month | `{slug}/scoreboard?dates=YYYYMM` | 60 Premier League matches for December 2026, 1 to 30 Dec, about 600 KB. Same shape as the daily scoreboard. |
| Next match day | `{slug}/scoreboard` with no date | Returned 12 Dec 2026 (`day.date`) with that day's 4 matches. |
| Competition calendar | scoreboard → `leagues[0].calendar`, `calendarType` | Premier League: `"day"`, 83 match days. Champions League: `"list"` of rounds (League Phase, Knockout Round Playoffs, Rd of 16, ...) each with `startDate` and `endDate`. |

Not usable:

- Roster `coach` is wrong (see X1).
- Squad `injuries` were empty for every team the build checked.
- `{slug}/teams/{id}/statistics` on the site API returned no results; use the core API path above.
- `{slug}/transactions` returned nothing.
- `?dates=YYYY` stops at 100 matches (it returned 1 Jan to 4 Mar only), and day ranges (`?dates=A-B`) return HTTP 400. Use months.
- The core API's event list returns links only, one per match, so it would need a request per match.

Check before building: the core and search hosts must be in `connect-src` in `app/_headers` (the player pages may already have added them).

## Not recommended

- **Coach, injuries, transfers.** The free data is wrong or empty.
- **Player or team "ratings".** A made-up score presented as fact. Chance quality (G5) is as far as estimates should go, and it must stay labelled.
- **Fan chat, comments, polls.** Moderation with no backend.
- **Per-screen usage tracking** to decide what to build. Ask users instead.

## Suggested order

1. **X1 and X2.** Small fixes to what's live. **G12 competition schedule**, which the owner asked for.
2. **T2, T1, T7, T4.** Primary team, the hub, the table slice and the season summary. Together they are "My team".
3. **G1 and T16.** Search and the first-run picker, so new users get a hub too.
4. **T3, T5, T6, T11.** Colours, team season stats, squad leaders, catch-up strip.
5. **G2, G3 and G4.** Spoiler-free mode, the goal ticker and big-screen mode.
6. **T9, T8, T10, T12.** Head-to-head, run-in, rivals, archive.
7. **T13, T14, T15.** Players, extra alerts, recap card.
8. **G5 to G11**, as interest dictates.
