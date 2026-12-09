#!/usr/bin/env node
// Creates relay/.env with a new VAPID key pair (once). The file is git-ignored: never commit it.
import { existsSync, writeFileSync } from 'node:fs';
import { generateVapidKeys } from './webpush.mjs';

const file = new URL('./.env', import.meta.url);
if (existsSync(file)) {
  console.log('relay/.env already exists; keeping its keys (subscriptions depend on them).');
  process.exit(0);
}
const { publicKey, privateKey } = generateVapidKeys();
writeFileSync(file, [
  `VAPID_PUBLIC_KEY=${publicKey}`,
  `VAPID_PRIVATE_KEY=${privateKey}`,
  'VAPID_SUBJECT=mailto:you@example.com',
  'APP_ORIGIN=https://compactsports.pages.dev',
  'PORT=8787',
  'HOST=127.0.0.1',
  '',
].join('\n'), { mode: 0o600 });
console.log('Wrote relay/.env. Edit VAPID_SUBJECT to your own contact address.');
