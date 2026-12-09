# Roadmap 2, step 5: G2, G3, G4

- **G2 spoiler-free** (`prefs.spoilers`: off, my teams, all matches; Settings → Display):
  - A hidden match shows "•" for both scores, no bold winner and no red-card mark, wherever match rows appear: Matches, the competition schedule, team pages and the hub.
  - Its page shows "• – •" and a "Show score" button in place of the tabs' content. Revealing lasts for this visit.
  - Hidden matches raise no in-app alert, don't put their score in the tab title, show "• – •" in the floating scoreboard, are left out of the goal ticker (with a count of how many are hidden) and show "• – •" on the big screen.
  - The "While you were away" strip is skipped while the mode is on. Tables, form chips and season summaries are not hidden.
- **G3 goal ticker** (`#/ticker`, a button on the Matches screen):
  - Every goal and red card of today's matches in the shown competitions, newest first by estimated clock time (kick-off plus the minute, plus 15 minutes after 45'), each with the match's current score.
  - At 1024 px and wider, the live matches also appear side by side as cards with their events.
  - It polls the same day scoreboards as Matches, through a shared `fetchDay`.
- **G4 big screen** (`#/big`, from the ticker):
  - One match at a time, large: crests, score, status and the last four events.
  - It cycles through live matches every 10 seconds; with none live, the next to start, then today's results.
  - Arrow keys step through the matches (mirrored in Hebrew), a button goes full screen, and the screen is kept awake while showing.
