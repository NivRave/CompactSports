# Tier D Implementation Plan

> Executed inline (superpowers:executing-plans) during the unattended roadmap run.

**Spec:** `docs/superpowers/specs/2026-12-09-tier-d-push.md`

- `app/lib/alerts.js`: `detectChanges` also reports `half-time`. Test.
- `app/lib/push.js` (pure, shared by app and relay): `buildFilter(prefs, comps)`, `shouldNotify(change, filter, now)` (followed team or match, competition not muted, event type on, outside quiet hours in the subscriber's time zone), `pushPayload(change, liveCount)`. Tests.
- `relay/webpush.mjs`: `vapidHeaders(endpoint, keys, subject, now)`, `encrypt(subscription, payload)`, `sendPush(...)`. Tests: JWT verifies with the public key and has the right audience; an independent RFC 8291 decryption in the test recovers the payload.
- `relay/relay.mjs`: `createRelay({store, vapid, fetchScoreboard, send, now})` → `{handle, tick, nextDelay}`; CLI wrapper. Tests: subscribe/unsubscribe/key endpoints, CORS, a goal reaches only the matching subscriber, 410 removes the subscription, polling cadence.
- `relay/keys.mjs`, `relay/README.md` (deploy guide), `relay/spike/` (D0).
- Client: prefs fields, Settings "Push alerts", match bell, service worker `push` and `notificationclick`, badge. Browser check of the settings UI and the service worker handler with a simulated push.
