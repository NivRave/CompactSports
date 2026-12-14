# Privacy

CompactSports collects nothing about you.

- **No analytics, no trackers, no cookies, no ads, no account.**
- **Your settings and favourites stay on your device**, in the browser's local storage. Clearing the site's data removes them. You can export them to a file you keep (Settings → Move to another device).
- **Who the app talks to:**
  - ESPN, for scores and statistics: `site.api.espn.com`, `site.web.api.espn.com` (player pages), `sports.core.api.espn.com` (player profiles) and `a.espncdn.com` (team crests). Like any website, ESPN sees your IP address and browser when your device fetches this data. CompactSports sends ESPN nothing else.
  - FIFA, only while the Israeli Premier League or one of its clubs is shown (on Matches, the league's and clubs' pages, My team, or in search results, which find the clubs on the device but show their crests from FIFA): `api.fifa.com` for its fixtures, table, matches and club crests. FIFA sees your IP address and browser like any website; CompactSports sends FIFA nothing else. The league is shown by default when the app is in Hebrew or the device's time zone is Israel's; otherwise only if you add it.
  - Cloudflare Pages, which hosts the app's files.
  - Only if you turn on push alerts: the relay address you enter. It receives your browser's push subscription and your alert choices (followed team and match ids, competitions, event types, quiet hours, time zone). The relay is run by whoever set it up, normally yourself; the code is in `relay/`.
- The site's Content-Security-Policy (`app/_headers`) technically limits the app to exactly these hosts.
- **Reporting a problem** (Settings → Report a problem) opens a draft in your own mail app, or a GitHub issue form if you choose that instead (GitHub's own privacy terms apply there, and an issue is public). You see all of it and can change it before sending, and the app sends nothing itself. The details it adds hold no names of the teams, players or competitions you follow, no relay address and no push subscription: only the page, app version, device, a few settings and counts.

Questions: use Report a problem in the app.
