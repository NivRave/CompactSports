# Tier C — App feel (spec)

Source: `research/2026-12-09-feature-roadmap.md`, Tier C. Approved by the owner as the design. Built in steps 4 (C1, C5), 6 (C2, C3, C4, C7) and 9 (C6).

## C1 Live alerts while open
- While the app is open and visible, each refresh compares scores and red cards with the previous refresh. A change in a match the user cares about shows a toast ("Goal · Arsenal 2–1 Real Madrid · 67'"), which opens the match when tapped. Kickoff and full time also toast for followed teams.
- Which matches: followed teams' matches (default), every match on screen, or none (Settings). The match page always alerts for its own match.
- Optional sound (a short tone generated in the browser, off by default) and vibration (on by default where supported).
- The live score goes into the tab title on the match page, and on the Matches screen when a followed team is live.
- Match mode: a top-bar button on a live match page keeps the screen awake (Screen Wake Lock), released when leaving the page.
- First load never alerts; only changes seen between two refreshes do.

## C5 Install guidance and shortcuts
- On iPhone and iPad Safari outside the installed app, a one-time hint explains Share → Add to Home Screen, dismissed for good. It floats over the content and adds nothing to the Matches list.
- Where the browser offers installation (`beforeinstallprompt`), Settings shows an Install button. Settings also explains installation on iPhone.
- App-icon shortcuts in the manifest: Matches, Competitions, Settings.

## C2 floating scoreboard, C3 share card, C4 add to calendar, C7 export/import (step 6); C6 languages (step 9)
Specified in their steps' plans; see the roadmap for scope.

## Guardrails
Alerts never fire for data loaded the first time; nothing is sent anywhere; preferences stay on the device.
