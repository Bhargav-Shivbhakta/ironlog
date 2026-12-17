'use strict';
// Terra: wearables aggregator (alternative to Junction; flags decide which is on). Docs (read 2026-12-17):
//   widget session  https://docs.tryterra.co/health-and-fitness-api/user-authentication/implementation-terra-widget
//                   POST /widget/session (the older POST /auth/generateWidgetSession is deprecated; same body), headers dev-id + x-api-key, body {reference_id, providers, auth_success_redirect_url, auth_failure_redirect_url}
//                   -> {status:'success', session_id, url, expires_in:86400}; errors 400 malformed, 401 bad credentials, 403 missing scope, 5xx retry
//   webhook signing https://hookdeck.com/webhooks/platforms/guide-to-terra-api-webhooks-features-and-best-practices (header terra-signature "t=<unix>,v1=<hex>"; HMAC-SHA256 of "<t>.<raw body>" with the destination's signing secret)
//   (docs.tryterra.co/docs/secure-your-webhook returned 404 today; the second page is a third-party description of the same header.)
// Confirmed 2026-12-17 at https://docs.tryterra.co/reference/generate_widget_session: POST https://access.tryterra.co/api/v2/widget/session (headers x-api-key, dev-id; answer {session_id, url, status:'success', expires_in});
//   the older /auth/generateWidgetSession is deprecated (410 for accounts made after 3 Sep 2026). Webhook header is X-Terra-Signature, `t=<unix>,v1=<hex>`, HMAC-SHA256 over `t.rawBody` (docs.tryterra.co/unified-api/integration-setup/setting-up-data-destinations/webhooks).
// Still not confirmed: the data-record field names (read defensively; live test confirms) and the signature time tolerance (the docs give none: ours is 5 minutes).
// Status: built, not tested live. Switch on: secrets TERRA_DEV_ID, TERRA_API_KEY, TERRA_SIGNING_SECRET; flag adapters.terra.enabled.
const { fail } = require('../lib/errors');
const { hmacHex, safeEqual, randomToken } = require('../lib/crypto');
const http = require('../lib/http');
const store = require('../lib/store');
const base = require('./base'); const health = require('./health');

async function widgetSession(ctx, uid, { providers, redirect } = {}) {
  await base.requireOn(ctx, 'terra', 'health', ['TERRA_DEV_ID', 'TERRA_API_KEY']);
  const acct = (await store.get(ctx.db, `healthAccounts/${uid}`)) || {}; let ref = acct.terraRef;
  if (!ref) { ref = randomToken(18); await ctx.db.doc(`healthLinks/terra_${ref}`).set({ uid, createdAt: ctx.now() }); await ctx.db.doc(`healthAccounts/${uid}`).set({ terraRef: ref }, { merge: true }); }
  const body = { reference_id: ref }; if (Array.isArray(providers)) body.providers = providers.filter((p) => /^[A-Z_]{3,30}$/.test(p)).join(',');
  if (redirect && /^https:\/\//.test(redirect) && redirect.length < 300) { body.auth_success_redirect_url = redirect; body.auth_failure_redirect_url = redirect; }
  const r = await http.call(ctx, { url: `${ctx.secret('TERRA_BASE') || 'https://access.tryterra.co/api/v2'}/widget/session`, method: 'POST', headers: { 'dev-id': ctx.secret('TERRA_DEV_ID'), 'x-api-key': ctx.secret('TERRA_API_KEY') }, json: body, retries: 1 });
  base.check(ctx, 'health', 'terra', r, (x) => (x.status === 403 ? 'health.badKey' : null)); if (!r.json || !r.json.url) fail('health.malformed'); return { url: r.json.url, expiresInSec: r.json.expires_in || 86400 };
}
function verify(ctx, header, raw) {
  const secret = ctx.secret('TERRA_SIGNING_SECRET'); if (!secret) fail('health.off'); let t = null; const v1 = [];
  for (const p of String(header || '').split(',')) { const i = p.indexOf('='); const k = p.slice(0, i).trim(); const v = p.slice(i + 1).trim(); if (k === 't') t = v; else if (k === 'v1') v1.push(v); } // v0 entries are ignored
  if (!t || !/^\d+$/.test(t) || !v1.length) fail('billing.badSignature'); if (Math.abs(ctx.now() / 1000 - Number(t)) > 300) fail('billing.stale'); // the docs give no tolerance: ours is 5 minutes
  const want = hmacHex(secret, `${t}.${raw}`); if (!v1.some((x) => safeEqual(x, want))) fail('billing.badSignature');
}
function samplesFrom(ev) {
  const out = []; const src = 'terra'; const t = (s) => Date.parse(s || '');
  for (const rec of Array.isArray(ev.data) ? ev.data : []) {
    const m = rec.metadata || {}; const s = t(m.start_time); const e = t(m.end_time);
    if (ev.type === 'daily' || ev.type === 'activity') { const d = rec.distance_data || {}; const c = rec.calories_data || {}; if (ev.type === 'daily') { out.push({ type: 'steps', value: d.steps, start: s, end: e, source: src }); out.push({ type: 'activeEnergyKcal', value: c.net_activity_calories, start: s, end: e, source: src }); const hr = rec.heart_data && rec.heart_data.heart_rate_data && rec.heart_data.heart_rate_data.summary; if (hr) out.push({ type: 'restingHeartRate', value: hr.resting_hr_bpm, start: s, end: e, source: src }); } else out.push({ type: 'activeEnergyKcal', value: c.total_burned_calories, start: s, end: e, source: src }); }
    if (ev.type === 'sleep') { const a = rec.sleep_durations_data && rec.sleep_durations_data.asleep; if (a) out.push({ type: 'sleepMinutes', value: health.secsToMin(a.duration_asleep_state_seconds), start: s, end: e, source: src }); }
    if (ev.type === 'body') for (const x of (rec.measurements_data && rec.measurements_data.measurements) || []) { const when = t(x.measurement_time); if (x.weight_kg) out.push({ type: 'weightKg', value: x.weight_kg, start: when, end: when, source: src }); if (x.bodyfat_percentage) out.push({ type: 'bodyFatPct', value: x.bodyfat_percentage, start: when, end: when, source: src }); }
  }
  return out.filter((x) => x.value !== undefined && x.value !== null);
}
async function handleWebhook(ctx, { header, rawBody }) {
  await base.requireOn(ctx, 'terra', 'health', ['TERRA_DEV_ID', 'TERRA_API_KEY']); verify(ctx, header, rawBody);
  let ev; try { ev = JSON.parse(rawBody); } catch { fail('input.invalid'); } const ref = ev.user && ev.user.reference_id; if (!ref) return { outcome: 'ignored' };
  const link = await store.get(ctx.db, `healthLinks/terra_${ref}`); if (!link) return { outcome: 'unlinked' };
  if (ev.type === 'deauth') { await ctx.db.doc(`healthAccounts/${link.uid}`).set({ status: 'reauth' }, { merge: true }); return { outcome: 'reauth' }; }
  if (!(await health.bodyActive(ctx, link.uid))) return { outcome: 'paused' };
  const r = await health.write(ctx, link.uid, samplesFrom(ev)); ctx.log.info('event', { fn: 'healthWebhook', adapter: 'terra', eventType: String(ev.type).slice(0, 30), count: r.accepted }); return { outcome: 'applied', ...r };
}
async function selfTest(ctx) { try { await widgetSession(ctx, 'selftest'); return { ok: true }; } catch (e) { return { ok: false, code: e.code }; } }
module.exports = { widgetSession, handleWebhook, verify, samplesFrom, selfTest };
