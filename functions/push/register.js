'use strict';
const { fail } = require('../lib/errors');
const { sha256 } = require('../lib/crypto');
const { requireSignedIn } = require('../lib/entitled');
const limit = require('../lib/limit');
// registerPush / unregisterPush (callables). One record per device token; `doors` lists every door that registered on it (shared browser
// subscription on Android/desktop), so the same token never rings twice. The token is a bearer address: never logged or returned.
const DOORS = ['today', 'training', 'diet', 'todo', 'schedule', 'calendar', 'grocery', 'budget', 'skin', 'chores', 'pledge', 'clock', 'water', 'notes'];
const MAX_DEVICES = 10;
async function register(ctx, req) {
  const uid = await requireSignedIn(ctx, req, { verified: false }); await limit.hit(ctx, uid, 'push');
  const { token, door, platform } = req.data || {};
  if (typeof token !== 'string' || token.length < 20 || token.length > 4096 || !/^[\w:.\-]+$/.test(token)) fail('input.invalid');
  if (!DOORS.includes(door) || !['web', 'ios', 'android'].includes(platform)) fail('input.invalid');
  const id = sha256(token).slice(0, 32); const ref = ctx.db.doc(`users/${uid}/pushSubscriptions/${id}`); const cur = await ref.get();
  if (!cur.exists) { const all = await ctx.db.collection(`users/${uid}/pushSubscriptions`).get(); if (all.size >= MAX_DEVICES) fail('quota.exceeded'); }
  const doors = [...new Set([...((cur.exists && cur.data().doors) || []), door])];
  await ref.set({ owner: uid, token, doors, platform, failCount: 0, lastUsedAt: ctx.now(), createdAt: cur.exists ? cur.data().createdAt : ctx.now() }); return { id, doors };
}
async function unregister(ctx, req) {
  const uid = await requireSignedIn(ctx, req, { verified: false }); const { token, door } = req.data || {};
  if (typeof token !== 'string') fail('input.invalid'); const ref = ctx.db.doc(`users/${uid}/pushSubscriptions/${sha256(token).slice(0, 32)}`); const cur = await ref.get(); if (!cur.exists) return { removed: false };
  const doors = (cur.data().doors || []).filter((d) => d !== door); if (!door || !doors.length) { await ref.delete(); return { removed: true }; } await ref.set({ doors }, { merge: true }); return { removed: false, doors };
}
module.exports = { register, unregister, DOORS };
