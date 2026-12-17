'use strict';
// Invite codes for households and circles. Only the hash is stored (invites/{hash}); the code is shown once to the inviter and never logged.
// Alphabet has no 0/O/1/I/L. Failed tries per person: 5 per hour, then a 1 h lock (DATA-MODEL 3.2.1). A wrong, expired or used code gives ONE answer
// (invite.invalid) so nobody can probe which codes exist.
const crypto = require('node:crypto');
const { fail } = require('../lib/errors');
const { sha256 } = require('../lib/crypto');
const store = require('../lib/store');
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const HOUR = 3600000;
const norm = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
function newCode(len) { let s = ''; for (const b of crypto.randomBytes(len)) s += ALPHABET[b % ALPHABET.length]; return s; }
const hashOf = (code) => sha256(`invite|${norm(code)}`);
async function createInvite(ctx, doc, hours, len) {
  for (let i = 0; i < 5; i++) {
    const code = newCode(len); const hash = hashOf(code);
    if (await store.createOnce(ctx.db, `invites/${hash}`, { ...doc, expiresAt: ctx.now() + hours * HOUR, expireAt: ctx.ts(ctx.now() + (hours + 24) * HOUR), usedBy: null, createdAt: ctx.now() })) return { code, hash };
  }
  fail('server.error');
}
async function locked(ctx, uid) { const d = await store.get(ctx.db, `limits/${uid}`); const j = d && d.join; return !!(j && j.lockedUntil && j.lockedUntil > ctx.now()); }
async function recordFailure(ctx, uid) {
  await ctx.db.runTransaction(async (tx) => {
    const ref = ctx.db.doc(`limits/${uid}`); const s = await tx.get(ref); const j = (s.exists && s.data().join) || { start: 0, fails: 0 }; const now = ctx.now();
    const w = now - j.start >= HOUR ? { start: now, fails: 1 } : { start: j.start, fails: j.fails + 1 };
    if (w.fails >= 5) w.lockedUntil = now + HOUR;
    tx.set(ref, { join: w }, { merge: true });
  });
}
// Finds a usable invite or counts a failure. `type` is 'household' | 'circle'.
async function lookup(ctx, uid, code, type) {
  if (await locked(ctx, uid)) fail('invite.locked', { retryAfterSec: 3600 });
  const hash = hashOf(code); const inv = await store.get(ctx.db, `invites/${hash}`);
  if (!inv || inv.type !== type || inv.usedBy || inv.revoked || inv.expiresAt <= ctx.now() || inv.createdBy === uid) { await recordFailure(ctx, uid); fail('invite.invalid'); }
  return { hash, inv };
}
async function revokeOpen(ctx, createdBy, type, cid) {
  let q = ctx.db.collection('invites').where('createdBy', '==', createdBy).where('type', '==', type);
  for (const d of (await q.get()).docs) { const v = d.data(); if (!v.usedBy && !v.revoked && (!cid || v.cid === cid)) await d.ref.set({ revoked: true }, { merge: true }); }
}
module.exports = { createInvite, lookup, revokeOpen, hashOf, norm, newCode };
