# Roadmap 2, step 1: X1, X2, G12

Source: `research/2026-12-09-roadmap-2-my-team.md` (approved as the design).

- **X1:** the squad page no longer shows a coach. `parseRoster` drops the field, so nothing can show it.
- **X2:** when the service worker's background refresh finds that an app file changed, it waits for every pending cache write and then tells open pages. A page opened in the last 10 seconds without a tap or key press reloads by itself; otherwise it shows a bar, "Updated · Tap to refresh". Detection compares `ETag`, then `Last-Modified`, then `Content-Length`; with none of them, nothing is announced, which is today's behaviour.
- **G12:** each competition page gets a **Matches** tab, first and default.
  - It shows one month (`?dates=YYYYMM`), grouped by local day, using the Matches screen's rows.
  - It opens at the month of the next match day (`day.date` from the dateless scoreboard) and scrolls to today or the next match day. Previous and next month buttons are available.
  - UEFA round names from `leagues[0].calendar` head the first day of each round.
  - Only the parsed rows are cached, never the raw month. Cache lifetimes: past months a day, the current month five minutes, future months an hour.
  - Live scores come from the day scoreboard (`sb:{slug}:{today}`), which this tab polls only while a match is in play or about to start. The month is never polled.
  - Deep link: `#/competition/{slug}/matches/{YYYYMM}`.
  - NBA gets the same tab next to its conference tables.
- **Degrades:** if the month can't load, the tab shows "Can't reach ESPN right now." with Retry. A month with no matches says so and keeps the month buttons.
