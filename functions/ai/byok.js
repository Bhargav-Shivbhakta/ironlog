'use strict';
// Bring your own key (DECISIONS 2026-12-16): a person may enter their own Claude API key. It is checked once with a tiny real call,
// encrypted with AES-256-GCM (master key in Secret Manager, bound to the uid), stored server-side only in userSecrets/{uid} (no client rule at all),
// and never returned, logged or sent to the client again: the app only sees account/byok = {has, last4, status}.
// Every error is handled with a plain code: ai.keyInvalid, ai.keyNoAccess, ai.outOfCredit, ai.rateLimited, ai.unavailable, ai.modelUnavailable.
const { fail } = require('../lib/errors');
const gate = require('../account/gate');
const { encrypt, decrypt } = require('../lib/crypto');
const limit = require('../lib/limit');
const { requireSignedIn } = require('../lib/entitled');
const anthropic = require('./anthropic');

const FORMAT = /^sk-ant-[A-Za-z0-9_-]{20,200}$/;
const KID = (ctx) => ctx.secret('ENC_CURRENT_KID') || '1';
const status = (ctx, uid, s) => ctx.db.doc(`users/${uid}/account/byok`).set(s);

async function save(ctx, req) {
  const uid = await requireSignedIn(ctx, req); await limit.hit(ctx, uid, 'byok'); await gate.requireMemberOrOpen(ctx, uid);   // sign-up gate
  const key = req.data && req.data.key; if (typeof key !== 'string' || !FORMAT.test(key.trim())) fail('ai.keyInvalid'); // wrong shape: no network call at all
  const k = key.trim();
  // one real, tiny call proves the key works and has credit; the key is not stored unless it does (or only the credit is the problem)
  const r = await anthropic.messages(ctx, { apiKey: k, own: true, model: ctx.plans.MODELS.haiku.id, system: 'Reply with the single word ok.', messages: [{ role: 'user', content: 'ping' }], maxTokens: 8 });
  const soft = !r.ok && (r.code === 'ai.outOfCredit' || r.code === 'ai.rateLimited');           // valid key, no credit / busy right now: keep it, tell them
  if (!r.ok && !soft) { ctx.log.info('key refused', { fn: 'saveAiKey', uid, code: r.code, outcome: 'refused' }); fail(r.code, { retryAfterSec: r.retryAfterSec }); }
  await ctx.db.doc(`userSecrets/${uid}`).set({ aiKey: encrypt(ctx.secret, KID(ctx), k, uid), savedAt: ctx.now() }, { merge: true });
  const st = { has: true, last4: k.slice(-4), status: soft ? r.code : 'ok', enabled: true, checkedAt: ctx.now() }; await status(ctx, uid, st);
  return { has: true, last4: st.last4, status: st.status };
}
async function remove(ctx, req) {
  const uid = await requireSignedIn(ctx, req, { verified: false }); await ctx.db.doc(`userSecrets/${uid}`).set({ aiKey: ctx.fieldDelete }, { merge: true });
  await status(ctx, uid, { has: false, status: 'none', enabled: false }); return { has: false };
}
async function test(ctx, req) { // "Check my key" button: same tiny call, updates status, never reveals the key
  const uid = await requireSignedIn(ctx, req); await limit.hit(ctx, uid, 'byok');
  const key = await load(ctx, uid); if (!key) fail('ai.noOwnKey');
  const r = await anthropic.messages(ctx, { apiKey: key, own: true, model: ctx.plans.MODELS.haiku.id, system: 'Reply with the single word ok.', messages: [{ role: 'user', content: 'ping' }], maxTokens: 8 });
  const cur = (await ctx.db.doc(`users/${uid}/account/byok`).get()).data() || {}; await status(ctx, uid, { ...cur, status: r.ok ? 'ok' : r.code, checkedAt: ctx.now() });
  if (!r.ok) fail(r.code, { retryAfterSec: r.retryAfterSec }); return { status: 'ok' };
}
async function toggle(ctx, req) { // "use my own key" on/off (the app can't write account/*). Off: always allowed; on: verified email and the byok rate
  const on = !!(req.data && req.data.enabled); const uid = await requireSignedIn(ctx, req, { verified: on }); if (on) { await limit.hit(ctx, uid, 'byok'); await gate.requireMemberOrOpen(ctx, uid); } const cur = await settings(ctx, uid); if (!cur.has) fail('ai.noOwnKey');
  await status(ctx, uid, { ...cur, enabled: on }); return { enabled: on };
}
async function load(ctx, uid) { // used by the door only
  const s = await ctx.db.doc(`userSecrets/${uid}`).get(); const rec = s.exists && s.data().aiKey; if (!rec || !rec.ct) return null;
  try { return decrypt(ctx.secret, rec, uid); } catch { ctx.log.error('key undecryptable', { fn: 'byok', uid, code: 'enc.fail' }); return null; }
}
// When their key stops working during a normal call, remember why (never delete it: they may top up credit).
async function markProblem(ctx, uid, code) {
  const ref = ctx.db.doc(`users/${uid}/account/byok`); const cur = (await ref.get()).data() || { has: true };
  await ref.set({ ...cur, status: code, checkedAt: ctx.now() });
}
async function settings(ctx, uid) { const s = await ctx.db.doc(`users/${uid}/account/byok`).get(); return s.exists ? s.data() : { has: false, enabled: false }; }
module.exports = { save, remove, test, toggle, load, markProblem, settings, FORMAT };
