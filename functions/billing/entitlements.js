'use strict';
const { fail } = require('../lib/errors');
const { get } = require('../lib/store');
const idem = require('../lib/idempotency');
// The one writer of entitlements/{uid} (docs/security/ENTITLEMENTS.md §3). Provider modules normalise their events into
// `change` objects; this file applies them: idempotent, ordered by the provider's own event time, with grace and refunds.
//
// entitlements/{uid} = { subs:{ [provider_linkId]: Sub }, grants:{ trial?, household?, owner? }, trialUsed, effective:{b,d,h}(sec), v, updatedAt }
// Sub = { provider, linkId, productKey, bundles:[..], status, expiresAt(ms), graceUntil(ms), eventTime(ms) }
//   status: active | trialing | canceled (runs to period end) | past_due (grace) | on_hold | expired | refunded | revoked
const DAY = 86400e3;
const LIVE = new Set(['active', 'trialing', 'canceled']);

function subEnd(sub, nowMs) {
  if (LIVE.has(sub.status)) return sub.expiresAt || 0;
  if (sub.status === 'past_due') return Math.max(sub.graceUntil || 0, 0);
  return 0; // on_hold, expired, refunded, revoked: free tier at once
}
function compute(ent, nowMs) {
  const end = { b: 0, d: 0, h: 0 };
  const bump = (b, ms) => { if (ms > end[b]) end[b] = ms; };
  for (const s of Object.values(ent.subs || {})) for (const b of s.bundles || []) bump(b, subEnd(s, nowMs));
  for (const g of Object.values(ent.grants || {})) for (const b of ['b', 'd', 'h']) if (g[b]) bump(b, g[b]);
  const eff = {}; for (const b of ['b', 'd', 'h']) eff[b] = Math.floor(end[b] / 1000);
  return eff;
}
// The claim never reaches more than 7 days ahead of now; the sweep extends it (§4).
function claimFor(eff, nowMs, maxAheadSec) {
  const now = Math.floor(nowMs / 1000); const c = {};
  for (const b of ['b', 'd', 'h']) c[b] = eff[b] > now ? Math.min(eff[b], now + maxAheadSec) : 0;
  return c;
}

async function publish(ctx, uid, ent) {
  const nowMs = ctx.now(); const eff = ent.effective;
  await ctx.db.doc(`users/${uid}/account/entitlement`).set({
    effective: eff, plan: planName(eff, nowMs), status: summaryStatus(ent), updatedAt: nowMs, v: ent.v,
    sources: [...new Set([...Object.values(ent.subs || {}).map((s) => s.provider), ...Object.keys(ent.grants || {})])],
    graceUntil: Math.max(0, ...Object.values(ent.subs || {}).filter((s) => s.status === 'past_due').map((s) => s.graceUntil || 0)) || null,
  }); // read-only copy for the UI; never a gate
  // setCustomUserClaims REPLACES every claim: keep the ones billing does not own (e.g. `admin`, set by hand) when the wiring can read them (review L2)
  let keep = {}; if (typeof ctx.auth.claims === 'function') { try { keep = { ...((await ctx.auth.claims(uid)) || {}) }; } catch (_) { keep = {}; } } delete keep.ent; delete keep.ev;
  await ctx.auth.setClaims(uid, { ...keep, ent: claimFor(eff, nowMs, ctx.plans.CLAIM_MAX_AHEAD_SEC), ev: ent.v });
}
function planName(eff, nowMs) {
  const now = Math.floor(nowMs / 1000); const on = ['b', 'd', 'h'].filter((b) => eff[b] > now);
  return on.length === 3 ? 'everything' : on.length === 0 ? 'free' : on.join('');
}
const summaryStatus = (ent) => { const st = Object.values(ent.subs || {}).map((s) => s.status); return st.includes('past_due') ? 'past_due' : st.includes('active') ? 'active' : st.includes('trialing') ? 'trialing' : st.includes('canceled') ? 'canceled' : (ent.grants && ent.grants.trial) ? 'trialing' : 'free'; };

// Apply one change to one account. `patch` is merged into the sub; stale events (older than what we hold) are ignored.
async function applyChange(ctx, uid, { provider, linkId, productKey, bundles, eventTime, patch }) {
  const key = `${provider}_${linkId}`; const ref = ctx.db.doc(`entitlements/${uid}`); let result;
  await ctx.db.runTransaction(async (tx) => {
    const s = await tx.get(ref); const ent = s.exists ? s.data() : { subs: {}, grants: {}, v: 0 };
    const cur = ent.subs[key];
    if (cur && eventTime < cur.eventTime) { result = { applied: false, reason: 'stale' }; return; }
    ent.subs[key] = { ...(cur || { provider, linkId }), ...(productKey ? { productKey } : {}), ...(bundles ? { bundles } : {}), ...patch, eventTime };
    ent.effective = compute(ent, ctx.now()); ent.v = (ent.v || 0) + 1; ent.updatedAt = ctx.now();
    tx.set(ref, ent); result = { applied: true, ent };
  });
  if (result.applied) { await publish(ctx, uid, result.ent); await syncHousehold(ctx, uid); }
  return result;
}

// Household plan: an "Everything" subscription of a household member covers the partner (source 'household').
async function syncHousehold(ctx, uid) {
  const user = await get(ctx.db, `users/${uid}`); const hid = user && user.householdId; if (!hid) return;
  const ent = await get(ctx.db, `entitlements/${uid}`); if (!ent) return;
  const nowMs = ctx.now(); const own = { b: 0, d: 0, h: 0 };
  for (const s of Object.values(ent.subs || {})) if ((s.bundles || []).length === 3) { const e = subEnd(s, nowMs); for (const b of ['b', 'd', 'h']) if (e > own[b]) own[b] = e; }
  // the founders' owner grant (setOwnerGrant) counts as their own Everything, so their household's shared records stay writable (release 2026-12-18)
  const og = (ent.grants || {}).owner; if (og) for (const b of ['b', 'd', 'h']) if ((og[b] || 0) > own[b]) own[b] = og[b];
  await ctx.db.doc(`households/${hid}`).set({ ent: { b: Math.floor(own.b / 1000), d: Math.floor(own.d / 1000), h: Math.floor(own.h / 1000) } }, { merge: true });
  const members = (await ctx.db.collection(`households/${hid}/members`).get()).docs.map((d) => d.id).filter((m) => m !== uid);
  const anyOwn = own.b || own.d || own.h;
  for (const partner of members.slice(0, 1)) {
    if (!anyOwn && !(await get(ctx.db, `entitlements/${partner}`) || { grants: {} }).grants.household) continue; // nothing to give, nothing to take back
    const pref = ctx.db.doc(`entitlements/${partner}`); let pent;
    await ctx.db.runTransaction(async (tx) => {
      const s = await tx.get(pref); pent = s.exists ? s.data() : { subs: {}, grants: {}, v: 0 };
      const g = (own.b || own.d || own.h) ? { ...own, grantedBy: uid } : undefined;
      if (g) pent.grants.household = g; else delete pent.grants.household;
      pent.effective = compute(pent, nowMs); pent.v = (pent.v || 0) + 1; pent.updatedAt = nowMs; tx.set(pref, pent);
    });
    await publish(ctx, partner, pent);
  }
}

// Grants that are not provider subscriptions: trial (once per account) and owner (set by hand for the two founders).
async function startTrial(ctx, uid) {
  const ref = ctx.db.doc(`entitlements/${uid}`); let ent;
  await ctx.db.runTransaction(async (tx) => {
    const s = await tx.get(ref); const cur = s.exists ? s.data() : { subs: {}, grants: {}, v: 0 };
    if (cur.trialUsed) fail('billing.alreadyUsed');
    const end = ctx.now() + ctx.plans.TRIAL.days * DAY; const g = {}; for (const b of ctx.plans.TRIAL.bundles) g[b] = end;
    cur.grants.trial = g; cur.trialUsed = true; cur.effective = compute(cur, ctx.now()); cur.v = (cur.v || 0) + 1; cur.updatedAt = ctx.now(); tx.set(ref, cur); ent = cur;
  });
  await publish(ctx, uid, ent); return { trialEnd: Math.max(...Object.values(ent.grants.trial)) };
}
async function setOwnerGrant(ctx, uid, untilMs) { // admin script / console only: the two current users get Everything (page 11)
  const ref = ctx.db.doc(`entitlements/${uid}`); const s = await ref.get(); const cur = s.exists ? s.data() : { subs: {}, grants: {}, v: 0 };
  cur.grants.owner = { b: untilMs, d: untilMs, h: untilMs }; cur.effective = compute(cur, ctx.now()); cur.v = (cur.v || 0) + 1; cur.updatedAt = ctx.now(); await ref.set(cur); await publish(ctx, uid, cur); await syncHousehold(ctx, uid); return cur;
}

// Event bookkeeping shared by the three webhook handlers: store the event id first; a repeat is acknowledged and ignored.
async function once(ctx, provider, eventId, fn) {
  const path = `billingEvents/${provider}_${eventId}`; const b = await idem.begin(ctx, path, { extra: { provider, expireAt: ctx.ts(ctx.now() + 400 * DAY) } });
  if (!b.first) return { duplicate: true };
  try { const r = await fn(); await idem.finish(ctx, path, { outcome: (r && r.outcome) || 'applied' }); return r || {}; } catch (e) { await idem.abandon(ctx, path); throw e; }
}
async function uidForLink(ctx, provider, linkId) { const l = await get(ctx.db, `billingLinks/${provider}_${linkId}`); return l ? l.uid : null; }
async function linkOnce(ctx, provider, linkId, uid) { // one purchase belongs to exactly one account; a second account never steals it silently
  const path = `billingLinks/${provider}_${linkId}`; const ok = await require('../lib/store').createOnce(ctx.db, path, { uid, createdAt: ctx.now() });
  if (ok) return { uid, created: true };
  const cur = await get(ctx.db, path); return cur.uid === uid ? { uid, created: false } : { uid: cur.uid, conflict: true, claimant: uid };
}

// Daily sweep (entitlementSweep): recompute accounts whose end time passed or is near, refresh claims, so a lapsed plan loses its claim.
async function sweep(ctx, { shard = '', limit = 200 } = {}) {
  const horizon = Math.floor(ctx.now() / 1000) + 2 * 86400; let n = 0;
  const snap = await ctx.db.collection('entitlements').limit(limit * 5).get();
  for (const d of snap.docs) {
    if (shard && !d.id.startsWith(shard)) continue;
    const ent = d.data(); const eff = compute(ent, ctx.now()); const claimsOutdated = JSON.stringify(eff) !== JSON.stringify(ent.effective);
    const near = ['b', 'd', 'h'].some((b) => eff[b] && eff[b] < horizon) || Object.values(ent.subs || {}).some((s) => s.status === 'past_due');
    if (!claimsOutdated && !near && !(ent.updatedAt && ctx.now() - ent.updatedAt > 5 * DAY)) continue;
    ent.effective = eff; ent.v = (ent.v || 0) + 1; ent.updatedAt = ctx.now(); await ctx.db.doc(`entitlements/${d.id}`).set(ent); await publish(ctx, d.id, ent); await syncHousehold(ctx, d.id); n++;
    if (n >= limit) break;
  }
  ctx.log.info('sweep', { fn: 'entitlementSweep', count: n }); return { refreshed: n };
}
module.exports = { compute, claimFor, applyChange, syncHousehold, startTrial, setOwnerGrant, once, uidForLink, linkOnce, sweep, publish, subEnd, DAY };
