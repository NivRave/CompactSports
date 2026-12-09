# Roadmap 2, step 7: T13, T14, T15

- **T13 follow players:**
  - A star on player pages adds the player to `prefs.players` (`id`, `name`, `slug`).
  - Followed players are marked in match lineups ("Following" in the list, a ring on the pitch).
  - My team lists up to five of them, with goals, assists and appearances in their current competition.
  - Their goals raise an in-app alert even when their team isn't followed. The push filter carries their names (goal events name the scorer and carry no id), and the relay alerts on their goals too.
- **T14 more team alerts:**
  - **In the app:** once per open, followed teams' fixtures (first five teams) are compared with the kick-off times saved on the device (`csp:kickoffs`), and each change shows a notice.
  - **On the relay** (not deployed), three new push events:
    - "Lineups announced": a summary per followed team's match within 75 minutes of kick-off, at most 10 per poll, until both lineups exist; sent once.
    - "One hour to kick-off": 55 to 65 minutes before, sent once.
    - "Kick-off time changed": a match's time differs from the last poll; today's matches only.
  - Defaults: lineups on, one hour off, moved on.
- **T15 recap:** a finished match (FT, AET or pens) involving a followed team opens its Events tab with a recap: scorers per side, possession, shots, shots on target and corners, and a small shot map. "Share recap" draws the existing share card taller, with the scorers and stats.
