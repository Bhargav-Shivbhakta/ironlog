'use strict';
// Direct web push (browsers without FCM, or when FCM is off): RFC 8291 message encryption (aes128gcm, RFC 8188) + VAPID (RFC 8292),
// written with node:crypto only. Sits beside FCM: a subscription doc with kind:'webpush' goes here, everything else goes to FCM (push/send.js).
// Docs: https://www.rfc-editor.org/rfc/rfc8291 (encryption; the Appendix A vector is a golden test)  https://www.rfc-editor.org/rfc/rfc8292 (VAPID)
//       https://www.rfc-editor.org/rfc/rfc8030 (delivery: 201 accepted; 404/410 subscription gone; 413 too big; 429/5xx retry)
// Status: built, not tested live. Switch on: secrets VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY (make a pair with `node push/webpush.js --keys`), VAPID_SUBJECT
// ("mailto:..." or an https URL: the contact the push services may use), flag adapters.webpush.enabled. The public key also goes to the app.
const crypto = require('node:crypto');
const http = require('../lib/http');

const b64u = (b) => Buffer.from(b).toString('base64url');
const unb64u = (s) => Buffer.from(String(s), 'base64url');
const hkdf = (salt, ikm, info, len) => Buffer.from(crypto.hkdfSync('sha256', ikm, salt, info, len));
const { endpointOk } = require('./hosts');   // known push-service hosts only (review M2)

function ecdhKey(priv, pub) { // raw 32-byte private + raw 65-byte uncompressed public -> KeyObject
  return crypto.createPrivateKey({ key: { kty: 'EC', crv: 'P-256', d: b64u(priv), x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33, 65)) }, format: 'jwk' });
}
function uaPublicKey(raw) {
  if (raw.length !== 65 || raw[0] !== 4) throw new Error('bad p256dh');
  return crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: b64u(raw.subarray(1, 33)), y: b64u(raw.subarray(33, 65)) }, format: 'jwk' });
}
// RFC 8291 section 3-5. `eph` {priv, pub} and `salt` are only passed by the golden test.
function encrypt({ p256dh, auth, payload, eph, salt }) {
  const ua = unb64u(p256dh); const authSecret = unb64u(auth); if (authSecret.length !== 16) throw new Error('bad auth');
  let asPriv; let asPub;
  if (eph) { asPriv = eph.priv; asPub = eph.pub; } else { const k = crypto.createECDH('prime256v1'); k.generateKeys(); asPriv = k.getPrivateKey(); asPub = k.getPublicKey(); }
  const ecdh = crypto.createECDH('prime256v1'); ecdh.setPrivateKey(asPriv); const secret = ecdh.computeSecret(ua);
  const sl = salt || crypto.randomBytes(16);
  const ikm = hkdf(authSecret, secret, Buffer.concat([Buffer.from('WebPush: info\0'), ua, asPub]), 32);
  const cek = hkdf(sl, ikm, Buffer.from('Content-Encoding: aes128gcm\0'), 16); const nonce = hkdf(sl, ikm, Buffer.from('Content-Encoding: nonce\0'), 12);
  const data = Buffer.concat([Buffer.from(payload), Buffer.from([2])]);          // one record: data + padding delimiter
  if (data.length > 4096 - 16) throw new Error('payload too large');
  const c = crypto.createCipheriv('aes-128-gcm', cek, nonce); const body = Buffer.concat([c.update(data), c.final(), c.getAuthTag()]);
  const rs = Buffer.alloc(4); rs.writeUInt32BE(4096);
  return Buffer.concat([sl, rs, Buffer.from([asPub.length]), asPub, body]);
}
// RFC 8292: Authorization: vapid t=<jwt>, k=<public key>.  aud = origin of the push service, exp <= 24 h.
function vapidHeader({ endpoint, subject, publicKey, privateKey, nowMs }) {
  const aud = new URL(endpoint).origin; const h = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const c = b64u(JSON.stringify({ aud, exp: Math.floor(nowMs / 1000) + 12 * 3600, sub: subject })); const pub = unb64u(publicKey);
  const sig = crypto.sign('sha256', Buffer.from(`${h}.${c}`), { key: ecdhKey(unb64u(privateKey), pub), dsaEncoding: 'ieee-p1363' });
  return `vapid t=${h}.${c}.${b64u(sig)}, k=${publicKey}`;
}
// sub = {id, endpoint, p256dh, auth}  ->  same result shape as push/fcm.send: {ok} | {ok:false, drop, retry, code, retryAfterSec, ours}
async function send(ctx, sub, m) {
  const f = (((await ctx.flags()) || {}).adapters || {}).webpush; const pub = ctx.secret('VAPID_PUBLIC_KEY'); const priv = ctx.secret('VAPID_PRIVATE_KEY'); const subject = ctx.secret('VAPID_SUBJECT');
  if (!f || f.enabled !== true || !pub || !priv || !subject) return { ok: false, retry: false, drop: false, code: 'push.off' };
  if (!endpointOk(sub.endpoint)) return { ok: false, retry: false, drop: true, code: 'BAD_ENDPOINT' };
  let body; try { body = encrypt({ p256dh: sub.p256dh, auth: sub.auth, payload: JSON.stringify({ title: m.title, body: m.body, route: m.route || '', door: m.door || 'today', rid: m.rid || '', link: m.link || '', ...(m.actions && m.actions.length ? { actions: m.actions } : {}), ...(m.snoozeMin ? { snoozeMin: m.snoozeMin } : {}), ...(m.sourceKind ? { sourceKind: m.sourceKind } : {}), ...(m.sourceId ? { sourceId: m.sourceId } : {}) }) }); }
  catch (_) { return { ok: false, retry: false, drop: true, code: 'BAD_KEYS' }; }
  const r = await http.call(ctx, { url: sub.endpoint, method: 'POST', timeoutMs: 10000, body,
    headers: { authorization: vapidHeader({ endpoint: sub.endpoint, subject, publicKey: pub, privateKey: priv, nowMs: ctx.now() }), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '3600', urgency: 'high' } });
  if (r.error) return { ok: false, retry: true, drop: false, code: 'push.down' };
  if (r.status >= 200 && r.status < 300) return { ok: true };
  const ra = Number(r.headers && r.headers.get && r.headers.get('retry-after')); const retryAfterSec = Number.isFinite(ra) && ra > 0 ? ra : undefined;
  if (r.status === 404 || r.status === 410) return { ok: false, drop: true, retry: false, code: 'GONE' };
  if (r.status === 401 || r.status === 403) return { ok: false, drop: false, retry: false, code: 'VAPID_REJECTED', ours: true };   // our key/subject, not the person's device
  if (r.status === 413 || r.status === 400) return { ok: false, drop: false, retry: false, code: 'BAD_REQUEST' };
  if (r.status === 429 || r.status >= 500) return { ok: false, drop: false, retry: true, code: r.status === 429 ? 'QUOTA_EXCEEDED' : 'UNAVAILABLE', retryAfterSec };
  return { ok: false, drop: false, retry: false, code: 'UNKNOWN' };
}
// One-click live test: needs the keys and a valid key pair (signs a token; nothing is sent).
async function selfTest(ctx) {
  const pub = ctx.secret('VAPID_PUBLIC_KEY'); const priv = ctx.secret('VAPID_PRIVATE_KEY'); if (!pub || !priv || !ctx.secret('VAPID_SUBJECT')) return { ok: false, code: 'push.off' };
  try { vapidHeader({ endpoint: 'https://push.example/x', subject: ctx.secret('VAPID_SUBJECT'), publicKey: pub, privateKey: priv, nowMs: ctx.now() }); return { ok: true, note: 'key pair valid; send a test through a real subscription from the app' }; } catch (_) { return { ok: false, code: 'push.badKey' }; }
}
function newKeys() { const k = crypto.createECDH('prime256v1'); k.generateKeys(); return { VAPID_PUBLIC_KEY: b64u(k.getPublicKey()), VAPID_PRIVATE_KEY: b64u(k.getPrivateKey()) }; }
if (require.main === module && process.argv.includes('--keys')) { const k = newKeys(); console.log(`VAPID_PUBLIC_KEY=${k.VAPID_PUBLIC_KEY}\nVAPID_PRIVATE_KEY=${k.VAPID_PRIVATE_KEY}\n(store both with firebase functions:secrets:set; never commit them)`); }
module.exports = { encrypt, vapidHeader, send, selfTest, newKeys };
