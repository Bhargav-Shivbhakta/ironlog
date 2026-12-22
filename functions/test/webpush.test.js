'use strict';
const test = require('node:test'); const assert = require('node:assert/strict'); const crypto = require('node:crypto');
const { testCtx, req } = require('./support/ctx');
const wp = require('../push/webpush'); const reg = require('../push/register'); const { onInboxCreated } = require('../push/reminders');
const B = (s) => Buffer.from(s, 'base64url');

// RFC 8291 Appendix A (https://www.rfc-editor.org/rfc/rfc8291#appendix-A): the published example, byte for byte.
const A = { plaintext: 'When I grow up, I want to be a watermelon', asPriv: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw', asPub: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  uaPub: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg', salt: 'DGv6ra1nlYgDCS1FRnbzlw',
  body: 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN' };
test('golden: RFC 8291 Appendix A example encrypts to the published message', () => {
  const out = wp.encrypt({ p256dh: A.uaPub, auth: A.auth, payload: A.plaintext, eph: { priv: B(A.asPriv), pub: B(A.asPub) }, salt: B(A.salt) });
  assert.equal(out.toString('base64url'), A.body);
});
test('round trip: a real subscription decrypts what we sent (fresh ephemeral key each time)', () => {
  const ua = crypto.createECDH('prime256v1'); ua.generateKeys(); const auth = crypto.randomBytes(16);
  const enc = wp.encrypt({ p256dh: ua.getPublicKey().toString('base64url'), auth: auth.toString('base64url'), payload: '{"title":"Hi"}' });
  const salt = enc.subarray(0, 16); const idlen = enc[20]; const asPub = enc.subarray(21, 21 + idlen); const ct = enc.subarray(21 + idlen);
  const secret = ua.computeSecret(asPub); const info = Buffer.concat([Buffer.from('WebPush: info\0'), ua.getPublicKey(), asPub]);
  const ikm = Buffer.from(crypto.hkdfSync('sha256', secret, auth, info, 32)); const cek = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, 'Content-Encoding: aes128gcm\0', 16)); const nonce = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, 'Content-Encoding: nonce\0', 12));
  const d = crypto.createDecipheriv('aes-128-gcm', cek, nonce); d.setAuthTag(ct.subarray(ct.length - 16)); const plain = Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]);
  assert.equal(plain.subarray(0, plain.length - 1).toString(), '{"title":"Hi"}'); assert.equal(plain[plain.length - 1], 2);
  assert.throws(() => wp.encrypt({ p256dh: ua.getPublicKey().toString('base64url'), auth: auth.toString('base64url'), payload: 'x'.repeat(5000) }));
});
test('VAPID header: ES256 token with the push service origin, 12 h expiry, verifiable with the public key', () => {
  const k = wp.newKeys(); const h = wp.vapidHeader({ endpoint: 'https://push.example.test/send/abc', subject: 'mailto:ops@example.test', publicKey: k.VAPID_PUBLIC_KEY, privateKey: k.VAPID_PRIVATE_KEY, nowMs: 1_800_000_000_000 });
  const m = /^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=(.+)$/.exec(h); assert.ok(m); assert.equal(m[4], k.VAPID_PUBLIC_KEY);
  const claims = JSON.parse(B(m[2]).toString()); assert.deepEqual(claims, { aud: 'https://push.example.test', exp: 1_800_000_000 + 43200, sub: 'mailto:ops@example.test' });
  const pub = B(k.VAPID_PUBLIC_KEY); const key = crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: pub.subarray(1, 33).toString('base64url'), y: pub.subarray(33).toString('base64url') }, format: 'jwk' });
  assert.ok(crypto.verify('sha256', Buffer.from(`${m[1]}.${m[2]}`), { key, dsaEncoding: 'ieee-p1363' }, B(m[3])));
});
function subscription() { const ua = crypto.createECDH('prime256v1'); ua.generateKeys(); return { endpoint: 'https://fcm.googleapis.com/fcm/send/device-1', keys: { p256dh: ua.getPublicKey().toString('base64url'), auth: crypto.randomBytes(16).toString('base64url') } }; }
const keys = wp.newKeys(); const SEC = { VAPID_PUBLIC_KEY: keys.VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY: keys.VAPID_PRIVATE_KEY, VAPID_SUBJECT: 'mailto:ops@example.test' }; const ON = { adapters: { webpush: { enabled: true } } };
test('register web subscription: validated, stored once per endpoint, endpoint never logged; send picks webpush for it', async () => {
  const sub = subscription(); const c = testCtx({ secrets: SEC, flags: ON, responses: [{ status: 201 }] });
  const r = await reg.register(c, req('u1', { subscription: sub, door: 'today' })); await reg.register(c, req('u1', { subscription: sub, door: 'diet' }));
  assert.deepEqual(c._.db.read(`users/u1/pushSubscriptions/${r.id}`).doors.sort(), ['diet', 'today']); assert.equal(c._.db.read(`users/u1/pushSubscriptions/${r.id}`).kind, 'webpush');
  for (const bad of [{ ...sub, endpoint: 'http://plain.example/x-long' }, { endpoint: sub.endpoint, keys: { p256dh: 'AAAA', auth: sub.keys.auth } }, { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: 'AAAA' } }]) await assert.rejects(reg.register(c, req('u1', { subscription: bad, door: 'today' })), (e) => e.code === 'input.invalid');
  const out = await onInboxCreated(c, { uid: 'u1', id: 'i1', data: { status: 'new' } }); assert.equal(out.delivered, 1);
  assert.equal(c._.calls[0].url, sub.endpoint); const h = c._.calls[0].init.headers; assert.match(h.authorization, /^vapid t=/); assert.equal(h['content-encoding'], 'aes128gcm'); assert.equal(h.ttl, '3600');
  assert.ok(!JSON.stringify(c._.logs).includes('device-1'));
  await reg.unregister(c, req('u1', { endpoint: sub.endpoint })); assert.equal(c._.db.paths('users/u1/pushSubscriptions').length, 0);
});
test('web push delivery results: gone drops the subscription, 429 and 5xx retry, bad VAPID is ours, off without keys', async () => {
  const raw = subscription(); const sub = { id: 's', endpoint: 'https://updates.push.services.mozilla.com/wpush/v2/x-long-enough', p256dh: raw.keys.p256dh, auth: raw.keys.auth, kind: 'webpush' };
  const run = async (resp, o = {}) => wp.send(testCtx({ secrets: SEC, flags: ON, responses: Array(3).fill(resp), ...o }), sub, { title: 'T', body: 'B' });
  assert.deepEqual(await run({ status: 201 }), { ok: true }); assert.equal((await run({ status: 410 })).drop, true); assert.equal((await run({ status: 404 })).drop, true);
  const ours = await run({ status: 403 }); assert.equal(ours.ours, true); assert.equal(ours.drop, false);
  const rl = await run({ status: 429, headers: { 'retry-after': '30' } }); assert.equal(rl.retry, true); assert.equal(rl.retryAfterSec, 30);
  assert.equal((await run({ status: 503 })).retry, true); assert.equal((await run({ throw: 'TypeError' })).retry, true);
  assert.equal((await run({ status: 413 })).retry, false);
  assert.equal((await wp.send(testCtx({ flags: ON }), sub, {})).code, 'push.off'); assert.equal((await wp.send(testCtx({ secrets: SEC }), sub, {})).code, 'push.off');
  assert.equal((await wp.send(testCtx({ secrets: SEC, flags: ON }), { ...sub, p256dh: 'AAAA' }, { title: 'x' })).drop, true);
  assert.deepEqual(await wp.selfTest(testCtx({ secrets: SEC })), { ok: true, note: 'key pair valid; send a test through a real subscription from the app' });
});
test('web push endpoints (review M2): only the browsers\' push services are accepted at registration and before a send', async () => {
  const { endpointOk } = require('../push/hosts'); const sub = subscription(); const c = testCtx({ secrets: SEC, flags: ON, responses: [] });
  for (const ok of ['https://fcm.googleapis.com/fcm/send/abc', 'https://updates.push.services.mozilla.com/wpush/v2/abc', 'https://wns2-by3p.notify.windows.com/w/?token=abc', 'https://web.push.apple.com/QGx-abc']) assert.equal(endpointOk(ok), true, ok);
  for (const bad of ['https://attacker.example/x-long-enough', 'https://fcm.googleapis.com.attacker.example/x', 'https://evilfcm.googleapis.com/x', 'https://fcm.googleapis.com:8443/fcm/send/x', /* a URL with a user name, not an address */ 'https://u:p' + '@fcm.googleapis.com/fcm/send/x',
    'http://fcm.googleapis.com/fcm/send/x', 'https://169.254.169.254/computeMetadata/v1', 'https://metadata.google.internal/x', 'https://push.services.mozilla.com.evil/x', 'https://a.b.notify.windows.com/x', null, 42]) {
    assert.equal(endpointOk(bad), false, String(bad));
    if (typeof bad === 'string') await assert.rejects(reg.register(c, req('u1', { subscription: { ...sub, endpoint: bad }, door: 'today' })), (e) => e.code === 'input.invalid', bad);
  }
  const raw = subscription(); const r = await wp.send(c, { id: 's', endpoint: 'https://attacker.example/stored-before-the-fix', p256dh: raw.keys.p256dh, auth: raw.keys.auth, kind: 'webpush' }, { title: 'T', body: 'B' });
  assert.equal(r.code, 'BAD_ENDPOINT'); assert.equal(r.drop, true); assert.equal(c._.calls.length, 0, 'nothing is sent to a host off the list');
});
