'use strict';
const c = require('node:crypto');
// App-layer encryption for secrets that belong to a person (their own AI key, bank aggregator tokens, health refresh tokens), so a
// database export alone does not reveal them (SECURITY-PLAN 4.3). AES-256-GCM; the master key lives in Secret Manager
// (ENC_KEY_<kid>, 32 random bytes, base64). `kid` lets us rotate: new writes use the newest key, old records still decrypt.
function keyFor(secret, kid) {
  const b64 = secret(`ENC_KEY_${kid}`);
  if (!b64) throw Object.assign(new Error('enc key missing'), { code: 'enc.noKey' });
  const k = Buffer.from(b64, 'base64'); if (k.length !== 32) throw Object.assign(new Error('enc key size'), { code: 'enc.badKey' });
  return k;
}
function encrypt(secret, kid, plaintext, aad) {
  const iv = c.randomBytes(12); const ci = c.createCipheriv('aes-256-gcm', keyFor(secret, kid), iv);
  if (aad) ci.setAAD(Buffer.from(aad));
  const ct = Buffer.concat([ci.update(String(plaintext), 'utf8'), ci.final()]);
  return { kid, iv: iv.toString('base64'), ct: ct.toString('base64'), tag: ci.getAuthTag().toString('base64') };
}
function decrypt(secret, rec, aad) {
  const d = c.createDecipheriv('aes-256-gcm', keyFor(secret, rec.kid), Buffer.from(rec.iv, 'base64'));
  if (aad) d.setAAD(Buffer.from(aad));
  d.setAuthTag(Buffer.from(rec.tag, 'base64'));
  return Buffer.concat([d.update(Buffer.from(rec.ct, 'base64')), d.final()]).toString('utf8');
}
const sha256 = (s) => c.createHash('sha256').update(s).digest('hex');
const hmacHex = (key, msg) => c.createHmac('sha256', key).update(msg).digest('hex');
const hmacB64 = (key, msg) => c.createHmac('sha256', key).update(msg).digest('base64');
function safeEqual(a, b) { const x = Buffer.from(String(a)); const y = Buffer.from(String(b)); return x.length === y.length && c.timingSafeEqual(x, y); }
const randomToken = (bytes = 32) => c.randomBytes(bytes).toString('base64url');
// the key slot new writes use (ENC_CURRENT_KID; '1' until a rotation switches it)
const currentKid = (ctx) => ctx.secret('ENC_CURRENT_KID') || '1';
module.exports = { encrypt, decrypt, sha256, hmacHex, hmacB64, safeEqual, randomToken, currentKid };
