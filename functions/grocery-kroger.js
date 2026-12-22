'use strict';
// Grocery "Send to my store": the Kroger Public API (US, Kroger-family stores). Client: features/grocery/send-kroger.js.
// Sources read 2026-12-21: https://jentic.com/apis/kroger (GET /connect/oauth2/authorize, POST /connect/oauth2/token with Basic auth, GET /locations
//   filter.zipCode.near, GET /products filter.term + filter.locationId, PUT /cart/add with UPC + quantity) and https://github.com/CupOfOwls/kroger-api
//   (grants authorization_code and client_credentials, scopes product.compact and cart.basic:write, PKCE, daily limits: products 10,000, cart 5,000, locations 1,600).
// NOT VERIFIED against Kroger's own pages (developer.kroger.com refused automated reading): the /v1 prefix, response field names, modality, and the 204 answer.
//   Check them once with a real key before switching on. Kroger offers no way to read the cart back.
// The key, secret and the person's tokens stay on the server. Tokens are AES-GCM sealed in userSecrets/{uid}.kroger (erased with the account).
// Switch on: secrets KROGER_CLIENT_ID, KROGER_CLIENT_SECRET, KROGER_REDIRECT_URI (= the groceryKrogerCallback URL, registered with Kroger), ENC_KEY_1;
//   flag config/flags.adapters.kroger.enabled; flags.publicBaseUrl (where to send the person back).
const { fail, isApp } = require('./lib/errors');
const { requireSignedIn, requireEntitled, bundleActive } = require('./lib/entitled');
const limit = require('./lib/limit');
const http = require('./lib/http');
const base = require('./adapters/base');
const crypto = require('./lib/crypto');
const { get } = require('./lib/store');

const SECRETS = ['KROGER_CLIENT_ID', 'KROGER_CLIENT_SECRET', 'KROGER_REDIRECT_URI'];
const SCOPE = 'cart.basic:write';
const STATE_MS = 10 * 60 * 1000;
const RATE = { limit: 40, windowSec: 60 };
// KROGER_BASE is for the certification environment (https://api-ce.kroger.com/v1) and for the stub in the emulator test
const api = (ctx) => (ctx.secret('KROGER_BASE') || 'https://api.kroger.com/v1').replace(/\/$/, '');
const basic = (ctx) => 'Basic ' + Buffer.from(`${ctx.secret('KROGER_CLIENT_ID')}:${ctx.secret('KROGER_CLIENT_SECRET')}`).toString('base64');
const seal = (ctx, uid, v) => crypto.encrypt(ctx.secret, ctx.secret('ENC_CURRENT_KID') || '1', JSON.stringify(v), `kroger:${uid}`);
const unseal = (ctx, uid, v) => JSON.parse(crypto.decrypt(ctx.secret, v, `kroger:${uid}`));

// Sending to a Kroger cart is part of Grocery, so it needs the Home plan (docs/security/ENTITLEMENTS.md §5.2; LAUNCH-READINESS BL-9).
// Status and Disconnect stay open to every signed-in account: a lapsed plan can always see and remove its own Kroger link.
async function guard(ctx, req) {
  const { uid } = await requireEntitled(ctx, req, { bundle: 'h' });
  await limit.hit(ctx, uid, 'kroger', RATE);
  await base.requireOn(ctx, 'kroger', 'kroger', SECRETS);
  return uid;
}
const special = (r) => (r.status === 400 && r.json && r.json.error === 'invalid_grant' ? 'kroger.reauth' : null);
const token = async (ctx, form) => {
  const r = await http.call(ctx, { url: `${api(ctx)}/connect/oauth2/token`, method: 'POST', headers: { authorization: basic(ctx), accept: 'application/json' }, form, timeoutMs: 10000 });
  base.check(ctx, 'kroger', 'kroger', r, special);
  if (!r.json || !r.json.access_token) fail('kroger.malformed');
  return r.json;
};
const stored = (ctx, t, old) => ({ access: t.access_token, refresh: t.refresh_token || (old && old.refresh) || null, until: ctx.now() + (Number(t.expires_in) || 1800) * 1000 });
const userDoc = (ctx, uid) => ctx.db.doc(`userSecrets/${uid}`);
const saveTokens = (ctx, uid, t) => userDoc(ctx, uid).set({ kroger: seal(ctx, uid, t) }, { merge: true });
const forget = (ctx, uid) => userDoc(ctx, uid).set({ kroger: ctx.fieldDelete }, { merge: true });

async function userToken(ctx, uid) {
  const rec = await get(ctx.db, `userSecrets/${uid}`); if (!rec || !rec.kroger) fail('kroger.reauth');
  let t = unseal(ctx, uid, rec.kroger);
  if (t.until - 60000 > ctx.now()) return t.access;
  if (!t.refresh) { await forget(ctx, uid); fail('kroger.reauth'); }
  try { t = stored(ctx, await token(ctx, { grant_type: 'refresh_token', refresh_token: t.refresh }), t); } catch (e) { if (isApp(e) && e.code === 'kroger.reauth') await forget(ctx, uid); throw e; }
  await saveTokens(ctx, uid, t);
  return t.access;
}
const appToken = async (ctx) => (await token(ctx, { grant_type: 'client_credentials', scope: 'product.compact' })).access_token;
async function getJson(ctx, access, path, params) {
  const r = await http.call(ctx, { url: `${api(ctx)}${path}?${new URLSearchParams(params)}`, headers: { authorization: `Bearer ${access}`, accept: 'application/json' }, retries: 1, timeoutMs: 8000 });
  base.check(ctx, 'kroger', 'kroger', r);
  if (!r.json || !Array.isArray(r.json.data)) fail('kroger.malformed');
  return r.json.data;
}

async function status(ctx, req) {
  const uid = await requireSignedIn(ctx, req, { verified: true });
  await limit.hit(ctx, uid, 'kroger', RATE);
  try { await base.requireOn(ctx, 'kroger', 'kroger', SECRETS); } catch { return { available: false, connected: false }; }
  const rec = await get(ctx.db, `userSecrets/${uid}`); const ent = await get(ctx.db, `entitlements/${uid}`);
  return { available: true, connected: !!(rec && rec.kroger), entitled: bundleActive(ent, 'h', ctx.now()) };
}
// the address of Kroger's own sign-in page; the state is random, one use, 10 minutes, and the PKCE verifier never leaves the server
async function connect(ctx, req) {
  const uid = await guard(ctx, req);
  const state = crypto.randomToken(24), verifier = crypto.randomToken(48);
  await ctx.db.doc(`groceryKrogerStates/${crypto.sha256(state)}`).set({ uid, verifier, expires: ctx.now() + STATE_MS, expireAt: new Date(ctx.now() + STATE_MS) });
  const challenge = require('node:crypto').createHash('sha256').update(verifier).digest('base64url');
  const q = new URLSearchParams({ scope: SCOPE, response_type: 'code', client_id: ctx.secret('KROGER_CLIENT_ID'), redirect_uri: ctx.secret('KROGER_REDIRECT_URI'), state, code_challenge: challenge, code_challenge_method: 'S256' });
  return { url: `${api(ctx)}/connect/oauth2/authorize?${q}` };
}
// the browser comes back here from Kroger. Answers {status, redirect?, text}
async function callback(ctx, query) {
  const flags = (await ctx.flags()) || {}, home = /^https:\/\//.test(flags.publicBaseUrl || '') ? flags.publicBaseUrl.replace(/\/$/, '') : '';
  const end = (ok, status = ok ? 200 : 400) => ({ status, redirect: home ? `${home}/app/grocery/?kroger=${ok ? 'connected' : 'failed'}#grocery-send` : null, text: ok ? 'Kroger is connected. Go back to the app.' : 'Kroger was not connected. Go back to the app and try again.' });
  const state = typeof query.state === 'string' ? query.state.slice(0, 200) : '', code = typeof query.code === 'string' ? query.code.slice(0, 2000) : '';
  if (!state) return end(false);
  const ref = ctx.db.doc(`groceryKrogerStates/${crypto.sha256(state)}`);
  const rec = await ctx.db.runTransaction(async (tx) => { const s = await tx.get(ref); if (!s.exists) return null; const d = s.data(); tx.delete(ref); return d; });
  if (!rec || rec.expires < ctx.now() || !code) return end(false);
  try {
    const t = await token(ctx, { grant_type: 'authorization_code', code, redirect_uri: ctx.secret('KROGER_REDIRECT_URI'), code_verifier: rec.verifier });
    await saveTokens(ctx, rec.uid, stored(ctx, t));
    return end(true);
  } catch (e) { ctx.log.info('refused', { fn: 'groceryKrogerCallback', uid: rec.uid, code: (e && e.code) || 'unknown', outcome: 'refused' }); return end(false, 502); }
}
async function disconnect(ctx, req) {
  const uid = await requireSignedIn(ctx, req, { verified: false });
  await forget(ctx, uid);
  return { ok: true };
}
async function stores(ctx, req) {
  await guard(ctx, req);
  const zip = String((req.data || {}).zip || ''); if (!/^\d{5}$/.test(zip)) fail('input.invalid');
  const data = await getJson(ctx, await appToken(ctx), '/locations', { 'filter.zipCode.near': zip, 'filter.limit': '8' });
  return { stores: data.filter((s) => s && s.locationId).map((s) => ({ id: String(s.locationId).slice(0, 20), name: String(s.name || s.chain || 'Store').slice(0, 80), address: [s.address && s.address.addressLine1, s.address && s.address.city, s.address && s.address.state].filter(Boolean).join(', ').slice(0, 160) })) };
}
const okQty = (q) => Math.max(1, Math.min(99, Math.round(Number(q) || 1)));
const searchTerm = (name) => String(name || '').replace(/[^\p{L}\p{N} '&-]+/gu, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 8).join(' ').slice(0, 80);
// names -> the store's best match for each; nothing goes in any cart here
async function match(ctx, req) {
  await guard(ctx, req);
  const d = req.data || {}, items = Array.isArray(d.items) ? d.items : [];
  if (!/^[A-Za-z0-9]{3,20}$/.test(String(d.locationId || '')) || !items.length || items.length > 40) fail('input.invalid');
  const access = await appToken(ctx), matches = [], missed = [];
  for (const it of items) {
    const name = String((it && it.name) || '').slice(0, 80), term = searchTerm(name);
    if (term.length < 3) { if (name) missed.push(name); continue; }
    const p = (await getJson(ctx, access, '/products', { 'filter.term': term, 'filter.locationId': d.locationId, 'filter.limit': '1' }))[0];
    const upc = p && String(p.upc || p.productId || ''), info = (p && p.items && p.items[0]) || {}, price = info.price || {};
    if (!upc || !/^\d{6,14}$/.test(upc)) { missed.push(name); continue; }
    matches.push({ name, qty: okQty(it.qty), upc, product: String(p.description || name).slice(0, 120), size: String(info.size || '').slice(0, 40), price: Number(price.promo > 0 ? price.promo : price.regular) || 0 });
  }
  return { matches, missed };
}
// this week's promotions on the person's own product names at their saved store (the same product search, at most 25 names a time)
async function offers(ctx, req) {
  await guard(ctx, req);
  const d = req.data || {}, names = [...new Set((Array.isArray(d.productNames) ? d.productNames : []).map((n) => String(n || '').slice(0, 80)))].filter((n) => searchTerm(n).length >= 3).slice(0, 25);
  if (!/^[A-Za-z0-9]{3,20}$/.test(String(d.locationId || ''))) return { offers: [], needStore: true };
  const access = await appToken(ctx), out = [];
  for (let i = 0; i < names.length; i += 5) await Promise.all(names.slice(i, i + 5).map(async (name) => {
    const p = (await getJson(ctx, access, '/products', { 'filter.term': searchTerm(name), 'filter.locationId': d.locationId, 'filter.limit': '1' }))[0];
    const price = (p && p.items && p.items[0] && p.items[0].price) || {}, now = Number(price.promo), was = Number(price.regular);
    if (now > 0 && now < was) out.push({ store: 'Kroger', productName: name, price: now, was });
  }));
  return { offers: out };
}
// only what the person ticked
async function add(ctx, req) {
  const uid = await guard(ctx, req);
  const d = req.data || {}, items = Array.isArray(d.items) ? d.items : [];
  if (!items.length || items.length > 40 || items.some((i) => !i || !/^\d{6,14}$/.test(String(i.upc)))) fail('input.invalid');
  const access = await userToken(ctx, uid);
  const r = await http.call(ctx, { url: `${api(ctx)}/cart/add`, method: 'PUT', headers: { authorization: `Bearer ${access}`, accept: 'application/json' }, json: { items: items.map((i) => ({ upc: String(i.upc), quantity: okQty(i.quantity), modality: d.modality === 'DELIVERY' ? 'DELIVERY' : 'PICKUP' })) }, timeoutMs: 10000 });
  if (r.status === 401) { await forget(ctx, uid); fail('kroger.reauth'); }
  base.check(ctx, 'kroger', 'kroger', r.status === 204 ? { ...r, json: {} } : r);
  return { added: items.length };
}
module.exports = { status, connect, callback, disconnect, stores, match, add, offers, SECRETS };
