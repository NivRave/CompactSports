# Contributing

Thanks for helping. CompactSports stays small on purpose: compact, convenient, ad-free and free for everyone.

## Ground rules

- **No ads, trackers, analytics, odds, betting, news or video.** Proposals that add them will be declined.
- **No build step and no dependencies** in the app: plain HTML, CSS and JavaScript modules. A dependency needs a strong reason.
- **`app/providers/espn.js` is the only file that knows ESPN's URLs and JSON, and `app/providers/fifa.js` FIFA's.** Views import from `app/providers/index.js`, which picks the provider per competition, and work with the app's own model.
- **Every feature degrades** to a plain "not available" when data is missing.
- **Personal data stays on the device.**
- **The Matches list stays compact:** nothing new adds rows or height to it by default.

## Working on it

```sh
python -m http.server 8000 -d app   # run at http://localhost:8000
npm test                            # unit tests, size and accessibility budget
npm run check-layout                # every screen in headless Chrome at 360 px (after npm install)
npm run check-espn                  # from a home connection: has ESPN changed?
npm run check-fifa                  # has FIFA changed? (works anywhere)
```

- Write the test first. For new ESPN data, save a real response under `tests/fixtures/espn/` (or `tests/fixtures/fifa/`) and test the parser against it.
- New interface text goes through `t('…')` and needs a Hebrew entry in `app/i18n/he.js` (a test checks).
- New screens look like the rest of the app: colours, fonts and components from `DESIGN.md` (tokens only, no hex values in components), layout and density from `design-system/compactsports/MASTER.md`, rows at least 44 px tall, controls at least 40 px, and AA contrast in both themes.
- Run `npm test` and `npm run check-layout` before merging to `master`; both must pass.
- Keep commits focused; describe the user-visible change.

## Reporting problems

Use **Settings → Report a problem** in the app first: it prepares an email with the page, app version, device and recent failed requests filled in, which you check and send from your own mail app. You can also open a GitHub issue (the report page has a button that fills the form in) with what you saw, what you expected, the page (`#/…` address) and, if a match is involved, its competition and date.

Report a security problem privately, never in a public issue: [SECURITY.md](SECURITY.md) says how.
