# Public repo (L1 to L8) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the now-public repository and its README ready for visitors: GitHub links on, screenshots, link previews, a short README, a Firefox and WebKit layout run, repository settings, and four starter issue drafts.

**Architecture:** One commit per item on `launch/l1-l8`, merged to `master` with `--no-ff` once `npm test` and `npm run check-layout` pass; the push to `master` deploys on Cloudflare Pages. Images come from the layout check's saved-data screenshots; the Open Graph image is rendered by a new dev-only script with playwright-core.

**Tech Stack:** Vanilla JS modules in `app/`, Node's test runner, playwright-core (dev only), `gh`.

**Spec:** `docs/superpowers/specs/2026-12-13-public-repo.md`

## Global Constraints

- Test first. Plain modules, no new dependency in `app/`.
- Every new visible text goes through `t('...')` with a Hebrew entry in `app/i18n/he.js`.
- Commit rules and the README rule as in `CLAUDE.md`: no trailers or footers; README updated in the same commit as any change to what the app does or where things live.
- Don't move, delete or rewrite `review/`, `research/` or `design/`. Don't touch `relay/`. Don't create issues, releases or discussions.
- `sw.js`: bump `CACHE` (`cs-shell-vN`) in every commit that changes a file in `SHELL` (as earlier batches did); `og.png` is not added to `SHELL`.
- Open Graph values, verbatim: title "CompactSports: football scores without ads"; description "Live scores, tables, lineups and match stats. No ads, no betting, no account."; image line "Football scores. No ads, no betting, no account."; `twitter:card` `summary_large_image`; host `https://compactsports.pages.dev`.
- Images: `docs/screenshots/*.png` each under 150 KB; `app/og.png` 1200 x 630 under 150 KB; `docs/social-preview.png` 1280 x 640.
- Log calls and anything unverified in `docs/roadmap-run-log.md` under "Public repo (13 Dec)".

## Review Focus

1. Issue links with `CONTACT.issues` on: `template=` names a file that exists and every query field other than `title`/`template` is an `id` in that form (bug: `details`; idea: none). Test in Task 1.
2. The layout check's "links to the private repository" rule must not fail now that the flag is on, and must still check links point only at `CONTACT.repo`. Covered by running the check in Task 1.
3. `og:image` dimensions drift from the file if the script is re-run with other sizes. The L4 test reads the PNG header.
4. Screenshots showing `[object`, empty states or blank crests: each image is looked at before use (Task 3).
5. Firefox/WebKit differences in the check's own probes (`isMobile` is not supported in Firefox) must not be counted as app failures. Handled in Task 6.

---

### Task 1 (L1): GitHub issues on

**Files:** Modify `tests/report.test.js:12`, `app/config.js:26-31`, `app/views/about.js:20`, `app/sw.js:4`, `README.md` (report section line), `scripts/check-layout.mjs:94-95` comment.

- [ ] Test: `assert.equal(CONTACT.issues, true, 'the repository is public')`. Add a test that for `issueLink(CONTACT, details, page, idea)` with idea false/true, `template` names an existing file in `.github/ISSUE_TEMPLATE/` and every other non-`title` parameter is an `id` in that YAML.
- [ ] Run `node --test tests/report.test.js`: FAIL on the flag.
- [ ] Set `issues: true`, fix the config and about.js comments, bump the cache.
- [ ] `npm test` passes; `npm run check-layout -- about`, `-- settings`, `-- report` pass; look at About, Settings and report shots in en and he for the source link and "Open a GitHub issue".
- [ ] README: GitHub issue is on; prefilled form unverified (no sign-in). Commit `feat: GitHub issues on now the repository is public (L1)`.

### Task 2 (L2): stale wording

**Files:** `README.md:11,32`, `PRIVACY.md:12`, `CONTRIBUTING.md:31`. Present tense, no "once the repository is public". Commit `docs: ... (L2)`.

### Task 3 (L3): README screenshots

- [ ] Run `npm run check-layout`; pick light-theme shots: `matches` (live scores), `competition_eng.1` (table), `match_uefa.champions_401915282` or eng.1 stats (shot map), `my`, and one Hebrew. Look at each.
- [ ] Crests: the check draws a grey circle. Call: keep offline grey circles (no network), log it.
- [ ] Downscale to fit 150 KB with a small playwright script if needed (no new dependency); save `docs/screenshots/{matches,table,match,my-team,matches-he}.png`. Commit with README layout line `(L3)`.

### Task 4 (L4): Open Graph

**Files:** Create `scripts/make-og.mjs`, `app/og.png`, `docs/social-preview.png`, `tests/og.test.js`; modify `app/index.html`, `app/sw.js` (bump), `tests/budget.test.js` (og.png <= 150 KB), README.

- [ ] Test `tests/og.test.js`: each meta present; `og:url`/`og:image` start `https://compactsports.pages.dev/`; `og:image` file exists in `app/` with PNG IHDR width/height equal to declared; title/description verbatim; `twitter:card` = `summary_large_image`. Budget test: `app/og.png` <= 150 KB.
- [ ] FAIL, then write the tags and `scripts/make-og.mjs` (renders an HTML template with `tokens.css` colours and Rubik from `app/fonts/`, two shots from `docs/screenshots/`, at 1200x630 and 1280x640). Look at both images.
- [ ] PASS; commit `(L4)`. After deploy: fetch live page and `og.png` (status, content type).

### Task 5 (L5): README restructure

- [ ] Move "What it does" verbatim to `docs/FEATURES.md`; rewrite top of README in the 8-part order; `## Developing` keeps existing sections in order. Commit `(L5)`.

### Task 6 (L6): Firefox and WebKit

- [ ] `npx playwright-core install firefox webkit`. Add `--browser firefox|webkit` to `scripts/check-layout.mjs` (default chromium with Chrome/Edge channels; `isMobile` only for chromium). Run all screens in both, fix real failures (Node test first where possible), README states what was checked with date. Commit `(L6)`.

### Task 7 (L7): `gh repo edit` with the spec's exact arguments; verify with `gh repo view --json`. Log it.

### Task 8 (L8): four issue drafts in the final message; log entry, merge, push, live checks.
