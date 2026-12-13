Batch: make the public repo and the README ready for visitors.

The repository went public on 13 Dec 2026. Do items L1 to L8 in order on a
branch `launch/l1-l8`, one commit each, and merge to `master` once `npm test`
and `npm run check-layout` both pass, as in the earlier batches. Use the
superpowers workflow as before: save this as the spec in
`docs/superpowers/specs/2026-12-13-public-repo.md` and the plan in
`docs/superpowers/plans/`. Don't stop for approval between items. Log calls
and anything unverified in `docs/roadmap-run-log.md` under
"Public repo (13 Dec)".

## L1. Switch GitHub on
- `app/config.js`: set `CONTACT.issues` to `true` and fix the comment above it.
- `tests/report.test.js` line 12 asserts it is `false` ("the repository is
  private"). Change the test first.
- `app/views/about.js` line 20: fix the stale comment.
- Check in English and Hebrew that About and Settings now show the source
  link and the report page shows "Open a GitHub issue".
- Check that `template=` and the field ids in the generated issue links match
  the files in `.github/ISSUE_TEMPLATE/`. You can't sign in to GitHub, so the
  prefilled form itself stays unverified: say so in the README and the log.

## L2. Stale "private repository" wording
Rewrite to the present state: `README.md` lines 11 and 32, `PRIVACY.md`
line 12, `CONTRIBUTING.md` line 31. Leave `design/`, `research/`, `review/`
and earlier run-log entries alone. They are history.

## L3. README screenshots
- The README has no image. `npm run check-layout` already saves 720 x 1600
  shots from saved ESPN data in `layout-shots/` (git-ignored). Use those.
- Do NOT use `review/screenshots/`: they are bug reports from the owner's
  phone and show its status bar.
- Pick four in one theme: Matches with live scores, a league table, a match
  page (events or shot map), My team with a team picked. Add one in Hebrew.
  If the layout check has no suitable screen, add a route for it.
- Look at each one before using it: no `[object`, no empty state, no broken
  image. If crests are blank because the check runs offline, decide whether
  to allow `a.espncdn.com` for this capture, and log which you chose.
- Save to `docs/screenshots/` with plain names, each under 150 KB.

## L4. Link previews (Open Graph)
`app/index.html` has no Open Graph tags, so shared links show no image.
- Test first: index.html has `og:type`, `og:site_name`, `og:title`,
  `og:description`, `og:url`, `og:image`, `og:image:width`,
  `og:image:height`, `og:image:alt` and `twitter:card`
  (`summary_large_image`); `og:url` and `og:image` are absolute https URLs on
  `compactsports.pages.dev`; the image file exists and has the declared size.
- Title: "CompactSports: football scores without ads". Description: "Live
  scores, tables, lineups and match stats. No ads, no betting, no account."
- Image: `app/og.png`, 1200 x 630. Add `scripts/make-og.mjs`, which renders a
  local HTML template with playwright-core (already a dev dependency) and
  screenshots it: the app name, the line "Football scores. No ads, no
  betting, no account.", and one or two shots from L3, in the look from
  `DESIGN.md` with the app's own tokens and Rubik.
- The same script also writes `docs/social-preview.png` at 1280 x 640.
- Don't add the image to the service worker's shell list. Follow the rule in
  `sw.js` on bumping the cache name.
- After the deploy: fetch the live page, confirm the tags are there and the
  image URL returns 200 with an image content type.

## L5. README restructure
Everything above "Developing" should be readable in under a minute:
1. Title, a one-line pitch, the live link, the licence.
2. The screenshots in one row (`<img>` with `width="200"` and alt text).
3. Three or four sentences: why (no ads, betting, tracking or account), how
   (static site, no backend, the browser calls ESPN's public API), and the
   caveat already in the README (unofficial, may break, personal project).
4. "What you get": at most eight bullets, one line each.
5. "Install": two lines, only what has been verified.
6. "Limits": the existing "Not working until you deploy something" and
   "Never checked on a real device" lists, same substance.
7. "Report a problem and contribute": the in-app page, GitHub issues,
   CONTRIBUTING, PRIVACY.
8. `## Developing`, then the existing sections in their current order (Hosts,
   Run locally, Test, layout check, ESPN check, Deploy, Push relay, Add a
   competition, Layout), updated for new files.
- Move the full "What it does" list word for word to `docs/FEATURES.md` and
  link to it. Nothing is deleted.
- Plain sentences. No emoji, no badge wall, no marketing words.

## L6. Firefox and WebKit
The README says Safari and Firefox were never checked.
- Add `--browser firefox|webkit` to `scripts/check-layout.mjs`, using
  Playwright's own builds (`npx playwright-core install firefox webkit`,
  development only, nothing ships in `app/`).
- Run every screen in both. Fix real failures, test first where a Node test
  can catch it.
- README: say exactly what was checked (Playwright's Firefox and WebKit
  builds, with the date). Safari on a real iPhone stays in the never-checked
  list.
- If the browsers can't be installed on this machine, log it and move on.

## L7. GitHub repo settings
If `gh` is installed and signed in as the owner, run:
  gh repo edit NivRave/CompactSports --enable-issues
    --description "Football scores without ads, betting or accounts. A static web app with no backend."
    --homepage "https://compactsports.pages.dev"
    --add-topic football,soccer,live-scores,pwa,vanilla-js,no-ads
Otherwise list these as manual steps in the final message.

## L8. Starter issues, drafts only
In the final message give four issue drafts (title, body, label
`good first issue`), each small and real, taken from the "Not verified" lists
in the run log and the README. Do not open them.

## Rules for this batch
- Test first. Plain modules, no new dependency in `app/`.
- Every new visible text goes through `t('...')` with a Hebrew entry.
- Commit rules and the README rule as in `CLAUDE.md`.
- Don't move, delete or rewrite `review/`, `research/` or `design/`.
- Don't touch `relay/`. Don't create issues, releases or discussions.

## Calls made in this spec (the owner can overrule any of them)
1. `app/og.png` is not loaded by the app, so it is left out of the 380 KB and
   40 KB budgets the way the fonts are, with its own 150 KB cap in the
   budget test.
2. README screenshots come from the layout check's saved data, not a phone.
3. The full feature list moves to `docs/FEATURES.md`.
4. Issue drafts are written, not opened.

## Final message
Per item: what changed, what was verified and how, what is unverified. Then
the manual steps left for the owner and the four issue drafts.
