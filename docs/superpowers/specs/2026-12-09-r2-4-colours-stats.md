# Roadmap 2, step 4: T3, T5, T6, T11

- **T3 team colours** (`prefs.teamColours`, on by default, a switch under Display):
  - The primary team's colour, then its alternate, becomes `--color-primary` when it is at least 4.5:1 against the current theme's bg, surface and surface-alt, and under on-primary text. Otherwise the default accent stays.
  - The check runs per theme, again when the theme changes.
  - The primary team's crest replaces the shield on the My team tab (not when data saver is on).
  - Colours are stored with the followed team and refreshed by the hub.
- **T5 team season stats:** a Stats tab on team pages, built from the core API team statistics for the competition the page was opened from, or the team's league.
  - Four groups: attack, passing, defence, discipline.
  - Counts show a total and a per-match figure; percentages show as %.
  - ESPN's draws, save % and ratings are wrong or empty, so they are left out. There are no league ranks: ESPN gives none, and working them out would take a request per team.
- **T6 squad leaders:** the Squad tab leads with the top player in goals, assists, appearances and yellow cards. A sort switch (Position, Goals, Assists, Apps, Cards) turns the list into one ranked list showing the value.
- **T11 while you were away:**
  - When the app was last hidden is stored on the device (`csp:lastSeen`).
  - On the first Matches render of an open, followed teams' finished results since then appear in a one-line-per-match strip under the day bar. A match in progress at the time counts; the strip shows at most 3 results, covering the first 5 followed teams, and can be dismissed.
