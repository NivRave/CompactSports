import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { encrypt, vapidHeaders, generateVapidKeys, b64url } from '../relay/webpush.mjs';
import { createRelay } from '../relay/relay.mjs';

const unb64 = s => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
const hkdf = (salt, ikm, info, len) => Buffer.from(crypto.hkdfSync('sha256', ikm, salt, info, len));

// A browser-side subscription with its private key, to decrypt what the relay sends.
function receiver() {
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.generateKeys();
  const auth = crypto.randomBytes(16);
  return { ecdh, auth, sub: { endpoint: 'https://fcm.googleapis.com/fcm/send/send/abc', keys: { p256dh: b64url(ecdh.getPublicKey()), auth: b64url(auth) } } };
}

// Independent RFC 8291 / RFC 8188 decryption, written from the RFCs for this test.
function decrypt(body, { ecdh, auth }) {
  const salt = body.subarray(0, 16), idlen = body[20], senderPub = body.subarray(21, 21 + idlen), ct = body.subarray(21 + idlen);
  const secret = ecdh.computeSecret(senderPub);
  const info = Buffer.concat([Buffer.from('WebPush: info\0'), ecdh.getPublicKey(), senderPub]);
  const ikm = hkdf(auth, secret, info, 32);
  const cek = hkdf(salt, ikm, Buffer.from('Content-Encoding: aes128gcm\0'), 16);
  const nonce = hkdf(salt, ikm, Buffer.from('Content-Encoding: nonce\0'), 12);
  const d = crypto.createDecipheriv('aes-128-gcm', cek, nonce);
  d.setAuthTag(ct.subarray(ct.length - 16));
  const plain = Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]);
  const end = plain.lastIndexOf(2); // padding delimiter
  return plain.subarray(0, end).toString();
}

test('D: Web Push payload encryption (aes128gcm) decrypts with the subscriber keys', () => {
  const r = receiver();
  const body = encrypt(r.sub, '{"title":"Goal · Arsenal 1–0"}');
  assert.equal(body.readUInt32BE(16), 4096, 'record size');
  assert.equal(body[20], 65, 'sender key length');
  assert.equal(decrypt(body, r), '{"title":"Goal · Arsenal 1–0"}');
});

test('D: VAPID authorisation verifies with the public key and names the push service', () => {
  const keys = generateVapidKeys();
  const now = 1_765_300_000_000;
  const h = vapidHeaders('https://fcm.googleapis.com/fcm/send/send/abc', keys, 'mailto:relay@example.invalid', now);
  const [, jwt, k] = /^vapid t=([^,]+), k=(.+)$/.exec(h.Authorization);
  assert.equal(k, keys.publicKey);
  const [head, claims, sig] = jwt.split('.');
  assert.deepEqual(JSON.parse(unb64(head)), { typ: 'JWT', alg: 'ES256' });
  const c = JSON.parse(unb64(claims));
  assert.equal(c.aud, 'https://fcm.googleapis.com'); assert.equal(c.sub, 'mailto:relay@example.invalid');
  assert.ok(c.exp > now / 1000 && c.exp <= now / 1000 + 24 * 3600);
  const pub = crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: b64url(unb64(keys.publicKey).subarray(1, 33)), y: b64url(unb64(keys.publicKey).subarray(33)) }, format: 'jwk' });
  assert.ok(crypto.verify('sha256', Buffer.from(`${head}.${claims}`), { key: pub, dsaEncoding: 'ieee-p1363' }, unb64(sig)));
});

// A relay with fake ESPN and a fake push service.
function setup(scoreboards) {
  const store = { subs: [], saved: 0, save() { this.saved++; } };
  const sent = [];
  let fail = new Set();
  let call = 0;
  const relay = createRelay({
    store, vapid: generateVapidKeys(), subject: 'mailto:x@example.invalid', origin: 'https://compactsports.pages.dev',
    fetchScoreboard: async slug => scoreboards[Math.min(call, scoreboards.length - 1)][slug] ?? [],
    send: async (sub, payload) => { sent.push({ endpoint: sub.endpoint, payload }); return fail.has(sub.endpoint) ? 410 : 201; },
    now: () => new Date('2026-12-09T20:30Z'),
  });
  return { relay, store, sent, next: () => call++, fail: e => fail.add(e) };
}
const match = (home, away, over = {}) => ({ id: '77', slug: 'uefa.champions', state: 'in', phase: 'live', clock: "67'", date: '2026-12-09T20:00Z', comp: 'UEFA Champions League',
  home: { id: '359', name: 'Arsenal', short: 'ARS', score: home }, away: { id: '86', name: 'Real Madrid', short: 'RMA', score: away }, events: [], ...over });
const subscriber = (endpoint, teams) => ({ subscription: { endpoint, keys: { p256dh: 'x', auth: 'y' } },
  filter: { teams, matches: [], comps: ['uefa.champions'], muted: [], events: { kickoff: true, goal: true, red: true, 'half-time': true, 'full-time': true }, quiet: null, tz: 'UTC' } });

async function serve(relay, fn) {
  const server = http.createServer(relay.handle).listen(0);
  await new Promise(r => server.once('listening', r));
  try { return await fn(`http://127.0.0.1:${server.address().port}`); } finally { server.close(); }
}

test('D: relay HTTP API (key, subscribe, unsubscribe, CORS)', async () => {
  const { relay, store } = setup([{}]);
  await serve(relay, async base => {
    const key = await (await fetch(base + '/vapid-public-key')).json();
    assert.match(key.key, /^[A-Za-z0-9_-]{87}$/);
    const pre = await fetch(base + '/subscribe', { method: 'OPTIONS', headers: { Origin: 'https://compactsports.pages.dev' } });
    assert.equal(pre.headers.get('access-control-allow-origin'), 'https://compactsports.pages.dev');
    const r = await fetch(base + '/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://compactsports.pages.dev' }, body: JSON.stringify(subscriber('https://fcm.googleapis.com/fcm/send/a', ['359'])) });
    assert.equal(r.status, 201);
    assert.equal(store.subs.length, 1); assert.ok(store.saved > 0);
    const again = await fetch(base + '/subscribe', { method: 'POST', body: JSON.stringify(subscriber('https://fcm.googleapis.com/fcm/send/a', ['86'])) });
    assert.equal(again.status, 201); assert.equal(store.subs.length, 1, 'same endpoint replaces its filter');
    assert.deepEqual(store.subs[0].filter.teams, ['86']);
    const bad = await fetch(base + '/subscribe', { method: 'POST', body: '{"subscription":{"endpoint":"http://insecure"}}' });
    assert.equal(bad.status, 400);
    const other = await fetch(base + '/subscribe', { method: 'POST', headers: { Origin: 'https://evil.example' }, body: JSON.stringify(subscriber('https://fcm.googleapis.com/fcm/send/b', [])) });
    assert.equal(other.status, 403);
    await fetch(base + '/unsubscribe', { method: 'POST', body: JSON.stringify({ endpoint: 'https://fcm.googleapis.com/fcm/send/a' }) });
    assert.equal(store.subs.length, 0);
    assert.equal((await fetch(base + '/health')).status, 200);
  });
});

test('D: one address can add only a few new subscriptions a day; filter updates and other addresses are not limited', async () => {
  const store = { subs: [], save() {} };
  let clock = new Date('2026-12-09T20:30Z');
  const relay = createRelay({ store, vapid: generateVapidKeys(), subject: 'mailto:x@example.invalid', origin: 'https://compactsports.pages.dev',
    send: async () => 201, now: () => clock, maxNewPerIpPerDay: 2 });
  await serve(relay, async base => {
    const sub = (id, ip = '203.0.113.1') => fetch(base + '/subscribe', { method: 'POST', headers: { 'CF-Connecting-IP': ip },
      body: JSON.stringify(subscriber('https://fcm.googleapis.com/fcm/send/' + id, ['359'])) }).then(r => r.status);
    assert.equal(await sub('a'), 201);
    assert.equal(await sub('b'), 201);
    assert.equal(await sub('c'), 429, 'third new subscription from the same address');
    assert.equal(await sub('a'), 201, 'updating a known subscription still works');
    assert.equal(await sub('c', '198.51.100.7'), 201, 'another address has its own allowance');
    clock = new Date('2026-12-10T20:31Z');
    assert.equal(await sub('d'), 201, 'the allowance resets after a day');
    assert.equal(store.subs.length, 4);
  });
});

test('D: a goal reaches only the subscriber who follows the team; gone subscriptions are removed', async () => {
  const { relay, store, sent, next, fail } = setup([{ 'uefa.champions': [match(0, 0)] }, { 'uefa.champions': [match(1, 0)] }]);
  store.subs.push(subscriber('https://fcm.googleapis.com/fcm/send/fan', ['359']), subscriber('https://fcm.googleapis.com/fcm/send/other', ['999']));
  await relay.tick(); // baseline: nothing sent
  assert.equal(sent.length, 0);
  next(); fail('https://fcm.googleapis.com/fcm/send/fan');
  await relay.tick();
  assert.deepEqual(sent.map(s => [s.endpoint, s.payload.title]), [['https://fcm.googleapis.com/fcm/send/fan', 'Goal · Arsenal 1–0 Real Madrid']]);
  assert.equal(sent[0].payload.liveCount, 1);
  assert.deepEqual(store.subs.map(s => s.subscription.endpoint), ['https://fcm.googleapis.com/fcm/send/other'], '410 removed the subscription');
});

test('D: polite polling cadence', async () => {
  const live = setup([{ 'uefa.champions': [match(0, 0)] }]);
  assert.equal(live.relay.nextDelay(), 300_000, 'no subscribers: idle');
  live.store.subs.push(subscriber('https://fcm.googleapis.com/fcm/send/a', ['359']));
  await live.relay.tick();
  assert.equal(live.relay.nextDelay(), 30_000, 'a watched match is live');
  const soon = setup([{ 'uefa.champions': [match(null, null, { state: 'pre', phase: 'scheduled', date: '2026-12-09T20:40Z' })] }]);
  soon.store.subs.push(subscriber('https://fcm.googleapis.com/fcm/send/a', ['359']));
  await soon.relay.tick();
  assert.equal(soon.relay.nextDelay(), 30_000, 'kick-off within 15 minutes');
  const later = setup([{ 'uefa.champions': [match(null, null, { state: 'pre', phase: 'scheduled', date: '2026-12-09T23:00Z' })] }]);
  later.store.subs.push(subscriber('https://fcm.googleapis.com/fcm/send/a', ['359']));
  await later.relay.tick();
  assert.equal(later.relay.nextDelay(), 300_000);
});
