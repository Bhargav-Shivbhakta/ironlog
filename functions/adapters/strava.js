'use strict';
// Strava activity days for a pledge. Docs: https://developers.strava.com/docs/authentication/ (GET https://www.strava.com/oauth/authorize, POST /oauth/token)
// and https://developers.strava.com/docs/reference/#api-Activities (GET /api/v3/athlete/activities?after=&per_page=). Read only (scope activity:read);
// only the dates are returned and kept by the app, never routes, names or numbers. Off until flags.adapters.strava.enabled and the keys exist. Not tested live.
const { fail } = require('../lib/errors');
const { encrypt, decrypt, sha256, randomToken } = require('../lib/crypto');
const http = require('../lib/http'); const store = require('../lib/store'); const base = require('./base');
const SECRETS = ['STRAVA_CLIENT_ID', 'STRAVA_CLIENT_SECRET', 'STRAVA_REDIRECT_URI', 'ENC_KEY_1'];
const on = (ctx) => base.requireOn(ctx, 'strava', 'strava', SECRETS);
const kid = (ctx) => ctx.secret('ENC_CURRENT_KID') || '1';

async function token(ctx, form) {
  const r = await http.call(ctx, { url: 'https://www.strava.com/oauth/token', method: 'POST', form: { client_id: ctx.secret('STRAVA_CLIENT_ID'), client_secret: ctx.secret('STRAVA_CLIENT_SECRET'), ...form } });
  base.check(ctx, 'strava', 'strava', r, (x) => (x.status === 400 || x.status === 401 ? 'strava.reauth' : null)); if (!r.json || !r.json.access_token) fail('strava.malformed'); return r.json;
}
async function connect(ctx, uid) {
  await on(ctx); const state = randomToken(24); await ctx.db.doc(`stravaStates/${sha256(state)}`).set({ uid, exp: ctx.now() + 10 * 60000 });
  return { url: `https://www.strava.com/oauth/authorize?${new URLSearchParams({ client_id: ctx.secret('STRAVA_CLIENT_ID'), redirect_uri: ctx.secret('STRAVA_REDIRECT_URI'), response_type: 'code', scope: 'activity:read', state })}` };
}
async function save(ctx, uid, j) { await ctx.db.doc(`stravaTokens/${uid}`).set({ uid, access: encrypt(ctx.secret, kid(ctx), j.access_token, uid), refresh: encrypt(ctx.secret, kid(ctx), j.refresh_token, uid), expiresAt: (j.expires_at || 0) * 1000 }); }
async function exchange(ctx, uid, { code, state } = {}) {
  await on(ctx); if (typeof code !== 'string' || code.length > 500 || typeof state !== 'string') fail('input.invalid');
  const ref = `stravaStates/${sha256(state)}`, s = await store.get(ctx.db, ref); if (!s || s.uid !== uid || s.exp < ctx.now()) fail('strava.badRequest');
  await ctx.db.doc(ref).delete(); await save(ctx, uid, await token(ctx, { grant_type: 'authorization_code', code })); return { ok: true };
}
async function days(ctx, uid, { from } = {}) {
  await on(ctx); if (!/^\d{4}-\d\d-\d\d$/.test(from || '')) fail('input.invalid');
  const t = await store.get(ctx.db, `stravaTokens/${uid}`); if (!t) fail('strava.notFound');
  let access = decrypt(ctx.secret, t.access, uid);
  if (t.expiresAt < ctx.now() + 60000) { const j = await token(ctx, { grant_type: 'refresh_token', refresh_token: decrypt(ctx.secret, t.refresh, uid) }); await save(ctx, uid, j); access = j.access_token; }
  const after = Math.max(Math.floor(Date.parse(`${from}T00:00:00Z`) / 1000) - 86400, Math.floor(ctx.now() / 1000) - 400 * 86400);
  const r = await http.call(ctx, { url: `https://www.strava.com/api/v3/athlete/activities?after=${after}&per_page=200`, headers: { authorization: `Bearer ${access}` }, retries: 1 });
  base.check(ctx, 'strava', 'strava', r); if (!Array.isArray(r.json)) fail('strava.malformed');
  return { days: [...new Set(r.json.map((a) => String(a.start_date_local || '').slice(0, 10)).filter(Boolean))] };
}
async function disconnect(ctx, uid) { await ctx.db.doc(`stravaTokens/${uid}`).delete(); return { ok: true }; }
module.exports = { connect, exchange, days, disconnect };
