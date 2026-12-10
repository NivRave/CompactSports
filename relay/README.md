# CompactSports push relay

A closed web app can't watch scores, so push alerts need something that does: this relay. It runs on a machine you own, polls ESPN from your home connection (ESPN refuses most cloud and datacenter traffic), and sends Web Push to the phones and browsers that subscribed. No dependencies: Node 20 or newer is enough.

What it stores: each subscriber's push subscription (an address at Apple's, Google's or Mozilla's push service plus encryption keys) and their filter (followed team and match ids, competitions, event types, quiet hours, time zone). Nothing else is saved. In memory only, for up to a day, it also counts new subscriptions per IP address (see "How it behaves").

## Set up (once)

1. **Keys.** From the repository root:
   ```sh
   node relay/keys.mjs
   ```
   This writes `relay/.env` with a new VAPID key pair. Open it and set `VAPID_SUBJECT` to your contact address (`mailto:…`); push services use it to reach you about problems. `relay/.env` is git-ignored. Never commit it, and keep it: new keys invalidate every subscription.
2. **Run it.**
   ```sh
   node relay/relay.mjs
   ```
   It listens on `127.0.0.1:8787`. Keep it running (a terminal, a login item, or a service manager such as `pm2`, `systemd` or Task Scheduler).
3. **Give it a public HTTPS address.** Phones must reach it. The simplest free option is a Cloudflare Tunnel from the same machine:
   ```sh
   cloudflared tunnel --url http://127.0.0.1:8787
   ```
   That prints a temporary `https://….trycloudflare.com` address; for an address that doesn't change, create a named tunnel in your Cloudflare account and route a hostname you own to it.
4. **Allow the app to call it.** Add the relay's address to `connect-src` in `app/_headers`, for example:
   ```
   connect-src 'self' https://site.api.espn.com https://site.web.api.espn.com https://sports.core.api.espn.com https://relay.example.com;
   ```
   Push the change so Cloudflare Pages deploys it.
5. **Subscribe.** In the app: Settings → Push alerts → enter the relay address → Enable. On iPhone and iPad, install the app to the Home Screen first; Apple only allows push for installed web apps.

Check it with `https://<your relay>/health`, which returns the number of subscribers.

## How it behaves

- Polls today's scoreboards for the competitions its subscribers watch: every 30 seconds while a watched match is live or kicks off within 15 minutes, every 5 minutes otherwise, not at all with no subscribers. Polls are jittered.
- Sends kick-off, goal, red card, half time and full time, each only to subscribers whose filter asks for it (followed team or match, competition not muted, event type on, outside their quiet hours). Goals by followed players are sent too; the filter carries their names, because ESPN's goal events name the scorer and carry no id.
- Before kick-off it sends:
  - **Lineups announced**, once. It fetches the match summary for followed teams' matches within 75 minutes of kick-off, at most 10 per poll, until both lineups are there.
  - **One hour to kick-off**, once, 55 to 65 minutes before.
  - **Kick-off time changed**, when a match's time differs from the last poll (today's matches only). The time is shown in the subscriber's time zone.
- **Morning digest:** once per local day, between 9:00 and noon in the subscriber's time zone and outside quiet hours, one push lists today's fixtures of their teams. It only covers competitions the subscriber shows.
- Uses the app's own parser and change detection (`app/providers/espn.js`, `app/lib/alerts.js`, `app/lib/push.js`), so the relay and the app agree.
- Drops subscriptions the push service reports as gone (HTTP 404 or 410).
- Accepts browser requests only from `APP_ORIGIN` (default `https://compactsports.pages.dev`). That stops other websites, not other programs: anyone who knows the address can call it. So the relay only sends to the real push services (Google, Mozilla, Apple, Microsoft), validates every competition id, keeps at most 1,000 subscribers and 60 competitions, and gives each push 10 seconds. Each IP address can add at most 10 new subscriptions a day (HTTP 429 after that); updating an existing subscription's filter doesn't count. The address is taken from Cloudflare's `CF-Connecting-IP` header, which the Cloudflare Tunnel sets. Don't expose the relay any other way: without Cloudflare in front, a caller could fake that header and get around the limit.

## D0 spike: could a Cloudflare Worker do this instead?

ESPN may refuse Cloudflare's network. To find out in five minutes, in the Cloudflare dashboard: Workers & Pages → Create → Worker → "Hello World" → Deploy, then Edit code, paste `relay/spike/worker.js`, Deploy, and open the Worker's URL.

- "ESPN reachable": a scheduled Worker could replace the home relay (the logic in `relay.mjs` is platform-neutral; it would need a Workers adapter, KV for subscriptions, and a cron trigger). Note the free plan's 10 ms CPU limit per run is tight for push encryption.
- "ESPN blocked": keep the home relay.

Delete the spike Worker afterwards.
