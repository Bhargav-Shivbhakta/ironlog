'use strict';
// Junction (formerly Vital): wearables aggregator. Docs (read 2026-12-17):
//   link token   https://docs.junction.com/api-reference/link/generate-link-token  POST {base}/v2/link/token  header x-vital-api-key  body {user_id, redirect_url?} -> {link_token, link_web_url}
//                bases: https://api.us.junction.com | https://api.eu.junction.com | https://api.sandbox.us.junction.com | https://api.sandbox.eu.junction.com
//   webhooks     https://docs.junction.com/webhooks/introduction   (Svix headers svix-id, svix-timestamp, svix-signature; event_type + data{user_id,...}; daily.data.{resource}.created|updated)
//   Svix signing https://docs.svix.com/receiving/verifying-payloads/how-manual   (HMAC-SHA256 over "{id}.{timestamp}.{body}" with the base64 part of the whsec_ secret; "v1,<base64>" entries, space separated)
// Not confirmed from the fetched pages: POST /v2/user body/response and the exact data field names of each resource. The normaliser reads them defensively and drops what it
// cannot read; the live sandbox test (adapterSelfTest) confirms them. Status: built, not tested live.
// Switch on: secrets JUNCTION_API_KEY, JUNCTION_WEBHOOK_SECRET; flag adapters.junction = {enabled:true, region:'us'|'eu', env:'sandbox'|'production'}.
const crypto = require('node:crypto');
const { fail } = require('../lib/errors');
const { hmacB64, safeEqual, randomToken } = require('../lib/crypto');
const http = require('../lib/http');
const store = require('../lib/store');
const base = require('./base'); const health = require('./health');

const HOSTS = { 'production-us': 'https://api.us.junction.com', 'production-eu': 'https://api.eu.junction.com', 'sandbox-us': 'https://api.sandbox.us.junction.com', 'sandbox-eu': 'https://api.sandbox.eu.junction.com' };
const host = (f) => HOSTS[`${f.env === 'production' ? 'production' : 'sandbox'}-${f.region === 'eu' ? 'eu' : 'us'}`];
const special = (r) => (r.status === 402 ? 'health.outOfCredit' : null);
async function api(ctx, path, body) {
  const f = await base.requireOn(ctx, 'junction', 'health', ['JUNCTION_API_KEY']);
  const r = await http.call(ctx, { url: `${host(f)}${path}`, method: 'POST', headers: { 'x-vital-api-key': ctx.secret('JUNCTION_API_KEY'), accept: 'application/json' }, json: body, retries: 1 });
  base.check(ctx, 'health', 'junction', r, special); if (!r.json) fail('health.malformed'); return r.json;
}
async function ensureUser(ctx, uid) {
  const cur = await store.get(ctx.db, `healthAccounts/${uid}`); if (cur && cur.junctionUserId) return cur.junctionUserId;
  const ref = randomToken(18); const j = await api(ctx, '/v2/user', { client_user_id: ref }); if (!j.user_id) fail('health.malformed');
  await ctx.db.doc(`healthLinks/junction_${j.user_id}`).set({ uid, createdAt: ctx.now() }); await ctx.db.doc(`healthAccounts/${uid}`).set({ junctionUserId: j.user_id, ref }, { merge: true }); return j.user_id;
}
async function linkSession(ctx, uid, { redirectUrl } = {}) {
  const user = await ensureUser(ctx, uid); const body = { user_id: user }; if (redirectUrl && /^https:\/\//.test(redirectUrl) && redirectUrl.length < 300) body.redirect_url = redirectUrl;
  const j = await api(ctx, '/v2/link/token', body); if (!j.link_web_url) fail('health.malformed'); return { url: j.link_web_url, expiresInSec: 600 };
}
function verifySvix(ctx, headers, raw) {
  const secret = ctx.secret('JUNCTION_WEBHOOK_SECRET'); if (!secret) fail('health.off');
  const id = headers['svix-id']; const ts = headers['svix-timestamp']; const sig = headers['svix-signature']; if (!id || !ts || !sig || !/^\d+$/.test(ts)) fail('billing.badSignature');
  if (Math.abs(ctx.now() / 1000 - Number(ts)) > 300) fail('billing.stale');
  const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64'); const want = hmacB64(key, `${id}.${ts}.${raw}`);
  if (!String(sig).split(' ').some((p) => { const [v, s] = p.split(','); return v === 'v1' && s && safeEqual(s, want); })) fail('billing.badSignature'); return id;
}
// event -> normalised samples (defensive: only what we can read)
function samplesFrom(ev) {
  const d = ev.data || {}; const t = String(ev.event_type || ''); const out = []; const day = d.date ? Date.parse(`${String(d.date).slice(0, 10)}T00:00:00Z`) : NaN; const src = 'junction';
  const add = (type, value, start, end) => { if (value !== undefined && value !== null) out.push({ type, value, start: start ?? day, end: end ?? (Number.isFinite(day) ? day + 86399000 : undefined), source: src }); };
  if (/^daily\.data\.activity\./.test(t)) { add('steps', d.steps); add('activeEnergyKcal', d.calories_active); add('distanceM', d.distance); }
  if (/^daily\.data\.body\./.test(t)) { const when = d.date ? Date.parse(d.date) : NaN; add('weightKg', d.weight, when, when); add('bodyFatPct', d.fat, when, when); }
  if (/^daily\.data\.sleep\./.test(t) && d.total !== undefined) { const e = Date.parse(d.bedtime_stop || ''); const s = Date.parse(d.bedtime_start || ''); add('sleepMinutes', health.secsToMin(d.total), s, e); }
  if (/^daily\.data\.workouts\./.test(t) && d.calories !== undefined) { const s = Date.parse(d.time_start || ''); const e = Date.parse(d.time_end || ''); add('activeEnergyKcal', d.calories, s, e); }
  return out;
}
async function handleWebhook(ctx, { headers, rawBody }) {
  await base.requireOn(ctx, 'junction', 'health', ['JUNCTION_API_KEY']); const eventId = verifySvix(ctx, headers, rawBody);
  let ev; try { ev = JSON.parse(rawBody); } catch { fail('input.invalid'); } const userId = ev.data && ev.data.user_id; if (!userId) return { outcome: 'ignored' };
  const link = await store.get(ctx.db, `healthLinks/junction_${userId}`); if (!link) return { outcome: 'unlinked' };
  const seen = await store.createOnce(ctx.db, `billingEvents/junction_${eventId}`, { at: ctx.now(), expireAt: ctx.ts(ctx.now() + 30 * 86400e3) }); if (!seen) return { outcome: 'duplicate' };
  if (!(await health.bodyActive(ctx, link.uid))) { await ctx.db.doc(`billingEvents/junction_${eventId}`).delete(); return { outcome: 'paused' }; } // lapsed Body: data dropped, we pay nothing for it
  if (/^provider\.connection\.(error|deleted)/.test(ev.event_type || '')) { await ctx.db.doc(`healthAccounts/${link.uid}`).set({ status: 'reauth' }, { merge: true }); return { outcome: 'reauth' }; }
  try { const r = await health.write(ctx, link.uid, samplesFrom(ev)); ctx.log.info('event', { fn: 'healthWebhook', adapter: 'junction', eventType: String(ev.event_type).slice(0, 60), count: r.accepted }); return { outcome: 'applied', ...r }; }
  catch (e) { await ctx.db.doc(`billingEvents/junction_${eventId}`).delete(); throw e; }
}
async function selfTest(ctx) { try { await ensureUser(ctx, 'selftest'); return { ok: true }; } catch (e) { return { ok: false, code: e.code }; } }
module.exports = { linkSession, handleWebhook, verifySvix, samplesFrom, selfTest };
