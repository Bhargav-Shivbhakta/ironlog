'use strict';
const { NAME: BRAND_NAME } = require('../config/brand');
// Plaid (US/CA and some EU). Docs (read 2026-12-17):
//   link token      https://plaid.com/docs/api/link/            POST /link/token/create {client_name, language, country_codes, user:{client_user_id}, products, webhook, transactions:{days_requested}} -> {link_token, expiration}
//   transactions    https://plaid.com/docs/api/products/transactions/   POST /transactions/sync {access_token, cursor, count<=500} -> {added, modified, removed, next_cursor, has_more}
//                   (restart the whole loop from the first cursor on TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION; positive amount = money out)
//   webhooks        https://plaid.com/docs/api/webhooks/webhook-verification/   Plaid-Verification JWT (ES256, kid) -> POST /webhook_verification_key/get {key_id} -> JWK; iat <= 5 min; request_body_sha256 == sha256(raw body)
//   exchange/remove /item/public_token/exchange {public_token} -> {access_token, item_id}; /item/remove {access_token}   (CONFIRMED 2026-12-17 at https://plaid.com/docs/api/items: exchange answers {access_token, item_id, request_id}; remove answers {request_id}; was: shapes from Plaid's public reference, confirmed by the live sandbox test)
// Base URLs: https://sandbox.plaid.com | https://production.plaid.com. Auth in the JSON body (client_id, secret).
// Status: built, not tested live. Switch on: secrets PLAID_CLIENT_ID, PLAID_SECRET, ENC_KEY_1; flag adapters.plaid = {enabled:true, env:'sandbox'}; PLAID_WEBHOOK_URL. Live test: adapterSelfTest {adapter:'plaid'} (sandbox: creates a link token).
const crypto = require('node:crypto');
const { fail } = require('../lib/errors');
const { encrypt, decrypt, sha256, safeEqual } = require('../lib/crypto');
const http = require('../lib/http');
const store = require('../lib/store');
const base = require('./base');

const URLS = { sandbox: 'https://sandbox.plaid.com', production: 'https://production.plaid.com' };
const SECRETS = ['PLAID_CLIENT_ID', 'PLAID_SECRET', 'ENC_KEY_1'];
const kid = (ctx) => ctx.secret('ENC_CURRENT_KID') || '1';

const special = (r) => {
  const e = r.json; if (!e || !e.error_code) return r.status === 429 ? 'bank.rateLimited' : null;
  const c = e.error_code;
  if (['INVALID_API_KEYS', 'INVALID_CLIENT_ID', 'INVALID_SECRET', 'UNAUTHORIZED_ENVIRONMENT', 'ACCESS_NOT_GRANTED', 'PRODUCTS_NOT_ENABLED', 'INVALID_PRODUCT'].includes(c)) return 'bank.badKey';
  if (c === 'RATE_LIMIT_EXCEEDED' || e.error_type === 'RATE_LIMIT_EXCEEDED' || r.status === 429) return 'bank.rateLimited';
  if (['ITEM_LOGIN_REQUIRED', 'ADDITIONAL_CONSENT_REQUIRED', 'ITEM_LOCKED', 'USER_PERMISSION_REVOKED', 'ACCESS_NOT_GRANTED_BY_USER'].includes(c)) return 'bank.reauth';
  if (c === 'PRODUCT_NOT_READY') return 'bank.notReady';
  if (['INSTITUTION_DOWN', 'INSTITUTION_NOT_RESPONDING', 'INSTITUTION_NO_LONGER_SUPPORTED', 'INTERNAL_SERVER_ERROR', 'PLANNED_MAINTENANCE'].includes(c) || e.error_type === 'INSTITUTION_ERROR' || e.error_type === 'API_ERROR') return 'bank.down';
  if (['INVALID_PUBLIC_TOKEN', 'INVALID_ACCESS_TOKEN', 'INVALID_REQUEST', 'INVALID_FIELD', 'MISSING_FIELDS', 'INVALID_INPUT'].includes(c) || e.error_type === 'INVALID_REQUEST' || e.error_type === 'INVALID_INPUT') return c === 'INVALID_ACCESS_TOKEN' ? 'bank.reauth' : 'bank.badRequest';
  return null;
};
async function api(ctx, path, body) {
  const f = await base.requireOn(ctx, 'plaid', 'bank', SECRETS);
  const r = await http.call(ctx, { url: `${URLS[f.env === 'production' ? 'production' : 'sandbox']}${path}`, method: 'POST', json: { client_id: ctx.secret('PLAID_CLIENT_ID'), secret: ctx.secret('PLAID_SECRET'), ...body }, retries: 1, timeoutMs: 20000 });
  base.check(ctx, 'bank', 'plaid', r, special); if (!r.json) fail('bank.malformed'); return r.json;
}

async function createLinkToken(ctx, uid, { update = null } = {}) {
  const body = { client_name: BRAND_NAME, language: 'en', country_codes: ['US', 'CA', 'GB'], user: { client_user_id: sha256(`plaid|${uid}`).slice(0, 32) }, products: ['transactions'], transactions: { days_requested: 365 } };
  const hook = ctx.secret('PLAID_WEBHOOK_URL'); if (hook) body.webhook = hook;
  if (update) { const item = await store.get(ctx.db, `bankItems/${update}`); if (!item || item.uid !== uid) fail('not.found'); body.access_token = decrypt(ctx.secret, item.access, uid); delete body.products; } // update mode (re-login)
  const j = await api(ctx, '/link/token/create', body); if (!j.link_token) fail('bank.malformed'); return { linkToken: j.link_token, expiration: j.expiration };
}
async function exchange(ctx, uid, publicToken, institution) {
  if (typeof publicToken !== 'string' || !/^public-[\w-]{10,200}$/.test(publicToken)) fail('input.invalid');
  const j = await api(ctx, '/item/public_token/exchange', { public_token: publicToken }); if (!j.access_token || !j.item_id) fail('bank.malformed');
  const id = `${uid}_${j.item_id}`;
  await ctx.db.doc(`bankItems/${id}`).set({ uid, provider: 'plaid', itemId: j.item_id, access: encrypt(ctx.secret, kid(ctx), j.access_token, uid), cursor: '', status: 'ok', institution: typeof institution === 'string' ? institution.slice(0, 60) : null, createdAt: ctx.now() });
  return { itemId: id };
}
// Plaid amount: positive = money out. We store minor units with the Budget convention: negative = money out.
const norm = (t) => ({ id: `plaid_${t.transaction_id}`, accountId: t.account_id, date: t.date, amountMinor: -Math.round(t.amount * 100), currency: t.iso_currency_code || t.unofficial_currency_code || 'USD', name: String(t.merchant_name || t.name || '').slice(0, 80), pending: !!t.pending, category: t.personal_finance_category ? String(t.personal_finance_category.primary || '').toLowerCase() : null, replaces: t.pending_transaction_id ? `plaid_${t.pending_transaction_id}` : null });

async function sync(ctx, uid, itemKey) {
  const ref = ctx.db.doc(`bankItems/${itemKey}`); const item = await store.get(ctx.db, `bankItems/${itemKey}`); if (!item || item.uid !== uid || item.provider !== 'plaid') fail('not.found');
  if (item.status === 'reauth') fail('bank.reauth');
  const access = decrypt(ctx.secret, item.access, uid); let cursor = item.cursor || ''; const startCursor = cursor; let added = []; let modified = []; let removed = []; let restarts = 0;
  for (;;) {
    let j; try { j = await api(ctx, '/transactions/sync', { access_token: access, cursor, count: 500 }); } catch (e) {
      if (e.code === 'bank.reauth') { await ref.set({ status: 'reauth' }, { merge: true }); throw e; }
      if (e.extra && e.extra.providerCode === 'TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION' && restarts < 3) { restarts++; cursor = startCursor; added = []; modified = []; removed = []; continue; } throw e;
    }
    added.push(...(j.added || [])); modified.push(...(j.modified || [])); removed.push(...(j.removed || []));
    if (!Array.isArray(j.added) || typeof j.next_cursor !== 'string') fail('bank.malformed'); cursor = j.next_cursor; if (!j.has_more) break;
  }
  return commit(ctx, uid, ref, cursor, added.map(norm), modified.map(norm), removed.map((x) => `plaid_${x.transaction_id}`));
}
async function commit(ctx, uid, ref, cursor, add, mod, rem) { // function-written feed; the person's app accepts items into `transactions` through the Budget engine (F8)
  const col = `users/${uid}/bankFeed`;
  for (const t of [...add, ...mod]) await ctx.db.doc(`${col}/${t.id}`).set({ ...t, owner: uid, syncedAt: ctx.now() });
  for (const id of rem) await ctx.db.doc(`${col}/${id}`).set({ removed: true, syncedAt: ctx.now() }, { merge: true });
  await ref.set({ cursor, lastSyncAt: ctx.now(), status: 'ok' }, { merge: true }); // cursor moves only after the feed is written: a crash replays the same page (idempotent ids)
  return { added: add.length, modified: mod.length, removed: rem.length };
}
async function unlink(ctx, uid, itemKey) {
  const item = await store.get(ctx.db, `bankItems/${itemKey}`); if (!item || item.uid !== uid) fail('not.found');
  try { await api(ctx, '/item/remove', { access_token: decrypt(ctx.secret, item.access, uid) }); } catch (e) { if (!['bank.reauth', 'bank.badRequest'].includes(e.code)) throw e; } // already gone at Plaid is fine
  await ctx.db.doc(`bankItems/${itemKey}`).delete(); return { removed: true };
}

// Webhook: Plaid-Verification JWT. Key fetched by kid and cached; algorithm pinned to ES256; body hash compared in constant time.
async function verifyWebhook(ctx, header, raw) {
  if (!header) fail('billing.badSignature'); const p = String(header).split('.'); if (p.length !== 3) fail('billing.badSignature');
  let h; try { h = JSON.parse(Buffer.from(p[0], 'base64url')); } catch { fail('billing.badSignature'); } if (h.alg !== 'ES256' || !h.kid) fail('billing.badSignature');
  let jwk = (await store.get(ctx.db, `caches/plaidKey_${h.kid}`)); jwk = jwk && jwk.jwk;
  if (!jwk) { const j = await api(ctx, '/webhook_verification_key/get', { key_id: h.kid }); jwk = j.key; if (!jwk) fail('billing.badSignature'); await ctx.db.doc(`caches/plaidKey_${h.kid}`).set({ jwk, at: ctx.now() }); }
  let claims; try { const ok = crypto.verify('sha256', Buffer.from(`${p[0]}.${p[1]}`), { key: crypto.createPublicKey({ key: jwk, format: 'jwk' }), dsaEncoding: 'ieee-p1363' }, Buffer.from(p[2], 'base64url')); if (!ok) fail('billing.badSignature'); claims = JSON.parse(Buffer.from(p[1], 'base64url')); } catch (e) { if (e.code) throw e; fail('billing.badSignature'); }
  if (!claims.iat || ctx.now() / 1000 - claims.iat > 300 || claims.iat - ctx.now() / 1000 > 60) fail('billing.stale');
  if (!safeEqual(claims.request_body_sha256 || '', sha256(raw))) fail('billing.badSignature');
}
async function handleWebhook(ctx, { header, rawBody }) {
  await base.requireOn(ctx, 'plaid', 'bank', SECRETS); await verifyWebhook(ctx, header, rawBody);
  let ev; try { ev = JSON.parse(rawBody); } catch { fail('input.invalid'); } const itemId = ev.item_id; if (!itemId) return { outcome: 'ignored' };
  const snap = await ctx.db.collection('bankItems').where('itemId', '==', itemId).limit(1).get(); if (snap.empty) return { outcome: 'unknown-item' }; const doc = snap.docs[0]; const item = doc.data();
  const key = doc.id; ctx.log.info('event', { fn: 'plaidWebhook', adapter: 'plaid', eventType: `${ev.webhook_type}:${ev.webhook_code}`.slice(0, 60) });
  if (ev.webhook_type === 'TRANSACTIONS' && ev.webhook_code === 'SYNC_UPDATES_AVAILABLE') {
    const ent = await store.get(ctx.db, `entitlements/${item.uid}`); const on = ent && ent.effective && ent.effective.h * 1000 > ctx.now();
    if (!on) { await ctx.db.doc(`bankItems/${key}`).set({ status: 'paused' }, { merge: true }); return { outcome: 'paused' }; } // lapsed Home bundle: link paused, no cost
    await ctx.tasks.enqueue({ queue: 'bank-sync', name: sha256(`plaid|${key}|${ev.webhook_code}|${rawBody}`).slice(0, 40), atMs: ctx.now(), data: { uid: item.uid, itemKey: key } }); return { outcome: 'queued' };
  }
  if ((ev.webhook_type === 'ITEM' && (ev.webhook_code === 'PENDING_EXPIRATION' || ev.webhook_code === 'USER_PERMISSION_REVOKED' || (ev.webhook_code === 'ERROR' && ev.error && ev.error.error_code === 'ITEM_LOGIN_REQUIRED')))) { await ctx.db.doc(`bankItems/${key}`).set({ status: 'reauth' }, { merge: true }); return { outcome: 'reauth' }; }
  return { outcome: 'ignored' };
}
async function selfTest(ctx) { try { await createLinkToken(ctx, 'selftest'); return { ok: true }; } catch (e) { return { ok: false, code: e.code || 'bank.down' }; } }
module.exports = { createLinkToken, exchange, sync, unlink, handleWebhook, verifyWebhook, selfTest, norm, special };
