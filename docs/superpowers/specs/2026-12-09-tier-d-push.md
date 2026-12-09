# Tier D — Push alerts (spec)

Source: `research/2026-12-09-feature-roadmap.md`, Tier D, and the owner's decisions for the unattended run.

## D0 spike
Whether a Cloudflare Worker can fetch ESPN's scoreboard decides between a scheduled Worker and a relay on the owner's machine. Running the spike needs a deployed Worker, and creating cloud resources is outside this run's limits, so the spike is written (`relay/spike/`) for the owner to run in a few minutes. Until its answer is known, the relay that is certain to work is built: a script on the owner's own machine, polling ESPN from a residential connection exactly like the app does.

## Relay (`relay/`, Node 20+, no dependencies)
- Polls today's scoreboards of the competitions its subscribers watch: every 30 s while a watched match is live or kicks off within 15 minutes, every 5 minutes otherwise, nothing while there are no subscribers.
- Detects kick-off, goals, red cards, half time and full time with the app's own `detectChanges`, and parses with the app's own `providers/espn.js` (one parser, shared).
- Sends Web Push (VAPID, aes128gcm; RFC 8291/8292) using Node's built-in crypto. Subscriptions whose push service answers 404 or 410 are removed.
- HTTP: `GET /vapid-public-key`, `POST /subscribe` ({subscription, filter}), `POST /unsubscribe` ({endpoint}), `GET /health`. CORS limited to the app's origin. Subscriptions are kept in a local JSON file; the VAPID keys live in a git-ignored `.env`. Nothing secret is committed.

## D1 alert controls (client)
- Settings → Push alerts: relay address, Enable/Disable, event types (kick-off, goals, red cards, half time, full time), per-competition mute, quiet hours.
- A bell on each match page follows that one match.
- The filter (followed teams, followed matches, shown competitions, muted competitions, event types, quiet hours, time zone) is stored on the device and re-sent to the relay whenever it changes, so it survives app updates and reinstalls of the service worker.

## D2 app badge
While the app is open, the icon badge shows the number of live matches involving followed teams (`setAppBadge`), cleared when none. Push messages carry the same count so the service worker can set it while the app is closed.

## Guardrails
Push is opt-in. The only data sent to the relay is the push subscription and the filter (team and competition ids, event types, quiet hours, time zone). The relay's address must be added to `connect-src` in `app/_headers` by the owner, since it is not known in advance.
