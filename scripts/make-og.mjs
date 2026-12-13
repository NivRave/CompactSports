#!/usr/bin/env node
// L4: renders the link preview image (app/og.png, 1200 × 630) and GitHub's social preview (docs/social-preview.png,
// 1280 × 640) from one HTML template in the app's own tokens and Rubik, with two README screenshots.
//   node scripts/make-og.mjs
// Needs Chrome or Edge installed (playwright-core drives it; development only). Re-run after changing a screenshot.
import { readFileSync, existsSync } from 'node:fs';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../', import.meta.url);
const ORIGIN = 'http://og.test';
const TYPES = { '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png' };

const page = ([w, h]) => `<!doctype html><html lang="en"><head><meta charset="utf-8">
<link rel="stylesheet" href="/app/styles/tokens.css">
<style>
  * { margin: 0; box-sizing: border-box; }
  html, body { width: ${w}px; height: ${h}px; overflow: hidden; }
  body { font-family: var(--font-body); background: var(--color-bg); color: var(--color-text); position: relative; }
  .band { position: absolute; inset: 0 0 auto; height: 14px; background: var(--weave); }
  .text { position: absolute; left: 72px; top: 0; bottom: 0; width: 568px; display: flex; flex-direction: column; justify-content: center; gap: 24px; }
  h1 { font-size: 64px; font-weight: 700; letter-spacing: -0.03em; line-height: 1.05; }
  p { font-size: 34px; line-height: 1.3; }
  .url { font-size: 24px; color: var(--color-primary); font-weight: 500; }
  .shots { position: absolute; right: 48px; top: 64px; display: flex; gap: 24px; }
  .shots img { width: 228px; border-radius: 12px; border: 1px solid var(--color-border); box-shadow: 0 8px 24px rgb(0 0 0 / 0.12); }
  .shots img + img { margin-top: 48px; }
</style></head><body>
  <div class="band"></div>
  <div class="text">
    <h1>CompactSports</h1>
    <p>Football scores. No ads, no betting, no account.</p>
    <span class="url">compactsports.pages.dev</span>
  </div>
  <div class="shots">
    <img src="/docs/screenshots/matches.png" alt="">
    <img src="/docs/screenshots/table.png" alt="">
  </div>
</body></html>`;

const { chromium } = await import('playwright-core');
let browser;
for (const channel of ['chrome', 'msedge']) { try { browser = await chromium.launch({ channel }); break; } catch { /* try the next */ } }
if (!browser) throw new Error('make-og needs Chrome or Edge installed');
for (const [out, size] of [['app/og.png', [1200, 630]], ['docs/social-preview.png', [1280, 640]]]) {
  const tab = await browser.newPage({ viewport: { width: size[0], height: size[1] }, colorScheme: 'light' });
  await tab.route('**/*', route => {
    const u = new URL(route.request().url());
    if (u.origin !== ORIGIN) return route.abort();
    if (u.pathname === '/') return route.fulfill({ body: page(size), contentType: 'text/html' });
    const file = new URL('.' + u.pathname, ROOT);
    return existsSync(file) ? route.fulfill({ body: readFileSync(file), contentType: TYPES[extname(u.pathname)] }) : route.fulfill({ status: 404 });
  });
  await tab.goto(ORIGIN + '/');
  await tab.evaluate(() => document.fonts.ready);
  await tab.screenshot({ path: fileURLToPath(new URL(out, ROOT)) });
  console.log(`${out} ${size.join(' × ')}`);
  await tab.close();
}
await browser.close();
