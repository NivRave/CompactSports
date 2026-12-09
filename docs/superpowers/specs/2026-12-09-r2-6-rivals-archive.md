# Roadmap 2, step 6: T9, T8, T10, T12

- **T9 head-to-head (hub):**
  - The record against the next opponent over this season and the two before it, all competitions, friendlies left out: meetings, W-D-L from my team's side, goals, and the last five meetings.
  - Past seasons come from `all/teams/{id}/schedule?season={year}`, cached a day as parsed rows.
  - With no meetings, the hub says so.
- **T8 run-in (hub):** the next five fixtures, each with the opponent's table position in that competition (from the tables the hub already loads) and its last five results (from its own schedule, cached an hour).
- **T10 rivals (Matches screen):**
  - My team's league (stored with the team when the hub loads) gives a table.
  - Teams within three points of mine carry a small "Rival" tag on their row.
  - Only on the Matches screen, and nothing without a primary team.
- **T12 season archive (team page "Seasons" tab):** a season picker with the last eight seasons. The chosen season shows its summary (friendlies left out) and every finished match, newest first.
