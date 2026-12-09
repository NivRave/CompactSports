# CompactSports — findings from the first deploy

Reviewed: 9 Dec 2026, about 18:10 Asia/Jerusalem (16:10 UTC), before any match of the day had kicked off.
Site: https://compactsports.pages.dev/
How: a real browser on the owner's computer, viewport emulated at 375x812 (mobile), browser locale `en-US`, light theme. ESPN was reachable from that browser.
Spec: `design/compactsports-v1-design.md`.

## Summary

The app loads, every screen renders real ESPN data, and the console is clean. Three things need fixing and two are worth considering. Live (in-play) behaviour has not been tested by anyone yet.

## Fix

### F1. Kickoff times wrap onto two lines on the Matches list

- **Where:** `#/` (Matches), every not-yet-started match.
- **Seen:** the time renders as `07:45 PM`, and in the narrow time column it breaks into `07:45` / `PM`. Each upcoming row is taller than a finished one for no reason.
- **Why it matters:** "compact" is the product's first goal, and this is the most-viewed screen.
- **Expected:** the kickoff time stays on one line at 375 px width.
- **Suggested fix:** format kickoff times as 24-hour `HH:mm` (for example `19:45`) regardless of locale, and add `white-space: nowrap` to the time cell as a guard. If a locale-driven 12-hour format is kept, the column must be wide enough for `10:00 PM`.
- **Also check:** the match page header, which shows `10:00 PM` in large type for an upcoming match. Use the same format there.

### F2. A suspended match shows a bare "Susp" with no score and no time

- **Where:** `#/` on 9 Dec 2026, La Liga, Rayo Vallecano v Athletic Club (`#/match/esp.1/401882849`).
- **Seen:** the row shows only `Susp` in the status column and the two team names. No score, no time.
- **What ESPN returned for this event** (`esp.1` scoreboard, at review time):

  ```json
  {
    "shortName": "ATH @ RAY",
    "date": "2026-12-09T19:00Z",
    "status": {
      "displayClock": "33'",
      "type": {
        "id": "8",
        "name": "STATUS_SUSPENDED",
        "state": "post",
        "completed": false,
        "description": "Suspended",
        "detail": "Suspended",
        "shortDetail": "Susp"
      }
    }
  }
  ```

  Note the combination: `state` is `post` but `completed` is `false`, the clock stopped at 33', and `date` is tonight (presumably the resumption time).
- **Expected:** the row shows the score at the moment of suspension, a readable label ("Suspended 33'"), and the scheduled time from `date` when it is in the future.
- **Suggested fix:** do not derive display from `state` alone. Add an explicit status mapping in the provider from `status.type.name` to the app's own status, covering at least: scheduled, in play, half time, full time, after extra time, after penalties, postponed, suspended, abandoned, cancelled, delayed. Unknown names fall back to `shortDetail` plus whatever score exists. Treat `state: "post"` with `completed: false` as "not finished", never as full time.
- **Test:** add this response as a fixture and assert the normalised status, score and time.

### F3. Lineup position codes wrap

- **Where:** match page, Lineups tab (seen on `#/match/uefa.champions/401915290/lineups`).
- **Seen:** position codes such as `CD-L` and `CD-R` break onto two lines in the right-hand column; shorter codes (`G`, `LB`, `CM`) are fine.
- **Expected:** one line per player row.
- **Suggested fix:** `white-space: nowrap` and a fixed minimum width on the position cell, or map ESPN's codes to shorter ones (`CD-L` and `CD-R` to `CB`).

## Consider

### C1. Team crests on the Matches list

The match page shows crests; the Matches list is text only. Small crests (16 to 20 px) beside each team name would make the list faster to scan. Keep the abbreviation fallback from the spec, and lazy-load the images.

### C2. Qualification zones in the Champions League table

The league-phase table has 36 rows. A subtle marker for places 1 to 8 (round of 16) and 9 to 24 (play-off) would make it readable. Same idea applies to the Europa League and Conference League tables. The zones can live in `config.js` per competition.

## Verified working (do not regress)

- Matches list for today and for 8 Dec 2026 (`#/matches/20261208`), grouped by competition; competitions with no matches are hidden.
- Final scores and per-team red-card markers on 8 Dec matched ESPN's raw `details` (Villarreal 1, Sabah 1; AEK Athens 1, Galatasaray 1; no others).
- Match page for a finished match (`#/match/uefa.champions/401915290`, Viking 3-2 Feyenoord): header with crests and score; two-sided event timeline with goals, assists, cards and substitutions; lineups with formation, shirt numbers and on/off markers; eleven stat rows with bars.
- Match page for an upcoming match: header and "No events yet."
- Competitions list with all eight competitions; Champions League table loads and has the same shape as a domestic table. This closes the open question in the spec about UEFA league-phase tables.
- Crests load from `a.espncdn.com`.
- Manifest is linked and a service worker controls the page.
- Scoreboard responses are cached in `localStorage` under `cs1:sb:{slug}:{yyyymmdd}`.
- No console errors or warnings.

## Not tested

- **Anything in play.** No match was live. Unverified: the live `status.type.state` value, the running clock, the 30-second refresh, live-first ordering, half time, and how far ESPN lags behind the broadcast. First chance: 9 Dec 2026 from 17:45 UTC (Champions League).
- Dark theme.
- Desktop and tablet layouts.
- Scorers and Assists tabs.
- Tables for the other seven competitions.
- Behaviour when ESPN is unreachable (cached data with its age, retry).
- Installing to the home screen on a real phone, and offline start.
- A day with matches in several competitions at once.

## Suggested live-test checklist

Run during a live match, from a real phone, and save one scoreboard and one summary response as fixtures while a match is in play.

1. Live matches sort above scheduled and finished ones.
2. The clock advances without a manual refresh, and the row shows the minute.
3. A goal appears within about a minute of the broadcast; note the measured delay.
4. Half time and full time show as such.
5. Refresh stops when the tab is hidden and resumes when it returns.
6. The match page's Events, Lineups and Stats update while open.
