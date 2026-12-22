'use strict';
// Skin: the clinician link. A person picks what to show (routine, products, trend, some photos); the APP seals that bundle on the device with a one-time key that exists only in the link's # part
// (engines/skin/share.js sealBundle), and sends us the sealed bytes. We store sealed bytes we cannot read: no function here ever decrypts, holds, logs or sees the key, and nothing returned to the
// owner or the viewer contains it. Anyone who has the link can open it until it ends or is stopped; stopping deletes the bytes at once.
//   skinShareCreate {bundle:{ciphertext(base64), iv(base64, 12 bytes)}, days 1..30 (default 7)} -> {id, url, expiresAt}    (client name skin/share/create; Body bundle; flag config/flags.skinShare === true)
//   skinShareRevoke {id} -> {ok:true}       skinShareOpens {id} -> {opens:[{at}], expiresAt, revoked}      (the owner only; no bundle needed to stop a link or to look)
//   skinShareData   (public HTTPS, POST {id}) -> {ciphertext, iv, expiresAt}     what the static viewer page fetches, then decrypts in the browser with the key from the # part
// url = `${flags.publicBaseUrl}/skin/share/?i=<id>`; the client appends `#k=<key>`. The id is 128 random bits. Opens record the time only (no address, no browser). The viewer page itself is not built here.
// Bytes live in storage at users/{uid}/skinShare/{id}.bin (so account deletion removes them) and are deleted on stop, on expiry (reap(), run by purgeOld) and on deletion. Metadata: skinShares/{id} (server only).
const { fail } = require('../lib/errors'); const { requireEntitled } = require('../lib/entitled'); const store = require('../lib/store'); const bytes = require('../lib/bytes');
const { randomToken } = require('../lib/crypto'); const links = require('../lib/links');
const DAY = 86400e3; const ID = /^[A-Za-z0-9_-]{22}$/; const pathOf = (uid, id) => `users/${uid}/skinShare/${id}.bin`;
const flagOn = async (ctx) => { const f = (await ctx.flags()) || {}; if (f.skinShare !== true || (f.killSwitch && f.killSwitch.skinShare)) fail('feature.off'); };
const own = async (ctx, uid, id) => { if (typeof id !== 'string' || !ID.test(id)) fail('input.invalid'); const r = await store.get(ctx.db, `skinShares/${id}`); if (!r || r.uid !== uid) fail('not.found'); return r; };

async function create(ctx, req) {
  const d = req.data || {}; const b = d.bundle || {}; const days = d.days === undefined ? ctx.plans.LINKS.skinDefaultDays : d.days;
  if (!Number.isInteger(days) || days < 1 || days > ctx.plans.LINKS.skinMaxDays) fail('input.invalid');
  const { uid } = await requireEntitled(ctx, req, { bundle: 'b', rate: 'share', maxBytes: Math.ceil(ctx.plans.LINKS.skinMaxBytes * 1.4) + 4096 }); await flagOn(ctx); const root = await links.publicBase(ctx, 'share.off');
  const buf = bytes.decode(b.ciphertext, ctx.plans.LINKS.skinMaxBytes); if (buf.length < 29) fail('input.invalid');           // a sealed AES-GCM message is at least its 16-byte tag plus something
  const iv = bytes.decode(b.iv, 64); if (iv.length !== 12) fail('input.invalid');                                              // the client's AES-GCM nonce
  const mine = (await ctx.db.collection('skinShares').where('uid', '==', uid).limit(100).get()).docs.filter((x) => !x.data().revoked && x.data().expiresAt > ctx.now()).length; if (mine >= 5) fail('share.limit');
  const id = randomToken(16); const exp = ctx.now() + days * DAY;
  await ctx.storage.put(pathOf(uid, id), buf, 'application/octet-stream');
  try { await ctx.db.doc(`skinShares/${id}`).create({ uid, iv: b.iv, size: buf.length, expiresAt: exp, revoked: false, opens: [], createdAt: ctx.now(), expireAt: ctx.ts(exp + 30 * DAY) }); }
  catch (e) { await ctx.storage.remove(pathOf(uid, id)).catch(() => {}); throw e; }
  ctx.log.info('skin link made', { fn: 'skinShareCreate', uid, size: buf.length, outcome: 'ok' }); return { id, url: `${root}/skin/share/?i=${id}`, expiresAt: exp };
}
async function revoke(ctx, req) {   // stopping a link never waits on a verified email
  const { uid } = await requireEntitled(ctx, req, { allowFree: true, rate: 'share', verified: false }); const r = await own(ctx, uid, (req.data || {}).id);
  if (!r.revoked) { await ctx.storage.remove(pathOf(uid, req.data.id)); await ctx.db.doc(`skinShares/${req.data.id}`).set({ revoked: true, revokedAt: ctx.now(), iv: null }, { merge: true }); }
  ctx.log.info('skin link stopped', { fn: 'skinShareRevoke', uid, outcome: 'ok' }); return { ok: true };
}
async function opens(ctx, req) {
  const { uid } = await requireEntitled(ctx, req, { allowFree: true, rate: 'share' }); const r = await own(ctx, uid, (req.data || {}).id);
  return { opens: (r.opens || []).map((at) => ({ at })), expiresAt: r.expiresAt, revoked: !!r.revoked };
}
// Public. Unknown ids look like any other miss (404); a real link that ended or was stopped says so (410).
async function data(ctx, { body }) {
  const id = body && body.id; if (typeof id !== 'string' || !ID.test(id)) fail('not.found'); await flagOn(ctx);
  // The link must exist before its rate-limit document is written, so an unknown id creates nothing (review L2).
  const r = await store.get(ctx.db, `skinShares/${id}`); if (!r) fail('not.found'); await links.publicHit(ctx, id); if (r.revoked) fail('share.stopped'); if (r.expiresAt <= ctx.now()) fail('share.ended');
  const buf = await ctx.storage.get(pathOf(r.uid, id)); if (!buf) fail('share.ended');
  const last = (r.opens || [])[(r.opens || []).length - 1]; if (!last || ctx.now() - last > 60000) await ctx.db.doc(`skinShares/${id}`).set({ opens: [...(r.opens || []), ctx.now()].slice(-ctx.plans.LINKS.skinMaxOpens) }, { merge: true });   // one open per minute is enough to tell the owner
  ctx.log.info('skin link read', { fn: 'skinShareData', size: buf.length, outcome: 'ok' }); return { body: { ciphertext: buf.toString('base64'), iv: r.iv, expiresAt: r.expiresAt } };
}
// Scheduled (purgeOld): the bytes of ended links. Metadata goes by TTL on expireAt.
async function reap(ctx) {
  let n = 0; for (const d of (await ctx.db.collection('skinShares').where('expiresAt', '<=', ctx.now()).limit(200).get()).docs) { const r = d.data(); if (!r.revoked) { await ctx.storage.remove(pathOf(r.uid, d.id)).catch(() => {}); await d.ref.set({ revoked: true, iv: null, ended: true }, { merge: true }); n++; } }
  return n;
}
module.exports = { create, revoke, opens, data, reap, pathOf };
