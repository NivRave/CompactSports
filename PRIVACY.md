# Privacy

CompactSports collects nothing about you.

- **No analytics, no trackers, no cookies, no ads, no account.**
- **Your settings and favourites stay on your device**, in the browser's local storage. Clearing the site's data removes them. You can export them to a file you keep (Settings → Move to another device).
- **Who the app talks to:**
  - ESPN, for scores and statistics: `site.api.espn.com`, `site.web.api.espn.com` (player pages), `sports.core.api.espn.com` (player profiles) and `a.espncdn.com` (team crests). Like any website, ESPN sees your IP address and browser when your device fetches this data. CompactSports sends ESPN nothing else.
  - Cloudflare Pages, which hosts the app's files.
  - Only if you turn on push alerts: the relay address you enter. It receives your browser's push subscription and your alert choices (followed team and match ids, competitions, event types, quiet hours, time zone). The relay is run by whoever set it up, normally yourself; the code is in `relay/`.
- The site's Content-Security-Policy (`app/_headers`) technically limits the app to exactly these hosts.

Questions: open an issue on the repository.
