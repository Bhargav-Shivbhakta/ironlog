'use strict';
// App Store Server Notifications V2 + App Store Server API. Docs (read 2026-12-17):
//   payload   https://developer.apple.com/documentation/appstoreservernotifications/responsebodyv2decodedpayload
//   JWS chain https://developer.apple.com/documentation/appstoreservernotifications/jwsdecodedheader  (x5c: leaf, WWDR intermediate, Apple root)
//   data obj  https://developer.apple.com/documentation/appstoreservernotifications/data
// The JWS chain is verified here with node:crypto (no library): leaf signed by intermediate, intermediate by root, root pinned by
// SHA-256 fingerprint (APPLE_ROOT_SHA256, default = Apple Root CA - G3: re-check at https://www.apple.com/certificateauthority/),
// the two Apple marker extensions present, validity dates, then the ES256 signature of the JWS itself.
// Status: built, not tested live. Switch on: secrets APPLE_BUNDLE_ID, APPLE_PRODUCT_MAP ({"productId":"body|day|home|everything"}),
// optionally APPLE_ISSUER_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY (Server API re-check), APPLE_ENV=production|sandbox; flag adapters.apple.enabled.
const crypto = require('node:crypto');
const { fail } = require('../lib/errors');
const http = require('../lib/http');
const store = require('../lib/store');
const E = require('./entitlements');

const APPLE_ROOT_G3_SHA256 = '63:34:3A:BF:B8:9A:6A:03:EB:B5:7E:9B:3F:5F:A7:BE:7C:4F:5C:75:6F:30:17:B3:A8:C4:88:C3:65:3E:91:79';
const OID_LEAF = Buffer.from('2a864886f76364060b01', 'hex');   // 1.2.840.113635.100.6.11.1  Mac App Store Receipt Signing
const OID_WWDR = Buffer.from('2a864886f76364060201', 'hex'); // 1.2.840.113635.100.6.2.1  Apple WWDR intermediate
const b64u = (s) => Buffer.from(s, 'base64url');

function verifyJws(ctx, jws) {
  const parts = String(jws || '').split('.'); if (parts.length !== 3) fail('billing.badSignature');
  let header; try { header = JSON.parse(b64u(parts[0]).toString()); } catch { fail('billing.badSignature'); }
  if (header.alg !== 'ES256' || !Array.isArray(header.x5c) || header.x5c.length !== 3) fail('billing.badSignature');
  let chain; try { chain = header.x5c.map((c) => new crypto.X509Certificate(Buffer.from(c, 'base64'))); } catch { fail('billing.badSignature'); }
  const [leaf, inter, root] = chain; const now = new Date(ctx.now());
  const pin = (ctx.secret('APPLE_ROOT_SHA256') || APPLE_ROOT_G3_SHA256).toUpperCase();
  const okChain = root.fingerprint256 === pin && root.verify(root.publicKey) && inter.verify(root.publicKey) && leaf.verify(inter.publicKey)
    && leaf.raw.includes(OID_LEAF) && inter.raw.includes(OID_WWDR) && chain.every((c) => new Date(c.validFrom) <= now && now <= new Date(c.validTo));
  if (!okChain) fail('billing.badSignature');
  const ok = crypto.verify('sha256', Buffer.from(`${parts[0]}.${parts[1]}`), { key: leaf.publicKey, dsaEncoding: 'ieee-p1363' }, b64u(parts[2]));
  if (!ok) fail('billing.badSignature');
  try { return JSON.parse(b64u(parts[1]).toString()); } catch { fail('billing.badSignature'); }
}

const productMap = (ctx) => { try { return JSON.parse(ctx.secret('APPLE_PRODUCT_MAP') || '{}'); } catch { return {}; } };
function patchFor(ctx, type, subtype, tx, renewal) {
  const exp = tx.expiresDate || 0; const g = ctx.plans.GRACE_DAYS.apple * 86400e3;
  switch (type) {
    case 'SUBSCRIBED': case 'DID_RENEW': case 'OFFER_REDEEMED': case 'RENEWAL_EXTENDED': case 'PRICE_INCREASE': case 'DID_CHANGE_RENEWAL_PREF': case 'REFUND_REVERSED':
      return { status: 'active', expiresAt: exp, graceUntil: 0 };
    case 'DID_CHANGE_RENEWAL_STATUS': return subtype === 'AUTO_RENEW_DISABLED' ? { status: 'canceled', expiresAt: exp } : { status: 'active', expiresAt: exp };
    case 'DID_FAIL_TO_RENEW': return subtype === 'GRACE_PERIOD' ? { status: 'past_due', expiresAt: exp, graceUntil: (renewal && renewal.gracePeriodExpiresDate) || exp + g } : { status: 'on_hold', expiresAt: exp };
    case 'GRACE_PERIOD_EXPIRED': return { status: 'on_hold', expiresAt: exp };
    case 'EXPIRED': return { status: 'expired', expiresAt: exp };
    case 'REFUND': return { status: 'refunded', expiresAt: 0 };
    case 'REVOKE': return { status: 'revoked', expiresAt: 0 };
    default: return null; // TEST, CONSUMPTION_REQUEST, REFUND_DECLINED, RENEWAL_EXTENSION summaries, external purchase: nothing to change
  }
}
function checkApp(ctx, bundleId, environment) {
  const want = ctx.secret('APPLE_BUNDLE_ID'); if (!want) fail('billing.off');
  if (bundleId !== want) fail('billing.badSignature');
  const prod = (ctx.secret('APPLE_ENV') || 'production') === 'production';
  if (prod && environment !== 'Production') fail('billing.badSignature'); // a sandbox purchase never grants in production
}

async function resolveUid(ctx, tx) {
  if (tx.appAccountToken) { const l = await store.get(ctx.db, `billingLinks/appleAcct_${String(tx.appAccountToken).toLowerCase()}`); if (l) return l.uid; }
  return E.uidForLink(ctx, 'apple', tx.originalTransactionId);
}
async function applyTx(ctx, uid, tx, patch, eventTime) {
  const key = productMap(ctx)[tx.productId]; if (!key) { ctx.log.warn('unknown product', { fn: 'appleNotifications', provider: 'apple' }); return { outcome: 'unknown-product' }; }
  const lk = await E.linkOnce(ctx, 'apple', tx.originalTransactionId, uid); if (lk.conflict) return { outcome: 'conflict' };
  const r = await E.applyChange(ctx, uid, { provider: 'apple', linkId: tx.originalTransactionId, productKey: key, bundles: ctx.plans.PRODUCT_BUNDLES[key], eventTime, patch });
  return { outcome: r.applied ? 'applied' : r.reason };
}

async function handleNotification(ctx, { signedPayload }) {
  const n = verifyJws(ctx, signedPayload); // throws billing.badSignature before anything is read or written
  const data = n.data; if (!n.notificationUUID) fail('input.invalid');
  if (!data) return { outcome: 'ignored' }; // summary / external purchase notifications carry no `data`
  checkApp(ctx, data.bundleId, data.environment);
  return E.once(ctx, 'apple', n.notificationUUID, async () => {
    ctx.log.info('event', { fn: 'appleNotifications', provider: 'apple', eventType: `${n.notificationType}${n.subtype ? `:${n.subtype}` : ''}`.slice(0, 60), eventId: n.notificationUUID });
    const tx = data.signedTransactionInfo ? verifyJws(ctx, data.signedTransactionInfo) : null; if (!tx) return { outcome: 'ignored' };
    const renewal = data.signedRenewalInfo ? verifyJws(ctx, data.signedRenewalInfo) : null;
    const patch = patchFor(ctx, n.notificationType, n.subtype, tx, renewal); if (!patch) return { outcome: 'ignored' };
    if (tx.revocationDate && patch.status !== 'refunded') { patch.status = 'refunded'; patch.expiresAt = 0; }
    const uid = await resolveUid(ctx, tx); if (!uid) return { outcome: 'unlinked' };
    return applyTx(ctx, uid, tx, patch, n.signedDate || ctx.now());
  });
}

// The app sends the StoreKit 2 signed transaction after a purchase. We never trust "purchase succeeded" from the app alone.
async function refreshEntitlement(ctx, uid, { signedTransaction }) {
  const tx = verifyJws(ctx, signedTransaction); checkApp(ctx, tx.bundleId, tx.environment);
  if (tx.appAccountToken) { const l = await store.get(ctx.db, `billingLinks/appleAcct_${String(tx.appAccountToken).toLowerCase()}`); if (!l || l.uid !== uid) fail('billing.alreadyUsed'); }
  else if ((await E.uidForLink(ctx, 'apple', tx.originalTransactionId)) !== uid) fail('billing.alreadyUsed');
  let exp = tx.expiresDate || 0; let status = 'active';
  if (ctx.secret('APPLE_PRIVATE_KEY')) { // re-check with Apple's own records
    const s = await serverApiStatus(ctx, tx.originalTransactionId, tx.environment);
    if (!s) fail('billing.providerDown');
    exp = s.expiresDate || exp; status = ({ 1: 'active', 2: 'expired', 3: 'on_hold', 4: 'past_due', 5: 'revoked' })[s.status] || 'expired';
  } else if (exp < ctx.now()) status = 'expired';
  const r = await applyTx(ctx, uid, tx, { status, expiresAt: status === 'revoked' ? 0 : exp, ...(status === 'past_due' ? { graceUntil: exp + ctx.plans.GRACE_DAYS.apple * 86400e3 } : {}) }, tx.signedDate || ctx.now());
  return { outcome: r.outcome };
}

function apiJwt(ctx) {
  const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'); const iat = Math.floor(ctx.now() / 1000);
  const head = b({ alg: 'ES256', kid: ctx.secret('APPLE_KEY_ID'), typ: 'JWT' }); const body = b({ iss: ctx.secret('APPLE_ISSUER_ID'), iat, exp: iat + 1800, aud: 'appstoreconnect-v1', bid: ctx.secret('APPLE_BUNDLE_ID') });
  const sig = crypto.sign('sha256', Buffer.from(`${head}.${body}`), { key: ctx.secret('APPLE_PRIVATE_KEY'), dsaEncoding: 'ieee-p1363' }).toString('base64url');
  return `${head}.${body}.${sig}`;
}
async function serverApiStatus(ctx, originalTransactionId, environment) {
  const host = environment === 'Sandbox' ? 'api.storekit-sandbox.itunes.apple.com' : 'api.storekit.itunes.apple.com';
  const r = await http.call(ctx, { url: `https://${host}/inApps/v1/subscriptions/${encodeURIComponent(originalTransactionId)}`, headers: { authorization: `Bearer ${apiJwt(ctx)}` }, retries: 1 });
  if (!r.ok || !r.json) return null;
  const last = (((r.json.data || [])[0] || {}).lastTransactions || []).find((t) => t.originalTransactionId === originalTransactionId); if (!last) return null;
  return { status: last.status, ...verifyJws(ctx, last.signedTransactionInfo) };
}
module.exports = { verifyJws, handleNotification, refreshEntitlement, patchFor, APPLE_ROOT_G3_SHA256 };
