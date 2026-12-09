// Web Push with Node's built-in crypto: VAPID (RFC 8292) and aes128gcm payload encryption (RFC 8291).
import crypto from 'node:crypto';

export const b64url = buf => Buffer.from(buf).toString('base64url');
const unb64 = s => Buffer.from(s, 'base64url');
const hkdf = (salt, ikm, info, length) => Buffer.from(crypto.hkdfSync('sha256', ikm, salt, info, length));

// A new VAPID key pair, as URL-safe base64 (public key: 65-byte uncompressed point).
export function generateVapidKeys() {
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.generateKeys();
  // getPrivateKey() drops leading zero bytes; JWK needs exactly 32.
  return { publicKey: b64url(ecdh.getPublicKey()), privateKey: b64url(Buffer.concat([Buffer.alloc(32), ecdh.getPrivateKey()]).subarray(-32)) };
}

function signingKey({ publicKey, privateKey }) {
  const pub = unb64(publicKey);
  return crypto.createPrivateKey({
    key: { kty: 'EC', crv: 'P-256', d: privateKey, x: b64url(pub.subarray(1, 33)), y: b64url(pub.subarray(33)) },
    format: 'jwk',
  });
}

// "Authorization: vapid t=<JWT>, k=<public key>" for one push service, valid 12 hours.
export function vapidHeaders(endpoint, keys, subject, now = Date.now()) {
  const head = b64url(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const claims = b64url(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject }));
  const sig = crypto.sign('sha256', Buffer.from(`${head}.${claims}`), { key: signingKey(keys), dsaEncoding: 'ieee-p1363' });
  return { Authorization: `vapid t=${head}.${claims}.${b64url(sig)}, k=${keys.publicKey}` };
}

// Encrypt a payload for one subscription: header (salt, record size, sender key) + ciphertext.
export function encrypt(subscription, payload) {
  const ua = unb64(subscription.keys.p256dh), auth = unb64(subscription.keys.auth);
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.generateKeys();
  const as = ecdh.getPublicKey();
  const ikm = hkdf(auth, ecdh.computeSecret(ua), Buffer.concat([Buffer.from('WebPush: info\0'), ua, as]), 32);
  const salt = crypto.randomBytes(16);
  const cek = hkdf(salt, ikm, Buffer.from('Content-Encoding: aes128gcm\0'), 16);
  const nonce = hkdf(salt, ikm, Buffer.from('Content-Encoding: nonce\0'), 12);
  const cipher = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const body = Buffer.concat([cipher.update(Buffer.concat([Buffer.from(payload), Buffer.from([2])])), cipher.final(), cipher.getAuthTag()]);
  const header = Buffer.alloc(21);
  salt.copy(header);
  header.writeUInt32BE(4096, 16);
  header[20] = as.length;
  return Buffer.concat([header, as, body]);
}

// Send one push; returns the push service's HTTP status (404 or 410 mean the subscription is gone).
export async function sendPush(subscription, payload, { vapid, subject, ttl = 3600 }) {
  const res = await fetch(subscription.endpoint, {
    method: 'POST',
    headers: {
      ...vapidHeaders(subscription.endpoint, vapid, subject),
      TTL: String(ttl), Urgency: 'high', 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream',
    },
    body: encrypt(subscription, JSON.stringify(payload)),
    signal: AbortSignal.timeout(10_000),
  });
  return res.status;
}
