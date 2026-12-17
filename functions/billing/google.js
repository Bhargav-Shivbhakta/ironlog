'use strict';
// Google Play real-time developer notifications (Pub/Sub push) + Play Developer API. Docs (read 2026-12-17):
//   RTDN shape + notificationType values  https://developer.android.com/google/play/billing/rtdn-reference
//   subscriptionsv2 resource (states)     https://developers.google.com/android-publisher/api-ref/rest/v3/purchases.subscriptionsv2
//   lifecycle, acknowledgement            https://developer.android.com/google/play/billing/lifecycle/subscriptions
// The notification is only a hint: we always fetch the purchase from the API. The Pub/Sub push must carry a Google-signed OIDC token
// for our push service account (verified by ctx.oidc, which wraps google-auth-library in production).
// Status: built, not tested live. Switch on: secrets GOOGLE_PACKAGE_NAME, GOOGLE_PRODUCT_MAP, GOOGLE_PUSH_AUDIENCE, GOOGLE_PUSH_SA (service
// account email on the push subscription); the functions service account needs the Play "view financial data / manage orders" role; flag adapters.google.enabled.
const { fail } = require('../lib/errors');
const { sha256 } = require('../lib/crypto');
const http = require('../lib/http');
const store = require('../lib/store');
const E = require('./entitlements');

const API = 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications';
const productMap = (ctx) => { try { return JSON.parse(ctx.secret('GOOGLE_PRODUCT_MAP') || '{}'); } catch { return {}; } };
const t = (s) => (s ? Date.parse(s) : 0);

function patchFromState(ctx, p) {
  const li = (p.lineItems || [])[0] || {}; const exp = t(li.expiryTime); const auto = li.autoRenewingPlan && li.autoRenewingPlan.autoRenewEnabled;
  switch (p.subscriptionState) {
    case 'SUBSCRIPTION_STATE_ACTIVE': return auto === false ? { status: 'canceled', expiresAt: exp } : { status: 'active', expiresAt: exp, graceUntil: 0 };
    case 'SUBSCRIPTION_STATE_CANCELED': return { status: 'canceled', expiresAt: exp };
    case 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD': return { status: 'past_due', expiresAt: exp, graceUntil: exp };
    case 'SUBSCRIPTION_STATE_ON_HOLD': case 'SUBSCRIPTION_STATE_PAUSED': return { status: 'on_hold', expiresAt: exp };
    case 'SUBSCRIPTION_STATE_EXPIRED': return { status: 'expired', expiresAt: exp };
    default: return null; // PENDING, PENDING_PURCHASE_CANCELED, UNSPECIFIED: nothing is owed yet
  }
}
async function getPurchase(ctx, pkg, token) {
  const at = await ctx.googleToken('https://www.googleapis.com/auth/androidpublisher'); if (!at) fail('billing.providerDown');
  const r = await http.call(ctx, { url: `${API}/${encodeURIComponent(pkg)}/purchases/subscriptionsv2/tokens/${encodeURIComponent(token)}`, headers: { authorization: `Bearer ${at}` }, retries: 1 });
  if (r.status === 404 || r.status === 410 || r.status === 400) return null;           // not a purchase we know: no grant
  if (!r.ok || !r.json) fail('billing.providerDown');                                  // 401/403 (our credentials), 429, 5xx: Pub/Sub retries
  return r.json;
}
async function acknowledge(ctx, pkg, productId, token) {
  const at = await ctx.googleToken('https://www.googleapis.com/auth/androidpublisher');
  const r = await http.call(ctx, { url: `${API}/${encodeURIComponent(pkg)}/purchases/subscriptions/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(token)}:acknowledge`, method: 'POST', headers: { authorization: `Bearer ${at}` }, json: {}, retries: 1 });
  if (!r.ok && r.status !== 400) fail('billing.providerDown'); // 400 = already acknowledged
}
async function uidFor(ctx, p, token) {
  const acct = p.externalAccountIdentifiers && p.externalAccountIdentifiers.obfuscatedExternalAccountId;
  if (acct) { const l = await store.get(ctx.db, `billingLinks/googleAcct_${acct}`); if (l) return l.uid; }
  const own = await E.uidForLink(ctx, 'google', sha256(token)); if (own) return own;
  if (p.linkedPurchaseToken) return E.uidForLink(ctx, 'google', sha256(p.linkedPurchaseToken)); // upgrade / re-signup keeps the same person
  return null;
}
async function applyPurchase(ctx, uid, token, p, eventTime) {
  const li = (p.lineItems || [])[0] || {}; const key = productMap(ctx)[li.productId]; if (!key) { ctx.log.warn('unknown product', { fn: 'googleRtdn', provider: 'google' }); return { outcome: 'unknown-product' }; }
  const patch = patchFromState(ctx, p); if (!patch) return { outcome: 'ignored-state' };
  const linkId = sha256(token); const lk = await E.linkOnce(ctx, 'google', linkId, uid); if (lk.conflict) return { outcome: 'conflict' };
  if (p.acknowledgementState === 'ACKNOWLEDGEMENT_STATE_PENDING' && ['active', 'canceled', 'past_due'].includes(patch.status)) await acknowledge(ctx, ctx.secret('GOOGLE_PACKAGE_NAME'), li.productId, token);
  const r = await E.applyChange(ctx, uid, { provider: 'google', linkId, productKey: key, bundles: ctx.plans.PRODUCT_BUNDLES[key], eventTime, patch });
  return { outcome: r.applied ? 'applied' : r.reason, acknowledged: p.acknowledgementState === 'ACKNOWLEDGEMENT_STATE_PENDING' };
}

async function handlePush(ctx, { authorization, body }) {
  const pkg = ctx.secret('GOOGLE_PACKAGE_NAME'); if (!pkg) fail('billing.off');
  const claims = await ctx.oidc.verify(authorization, { audience: ctx.secret('GOOGLE_PUSH_AUDIENCE'), email: ctx.secret('GOOGLE_PUSH_SA') });
  if (!claims) fail('billing.badSignature');
  const m = body && body.message; if (!m || !m.data || !m.messageId) fail('input.invalid');
  let n; try { n = JSON.parse(Buffer.from(m.data, 'base64').toString('utf8')); } catch { fail('input.invalid'); }
  if (n.packageName !== pkg) fail('billing.badSignature');
  if (n.testNotification) return { outcome: 'test' };
  const eventTime = Number(n.eventTimeMillis) || ctx.now();
  return E.once(ctx, 'google', m.messageId, async () => {
    const s = n.subscriptionNotification; const v = n.voidedPurchaseNotification;
    ctx.log.info('event', { fn: 'googleRtdn', provider: 'google', eventType: s ? `sub:${s.notificationType}` : v ? 'voided' : 'other', eventId: m.messageId });
    if (v) { // refund / chargeback: end the bundle at once
      if (v.productType && Number(v.productType) !== 1) return { outcome: 'ignored' };
      const uid = await E.uidForLink(ctx, 'google', sha256(v.purchaseToken)); if (!uid) return { outcome: 'unlinked' };
      const r = await E.applyChange(ctx, uid, { provider: 'google', linkId: sha256(v.purchaseToken), eventTime, patch: { status: 'refunded', expiresAt: 0, graceUntil: 0 } }); return { outcome: r.applied ? 'refunded' : r.reason };
    }
    if (!s) return { outcome: 'ignored' };
    const p = await getPurchase(ctx, pkg, s.purchaseToken); if (!p) return { outcome: 'not-found' };
    const uid = await uidFor(ctx, p, s.purchaseToken); if (!uid) return { outcome: 'unlinked' };
    return applyPurchase(ctx, uid, s.purchaseToken, p, eventTime);
  });
}
// The app sends the purchase token after Play Billing succeeds; we verify it with the API, check it belongs to this account, acknowledge.
async function refreshEntitlement(ctx, uid, { purchaseToken }) {
  const pkg = ctx.secret('GOOGLE_PACKAGE_NAME'); if (!pkg) fail('billing.off'); if (typeof purchaseToken !== 'string' || purchaseToken.length > 1000) fail('input.invalid');
  const p = await getPurchase(ctx, pkg, purchaseToken); if (!p) fail('not.found');
  const acct = p.externalAccountIdentifiers && p.externalAccountIdentifiers.obfuscatedExternalAccountId;
  if (acct) { const l = await store.get(ctx.db, `billingLinks/googleAcct_${acct}`); if (!l || l.uid !== uid) fail('billing.alreadyUsed'); } else fail('billing.alreadyUsed');
  return applyPurchase(ctx, uid, purchaseToken, p, ctx.now());
}
module.exports = { handlePush, refreshEntitlement, patchFromState };
