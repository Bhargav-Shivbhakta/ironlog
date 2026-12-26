'use strict';
// The Apple Shortcut health bridge (SECURITY-PLAN 3.6): a public HTTPS endpoint that cannot carry App Check, so it has its own per-person ingest token:
// 256 random bits, shown once, stored only as a SHA-256 hash, scoped to "add health samples for this uid", revocable, 1,000 samples a day, Body bundle checked on every call.
// A third public HTTP endpoint (exception to page 8 F2): needs a DECISIONS entry. The token is never logged or returned again.
const { fail } = require('../lib/errors');
const gate = require('../account/gate');
const { sha256, randomToken } = require('../lib/crypto');
const { requireSignedIn } = require('../lib/entitled');
const limit = require('../lib/limit'); const { bytesOf } = require('../lib/schema'); const store = require('../lib/store'); const health = require('./health');

async function createToken(ctx, req) {
  const uid = await requireSignedIn(ctx, req); await limit.hit(ctx, uid, 'health');
  await gate.requireMemberOrOpen(ctx, uid);                                             // sign-up gate (account/gate.js)
  if (!(await health.bodyActive(ctx, uid))) fail('entitlement.required', { bundle: 'b' });
  const existing = await ctx.db.collection('healthTokens').where('uid', '==', uid).where('revoked', '==', false).limit(6).get(); if (existing.size >= 5) fail('quota.exceeded');
  const token = `hh_${randomToken(32)}`; await ctx.db.doc(`healthTokens/${sha256(token)}`).set({ uid, revoked: false, label: String((req.data && req.data.label) || 'Shortcut').slice(0, 30), createdAt: ctx.now(), lastUsedAt: null });
  return { token, note: 'shown once' };
}
async function revokeToken(ctx, req) { // by label/id list: the app shows the hash prefix; revoke all of this person's tokens when asked
  const uid = await requireSignedIn(ctx, req, { verified: false }); const all = await ctx.db.collection('healthTokens').where('uid', '==', uid).get(); let n = 0;
  for (const d of all.docs) { if (!req.data || !req.data.id || d.id.startsWith(String(req.data.id))) { await ctx.db.doc(`healthTokens/${d.id}`).set({ revoked: true }, { merge: true }); n++; } } return { revoked: n };
}
async function listTokens(ctx, req) { const uid = await requireSignedIn(ctx, req, { verified: false }); const all = await ctx.db.collection('healthTokens').where('uid', '==', uid).get(); return { tokens: all.docs.map((d) => ({ id: d.id.slice(0, 8), label: d.data().label, revoked: d.data().revoked, lastUsedAt: d.data().lastUsedAt })) }; }
// HTTP: POST {samples:[...]} with `Authorization: Bearer hh_...`
async function ingest(ctx, { authorization, body }) {
  const m = /^Bearer (hh_[A-Za-z0-9_-]{43})$/.exec(String(authorization || '')); if (!m) fail('auth.required');
  const ref = ctx.db.doc(`healthTokens/${sha256(m[1])}`); const t = await store.get(ctx.db, `healthTokens/${sha256(m[1])}`); if (!t || t.revoked) fail('auth.required'); // one answer for unknown and revoked
  await limit.hit(ctx, `tok_${sha256(m[1]).slice(0, 16)}`, 'ingestBurst');   // strict per-token request rate; keyed by a hash of the token, never any part of it (review L3)
  if (bytesOf(body) > 256 * 1024) fail('input.tooLarge');
  if (!body || !Array.isArray(body.samples)) fail('input.invalid'); const n = body.samples.length; if (n === 0 || n > 500) fail('input.invalid');
  const q = await limit.reserve(ctx, t.uid, 'ingest', n, { day: ctx.plans.LIMITS.ingest.limit, month: 1e9, costMicroMonth: 1e12 }); if (!q.ok) fail('quota.exceeded');
  try { const r = await health.write(ctx, t.uid, body.samples); await ref.set({ lastUsedAt: ctx.now() }, { merge: true }); ctx.log.info('ingest', { fn: 'healthIngest', uid: t.uid, count: r.accepted }); return { status: 200, body: { ok: true, ...r } }; }
  catch (e) { await limit.release(ctx, t.uid, 'ingest', n).catch(() => {}); throw e; }
}
module.exports = { createToken, revokeToken, listTokens, ingest };
