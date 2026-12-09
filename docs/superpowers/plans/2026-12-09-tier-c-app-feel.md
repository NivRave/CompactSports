# Tier C Implementation Plan

> Executed inline (superpowers:executing-plans) during the unattended roadmap run.

**Spec:** `docs/superpowers/specs/2026-12-09-tier-c-app-feel.md`

## Step 4
### C1
- `app/lib/alerts.js` (pure): `detectChanges(prev: Map, matches) → {changes, next}`; change kinds `goal`, `red`, `kickoff`, `full-time` with the side and new score. Tests: baseline produces nothing; a goal, a red card, kickoff and full time are detected; a score correction downwards is reported as `goal` only when it increases.
- `app/views/alerts.js`: toast, tone, vibration, wanted-match filter; `liveTitle(match)`.
- Prefs: `alerts` (`followed`|`all`|`off`), `sound` (false), `vibrate` (true). Tests in `tests/prefs.test.js`.
- Wake lock button on live match pages when `navigator.wakeLock` exists.
### C5
- Prefs: `hintSeen`. `installHint(ua, standalone)` pure helper (tested): true only for iOS Safari outside standalone.
- Manifest shortcuts; Settings "Install" section with `beforeinstallprompt` button.

## Step 6
C2 (Document Picture-in-Picture), C3 (canvas card + Web Share), C4 (`.ics` builder, tested), C7 (export/import JSON, tested).

## Step 9
C6 (English and Hebrew strings, right-to-left layout).

## Verification
`npm test`; fixtures harness with a simulated score change; deploy check.
