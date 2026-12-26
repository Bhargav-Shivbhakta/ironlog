'use strict';
const { fail } = require('../lib/errors');
const gate = require('../account/gate');
const { sha256 } = require('../lib/crypto');
const { requireSignedIn } = require('../lib/entitled');
const limit = require('../lib/limit'); const daily = require('./daily'); const { endpointOk } = require('./hosts');
// registerPush / unregisterPush (callables). One record per device token; `doors` lists every door that registered on it (shared browser
// subscription on Android/desktop), so the same token never rings twice. The token is a bearer address: never logged or returned.
const DOORS = ['today', 'training', 'diet', 'todo', 'schedule', 'calendar', 'grocery', 'budget', 'skin', 'chores', 'pledge', 'clock', 'water', 'notes'];
const MAX_DEVICES = 10;
async function register(ctx, req) {
  const uid = await requireSignedIn(ctx, req, { verified: false }); await limit.hit(ctx, uid, 'push');
  await gate.requireMemberOrOpen(ctx, uid);                                             // sign-up gate (account/gate.js)
  const { token, door, platform, subscription } = req.data || {};
  if (subscription !== undefined) return registerWeb(ctx, uid, door, subscription);   // direct web push: the browser's PushSubscription
  if (typeof token !== 'string' || token.length < 20 || token.length > 4096 || !/^[\w:.\-]+$/.test(token)) fail('input.invalid');
  if (!DOORS.includes(door) || !['web', 'ios', 'android'].includes(platform)) fail('input.invalid');
  const id = sha256(token).slice(0, 32); const ref = ctx.db.doc(`users/${uid}/pushSubscriptions/${id}`); const cur = await ref.get();
  if (!cur.exists) { const all = await ctx.db.collection(`users/${uid}/pushSubscriptions`).get(); if (all.size >= MAX_DEVICES) fail('quota.exceeded'); }
  const doors = [...new Set([...((cur.exists && cur.data().doors) || []), door])];
  await ref.set({ owner: uid, token, doors, platform, failCount: 0, lastUsedAt: ctx.now(), createdAt: cur.exists ? cur.data().createdAt : ctx.now() }); await kick(ctx, uid); return { id, doors };
}
async function kick(ctx, uid) { // each app start refreshes lastUsedAt, so the daily plan keeps running for people who use the app
  const n = (await require('../lib/store').get(ctx.db, `users/${uid}/settings/notify`)) || {}; await daily.ensureQueued(ctx, uid, n.tz).catch(() => {});
}
// Direct web push (RFC 8291): {endpoint, keys:{p256dh, auth}} exactly as PushSubscription.toJSON() gives it. The endpoint is the address: never logged.
async function registerWeb(ctx, uid, door, sub) {
  const endpoint = sub && sub.endpoint; const p256dh = sub && sub.keys && sub.keys.p256dh; const auth = sub && sub.keys && sub.keys.auth;
  if (!DOORS.includes(door) || !endpointOk(endpoint)) fail('input.invalid');   // known push services only (review M2)
  if (typeof p256dh !== 'string' || Buffer.from(p256dh, 'base64url').length !== 65 || typeof auth !== 'string' || Buffer.from(auth, 'base64url').length !== 16) fail('input.invalid');
  const id = sha256(endpoint).slice(0, 32); const ref = ctx.db.doc(`users/${uid}/pushSubscriptions/${id}`); const cur = await ref.get();
  if (!cur.exists) { const all = await ctx.db.collection(`users/${uid}/pushSubscriptions`).get(); if (all.size >= MAX_DEVICES) fail('quota.exceeded'); }
  const doors = [...new Set([...((cur.exists && cur.data().doors) || []), door])];
  await ref.set({ owner: uid, kind: 'webpush', endpoint, p256dh, auth, doors, platform: 'web', failCount: 0, lastUsedAt: ctx.now(), createdAt: cur.exists ? cur.data().createdAt : ctx.now() }); await kick(ctx, uid); return { id, doors };
}
async function unregister(ctx, req) {
  const uid = await requireSignedIn(ctx, req, { verified: false }); const { token, door } = req.data || {};
  const key = (req.data && req.data.endpoint) || token; if (typeof key !== 'string') fail('input.invalid'); const ref = ctx.db.doc(`users/${uid}/pushSubscriptions/${sha256(key).slice(0, 32)}`); const cur = await ref.get(); if (!cur.exists) return { removed: false };
  const doors = (cur.data().doors || []).filter((d) => d !== door); if (!door || !doors.length) { await ref.delete(); return { removed: true }; } await ref.set({ doors }, { merge: true }); return { removed: false, doors };
}
module.exports = { register, unregister, DOORS };
