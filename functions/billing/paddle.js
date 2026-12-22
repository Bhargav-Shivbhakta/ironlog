'use strict';
// Paddle Billing webhooks + API. Docs (read 2026-12-17):
//   signature  https://developer.paddle.com/webhooks/about/signature-verification   (Paddle-Signature: ts=<unix>;h1=<hex>, HMAC-SHA256 over "<ts>:<raw body>")
//   API        https://developer.paddle.com/api-reference/overview                    (GET /subscriptions/{id}, POST /customers/{id}/portal-sessions)
// Status: built, not tested live. Switch on: set secrets PADDLE_WEBHOOK_SECRET, PADDLE_API_KEY, PADDLE_PRICE_MAP ({"pri_...":"body|day|home|everything"}),
// PADDLE_ENV=sandbox|production, then flag adapters.paddle.enabled=true. The one-click live test is `adapterSelfTest {adapter:'paddle'}`.
const { fail } = require('../lib/errors');
const { hmacHex, safeEqual } = require('../lib/crypto');
const http = require('../lib/http');
const E = require('./entitlements');

const BASE = { sandbox: 'https://sandbox-api.paddle.com', production: 'https://api.paddle.com' };
const TOLERANCE_SEC = 5; // the docs' SDK default; ENTITLEMENTS says 5 minutes. Retries are re-signed, so the strict value is safe. Config: PADDLE_TOLERANCE_SEC.

function parseSig(h) {
  const out = { ts: null, h1: [] };
  for (const part of String(h || '').split(';')) { const i = part.indexOf('='); if (i < 0) continue; const k = part.slice(0, i).trim(); const v = part.slice(i + 1).trim(); if (k === 'ts') out.ts = v; else if (k === 'h1') out.h1.push(v); }
  return out;
}
function verifySignature(ctx, header, rawBody) {
  const secret = ctx.secret('PADDLE_WEBHOOK_SECRET'); if (!secret) fail('billing.off');
  const { ts, h1 } = parseSig(header); if (!ts || !h1.length || !/^\d+$/.test(ts)) fail('billing.badSignature');
  const tol = Number(ctx.secret('PADDLE_TOLERANCE_SEC')) || TOLERANCE_SEC;
  if (Math.abs(ctx.now() / 1000 - Number(ts)) > tol) fail('billing.stale');
  const want = hmacHex(secret, `${ts}:${rawBody}`);
  if (!h1.some((x) => safeEqual(x, want))) fail('billing.badSignature'); // several h1 values appear while secrets rotate
}
const priceMap = (ctx) => { try { return JSON.parse(ctx.secret('PADDLE_PRICE_MAP') || '{}'); } catch { return {}; } };
function bundlesFor(ctx, items) {
  const map = priceMap(ctx); const keys = []; const b = new Set();
  for (const it of items || []) { const k = map[(it.price && it.price.id) || it.price_id]; if (k && ctx.plans.PRODUCT_BUNDLES[k]) { keys.push(k); ctx.plans.PRODUCT_BUNDLES[k].forEach((x) => b.add(x)); } }
  return { productKey: keys[0] || null, bundles: [...b] };
}
const t = (s) => (s ? Date.parse(s) : 0);

// Pure: Paddle subscription object -> patch for the entitlement reducer.
function patchFrom(ctx, sub, eventTimeMs, prev) {
  const ends = t(sub.current_billing_period && sub.current_billing_period.ends_at) || t(sub.next_billed_at);
  const cancelAt = sub.scheduled_change && sub.scheduled_change.action === 'cancel' ? t(sub.scheduled_change.effective_at) : 0;
  const grace = ctx.plans.GRACE_DAYS.paddle * E.DAY;
  switch (sub.status) {
    case 'active': return cancelAt ? { status: 'canceled', expiresAt: cancelAt } : { status: 'active', expiresAt: ends };
    case 'trialing': return { status: 'trialing', expiresAt: ends };
    case 'past_due': return { status: 'past_due', expiresAt: ends, graceUntil: prev && prev.status === 'past_due' && prev.graceUntil ? prev.graceUntil : eventTimeMs + grace };
    case 'paused': return { status: 'on_hold', expiresAt: ends };
    case 'canceled': return { status: 'expired', expiresAt: 0 };
    default: return null;
  }
}

async function fetchSubscription(ctx, id) { // truth from Paddle itself, not from the webhook body alone (ENTITLEMENTS 3.2)
  const key = ctx.secret('PADDLE_API_KEY'); if (!key) return null;
  const r = await http.call(ctx, { url: `${BASE[ctx.secret('PADDLE_ENV') === 'production' ? 'production' : 'sandbox']}/subscriptions/${encodeURIComponent(id)}`, headers: { authorization: `Bearer ${key}` }, retries: 1 });
  if (r.status === 404) return { gone: true };
  if (r.error || r.status >= 500 || r.status === 429) fail('billing.providerDown'); // answer an error so Paddle retries
  if (r.status === 401 || r.status === 403) fail('billing.providerDown');          // our key is wrong: alert, and Paddle keeps retrying
  if (!r.ok || !r.json || !r.json.data) fail('billing.providerDown');
  return r.json.data;
}

async function handleWebhook(ctx, { signature, rawBody }) {
  verifySignature(ctx, signature, rawBody);
  let ev; try { ev = JSON.parse(rawBody); } catch { fail('input.invalid'); }
  if (!ev || !ev.event_id || !ev.event_type || !ev.data) fail('input.invalid');
  const eventTime = t(ev.occurred_at) || ctx.now();
  return E.once(ctx, 'paddle', ev.event_id, async () => {
    const type = ev.event_type; const d = ev.data;
    ctx.log.info('event', { fn: 'billingWebhook', provider: 'paddle', eventType: type, eventId: ev.event_id });
    if (type.startsWith('adjustment.')) return refund(ctx, d, eventTime);
    if (!type.startsWith('subscription.')) return { outcome: 'ignored' };
    let sub = d;
    const live = await fetchSubscription(ctx, d.id).catch((e) => { throw e; });
    if (live && live.gone) return { outcome: 'ignored-gone' };
    if (live) sub = { ...d, ...live };
    let uid = await E.uidForLink(ctx, 'paddle', d.id);
    const billingId = sub.custom_data && sub.custom_data.billingId;
    if (!uid && billingId) { const l = await require('../lib/store').get(ctx.db, `billingLinks/billingId_${billingId}`); uid = l && l.uid; if (uid) await E.linkOnce(ctx, 'paddle', d.id, uid); }
    if (!uid) { ctx.log.warn('no link', { fn: 'billingWebhook', provider: 'paddle', eventId: ev.event_id }); return { outcome: 'unlinked' }; }
    const cur = (await require('../lib/store').get(ctx.db, `entitlements/${uid}`)) || {}; const prev = (cur.subs || {})[`paddle_${d.id}`];
    const patch = patchFrom(ctx, sub, eventTime, prev); if (!patch) return { outcome: 'ignored-status' };
    const { productKey, bundles } = bundlesFor(ctx, sub.items);
    if (!bundles.length && !prev) { ctx.log.warn('unknown price', { fn: 'billingWebhook', provider: 'paddle' }); return { outcome: 'unknown-price' }; }
    const r = await E.applyChange(ctx, uid, { provider: 'paddle', linkId: d.id, productKey, bundles: bundles.length ? bundles : undefined, eventTime, patch: { ...patch, customerId: sub.customer_id } });
    return { outcome: r.applied ? 'applied' : r.reason };
  });
}
// A full refund or chargeback ends the bundle at once (functions); rules follow within the token's hour.
async function refund(ctx, adj, eventTime) {
  const approved = adj.status === 'approved' && ['refund', 'chargeback'].includes(adj.action) && (adj.type ? adj.type === 'full' : true);
  if (!approved || !adj.subscription_id) return { outcome: 'ignored' };
  const uid = await E.uidForLink(ctx, 'paddle', adj.subscription_id); if (!uid) return { outcome: 'unlinked' };
  const r = await E.applyChange(ctx, uid, { provider: 'paddle', linkId: adj.subscription_id, eventTime, patch: { status: 'refunded', expiresAt: 0, graceUntil: 0 } });
  return { outcome: r.applied ? 'refunded' : r.reason };
}

// Callables -------------------------------------------------------------------------------------------------------------
async function newBillingId(ctx, uid) { // random per account; sent to the checkout as custom_data.billingId (never the uid)
  const s = await ctx.db.collection('billingLinks').where('uid', '==', uid).where('kind', '==', 'billingId').limit(1).get();
  if (!s.empty) return { billingId: s.docs[0].id.replace('billingId_', '') };
  const id = ctx.id().replace(/-/g, ''); await ctx.db.doc(`billingLinks/billingId_${id}`).create({ uid, kind: 'billingId', createdAt: ctx.now() }); return { billingId: id };
}
async function portalLink(ctx, uid) {
  const ent = await require('../lib/store').get(ctx.db, `entitlements/${uid}`); const sub = Object.values((ent && ent.subs) || {}).find((s) => s.provider === 'paddle' && s.customerId);
  if (!sub) fail('not.found');
  const key = ctx.secret('PADDLE_API_KEY'); if (!key) fail('billing.off');
  const r = await http.call(ctx, { url: `${BASE[ctx.secret('PADDLE_ENV') === 'production' ? 'production' : 'sandbox']}/customers/${encodeURIComponent(sub.customerId)}/portal-sessions`, method: 'POST', headers: { authorization: `Bearer ${key}` }, json: { subscription_ids: [sub.linkId] }, retries: 1 });
  const url = r.ok && r.json && r.json.data && r.json.data.urls && r.json.data.urls.general && r.json.data.urls.general.overview;
  if (!url) fail(r.status === 429 ? 'billing.providerDown' : 'billing.providerDown');
  return { url };
}
// Account deletion (data-rights/deletion.js runDeletion): every Paddle plan of the account that would bill again is cancelled at once
// (POST /subscriptions/{id}/cancel, effective_from "immediately"; developer.paddle.com/api-reference/subscriptions/cancel-subscription).
// A plan already set to end (our status 'canceled') or ended bills nothing more and is left alone. A 404, or a plan Paddle already shows
// as canceled, counts as done. Anything else throws, so the deletion waits and is retried rather than leave a plan billing a deleted person.
const BILLS_AGAIN = new Set(['active', 'trialing', 'past_due', 'on_hold']);
async function cancelForDeletion(ctx, uid) {
  const ent = await require('../lib/store').get(ctx.db, `entitlements/${uid}`);
  const subs = Object.values((ent && ent.subs) || {}).filter((x) => x.provider === 'paddle' && x.linkId && BILLS_AGAIN.has(x.status));
  if (!subs.length) return { cancelled: 0 };
  const key = ctx.secret('PADDLE_API_KEY'); if (!key) fail('billing.off');
  const base = BASE[ctx.secret('PADDLE_ENV') === 'production' ? 'production' : 'sandbox']; let n = 0;
  for (const x of subs) {
    const r = await http.call(ctx, { url: `${base}/subscriptions/${encodeURIComponent(x.linkId)}/cancel`, method: 'POST', headers: { authorization: `Bearer ${key}` }, json: { effective_from: 'immediately' }, retries: 2 });
    if (r.ok || r.status === 404) { n += 1; continue; }
    const live = await fetchSubscription(ctx, x.linkId).catch(() => null);
    if (live && (live.gone || live.status === 'canceled')) { n += 1; continue; }
    ctx.log.warn('paddle.cancelFailed', { fn: 'runDeletion', uid, status: r.status, outcome: 'error' });
    fail('billing.providerDown');
  }
  ctx.log.info('paddle.cancelled', { fn: 'runDeletion', uid, count: n, outcome: 'ok' });
  return { cancelled: n };
}
async function selfTest(ctx) { // one-click live test: reads one page of products with the API key (no money, no writes)
  const key = ctx.secret('PADDLE_API_KEY'); if (!key) return { ok: false, code: 'billing.off' };
  const r = await http.call(ctx, { url: `${BASE[ctx.secret('PADDLE_ENV') === 'production' ? 'production' : 'sandbox']}/event-types`, headers: { authorization: `Bearer ${key}` } });
  return r.ok ? { ok: true } : { ok: false, code: http.genericCode('billing', r) };
}
module.exports = { handleWebhook, verifySignature, parseSig, patchFrom, newBillingId, portalLink, selfTest, fetchSubscription, cancelForDeletion };
