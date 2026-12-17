'use strict';
// TrueLayer Data API: UK/EU banks (read only). Chosen over GoCardless Bank Account Data for UK/EU: TrueLayer has self-serve sandbox + production and an
// auth-link flow that fits the same "link, exchange, sync" shape as Plaid. Docs (read 2026-12-17):
//   auth link        https://docs.truelayer.com/docs/generate-an-auth-link   (https://auth.truelayer.com/?response_type=code&client_id&redirect_uri&scope&state&providers; PKCE optional)
//   token exchange   https://docs.truelayer.com/docs/create-a-connection     (POST https://auth.truelayer.com/connect/token, form: grant_type=authorization_code|refresh_token, client_id, client_secret,
//                                                                              redirect_uri, code | refresh_token; access token 1 h; refresh only with offline_access; code valid 5 min, once)
//   data             base https://api.truelayer.com/data/v1  (GET /accounts, GET /accounts/{id}/transactions?from=YYYY-MM-DD&to=YYYY-MM-DD)  (URL and query confirmed 2026-12-17 at docs.truelayer.com/reference/getaccounttransactions;
//                    without an X-PSU-IP header a connection may be refreshed only 4 times a day, so background sync stays inside that; the newer Data API v3 (transactions requests, amount_in_minor) exists and is the upgrade path)
// NOT confirmed from the docs fetched today (pages did not load): the transactions JSON field names and the sandbox hostnames. They follow TrueLayer's public reference
// as remembered ({results:[{transaction_id,timestamp,description,amount,currency,transaction_type,merchant_name}]}); the live sandbox test confirms them.
// Status: built, not tested live. Switch on: secrets TL_CLIENT_ID, TL_CLIENT_SECRET, TL_REDIRECT_URI, ENC_KEY_1; flag adapters.truelayer = {enabled:true, env:'sandbox'}.
const crypto = require('node:crypto');
const { fail } = require('../lib/errors');
const { encrypt, decrypt, sha256, randomToken } = require('../lib/crypto');
const http = require('../lib/http');
const store = require('../lib/store');
const base = require('./base');

const HOSTS = { sandbox: { auth: 'https://auth.truelayer-sandbox.com', api: 'https://api.truelayer-sandbox.com' }, production: { auth: 'https://auth.truelayer.com', api: 'https://api.truelayer.com' } };
const SECRETS = ['TL_CLIENT_ID', 'TL_CLIENT_SECRET', 'TL_REDIRECT_URI', 'ENC_KEY_1'];
const SCOPE = 'accounts transactions balance offline_access';
const hosts = async (ctx) => { const f = await base.requireOn(ctx, 'truelayer', 'bank', SECRETS); return HOSTS[f.env === 'production' ? 'production' : 'sandbox']; };
const kid = (ctx) => ctx.secret('ENC_CURRENT_KID') || '1';
const special = (r) => {
  const e = (r.json && (r.json.error || r.json.error_code)) || ''; const c = String(e);
  if (['invalid_client', 'unauthorized_client', 'invalid_scope'].includes(c)) return 'bank.badKey';
  if (['invalid_grant', 'access_denied', 'sca_exceeded', 'connection_not_found', 'consent_expired'].includes(c)) return 'bank.reauth';
  if (['provider_error', 'temporarily_unavailable', 'internal_server_error', 'provider_too_many_requests'].includes(c)) return c === 'provider_too_many_requests' ? 'bank.rateLimited' : 'bank.down';
  if (r.status === 401) return 'bank.reauth'; return null;
};
async function authLink(ctx, uid, { provider } = {}) {
  const h = await hosts(ctx); const state = randomToken(24); const verifier = randomToken(48); const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  await ctx.db.doc(`bankStates/${sha256(state)}`).set({ uid, verifier, exp: ctx.now() + 10 * 60000, expireAt: ctx.ts(ctx.now() + 3600e3) });
  const q = new URLSearchParams({ response_type: 'code', client_id: ctx.secret('TL_CLIENT_ID'), redirect_uri: ctx.secret('TL_REDIRECT_URI'), scope: SCOPE, state, code_challenge: challenge, code_challenge_method: 'S256' });
  if (typeof provider === 'string' && /^[\w-]{3,40}$/.test(provider)) q.set('provider_id', provider); if (ctx.secret('TL_PROVIDERS')) q.set('providers', ctx.secret('TL_PROVIDERS'));
  return { url: `${h.auth}/?${q.toString().replace(/\+/g, '%20')}` };
}
async function token(ctx, h, form) {
  const r = await http.call(ctx, { url: `${h.auth}/connect/token`, method: 'POST', form: { client_id: ctx.secret('TL_CLIENT_ID'), client_secret: ctx.secret('TL_CLIENT_SECRET'), ...form }, retries: 1 });
  base.check(ctx, 'bank', 'truelayer', r, special); if (!r.json || !r.json.access_token) fail('bank.malformed'); return r.json;
}
async function exchange(ctx, uid, { code, state }) {
  if (typeof code !== 'string' || code.length > 2000 || typeof state !== 'string') fail('input.invalid');
  const h = await hosts(ctx); const ref = ctx.db.doc(`bankStates/${sha256(state)}`); const st = await store.get(ctx.db, `bankStates/${sha256(state)}`);
  if (!st || st.uid !== uid || st.exp < ctx.now()) fail('input.invalid'); await ref.delete(); // single use
  const j = await token(ctx, h, { grant_type: 'authorization_code', redirect_uri: ctx.secret('TL_REDIRECT_URI'), code, code_verifier: st.verifier });
  const id = `${uid}_tl_${randomToken(9)}`;
  await ctx.db.doc(`bankItems/${id}`).set({ uid, provider: 'truelayer', access: encrypt(ctx.secret, kid(ctx), j.access_token, uid), refresh: j.refresh_token ? encrypt(ctx.secret, kid(ctx), j.refresh_token, uid) : null, expiresAt: ctx.now() + (j.expires_in || 3600) * 1000, status: 'ok', lastTo: null, createdAt: ctx.now() });
  return { itemId: id };
}
async function freshAccess(ctx, h, item, key, force) {
  if (!force && item.expiresAt - 60000 > ctx.now()) return decrypt(ctx.secret, item.access, item.uid);
  if (!item.refresh) { await ctx.db.doc(`bankItems/${key}`).set({ status: 'reauth' }, { merge: true }); fail('bank.reauth'); }
  let j; try { j = await token(ctx, h, { grant_type: 'refresh_token', refresh_token: decrypt(ctx.secret, item.refresh, item.uid) }); } catch (e) { if (e.code === 'bank.reauth') await ctx.db.doc(`bankItems/${key}`).set({ status: 'reauth' }, { merge: true }); throw e; }
  const upd = { access: encrypt(ctx.secret, kid(ctx), j.access_token, item.uid), expiresAt: ctx.now() + (j.expires_in || 3600) * 1000 }; if (j.refresh_token) upd.refresh = encrypt(ctx.secret, kid(ctx), j.refresh_token, item.uid);
  await ctx.db.doc(`bankItems/${key}`).set(upd, { merge: true }); Object.assign(item, upd); return j.access_token;
}
const norm = (t, acc) => { const abs = Math.abs(Number(t.amount)); const debit = t.transaction_type ? t.transaction_type === 'DEBIT' : Number(t.amount) < 0; return { id: `tl_${t.transaction_id || t.normalised_provider_transaction_id}`, accountId: acc, date: String(t.timestamp || '').slice(0, 10), amountMinor: (debit ? -1 : 1) * Math.round(abs * 100), currency: t.currency || 'GBP', name: String(t.merchant_name || t.description || '').slice(0, 80), pending: false, category: t.transaction_category ? String(t.transaction_category).toLowerCase() : null }; };
async function sync(ctx, uid, key) {
  const h = await hosts(ctx); const item = await store.get(ctx.db, `bankItems/${key}`); if (!item || item.uid !== uid || item.provider !== 'truelayer') fail('not.found'); if (item.status === 'reauth') fail('bank.reauth');
  let access = await freshAccess(ctx, h, item, key, false); let retried = false;
  const get = async (path) => { for (;;) { const r = await http.call(ctx, { url: `${h.api}/data/v1${path}`, headers: { authorization: `Bearer ${access}` }, retries: 1 });
    if (r.status === 401 && !retried) { retried = true; access = await freshAccess(ctx, h, item, key, true); continue; } base.check(ctx, 'bank', 'truelayer', r, special); if (!r.json || !Array.isArray(r.json.results)) fail('bank.malformed'); return r.json.results; } };
  const accounts = await get('/accounts'); const to = new Date(ctx.now()).toISOString().slice(0, 10); const from = item.lastTo || new Date(ctx.now() - 90 * 86400e3).toISOString().slice(0, 10); const all = [];
  for (const a of accounts.slice(0, 20)) for (const t of await get(`/accounts/${encodeURIComponent(a.account_id)}/transactions?from=${from}&to=${to}`)) all.push(norm(t, a.account_id));
  for (const t of all) await ctx.db.doc(`users/${uid}/bankFeed/${t.id}`).set({ ...t, owner: uid, syncedAt: ctx.now() });
  await ctx.db.doc(`bankItems/${key}`).set({ lastTo: to, lastSyncAt: ctx.now(), status: 'ok' }, { merge: true }); return { added: all.length, modified: 0, removed: 0 };
}
async function unlink(ctx, uid, key) { const item = await store.get(ctx.db, `bankItems/${key}`); if (!item || item.uid !== uid) fail('not.found'); await ctx.db.doc(`bankItems/${key}`).delete(); return { removed: true }; } // TrueLayer: connection simply stops being used; tokens deleted
async function selfTest(ctx) { try { await authLink(ctx, 'selftest'); return { ok: true, note: 'auth link built; complete the sandbox login by hand once to test exchange and sync' }; } catch (e) { return { ok: false, code: e.code }; } }
module.exports = { authLink, exchange, sync, unlink, selfTest, norm };
