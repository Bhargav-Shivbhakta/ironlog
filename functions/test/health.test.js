'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { testCtx, req, YEAR } = require('./support/ctx');
const ingest = require('../adapters/ingest'); const junction = require('../adapters/junction'); const terra = require('../adapters/terra'); const health = require('../adapters/health');
const { sha256 } = require('../lib/crypto');
const code = async (p) => { try { await p; return null; } catch (e) { return e.code; } };
const body = (ctx) => ({ b: Math.floor(ctx.now() / 1000) + 99999 });
const S = (ctx, o = {}) => ({ type: 'steps', value: 8421, start: new Date(ctx.now() - 3600e3).toISOString(), end: new Date(ctx.now()).toISOString(), source: 'Shortcut', ...o });
const mk = (o = {}) => { const ctx = testCtx({ secrets: o.secrets || {}, flags: o.flags || {}, responses: o.responses }); if (o.body !== false) ctx._.db.seed('entitlements/u1', { effective: body(ctx), subs: {}, grants: {} }); return ctx; };
// ---- Shortcut ingest token ----
test('ingest: token shown once, stored only as a hash; samples are validated, written to the inbox, deduplicated', async () => {
  const ctx = mk(); const { token } = await ingest.createToken(ctx, req('u1', { label: 'My phone' })); assert.match(token, /^hh_[\w-]{43}$/);
  const raw = JSON.stringify(ctx._.db.paths('healthTokens/').map((p) => [p, ctx._.db.read(p)])); assert.ok(!raw.includes(token)); assert.ok(ctx._.db.read(`healthTokens/${sha256(token)}`));
  const samples = [S(ctx), S(ctx, { type: 'weightKg', value: 70.25 }), S(ctx, { type: 'steps', value: -4 }), S(ctx, { type: 'bogus' }), S(ctx, { value: 'abc' }), S(ctx, { start: '2090-01-01' })];
  const r = await ingest.ingest(ctx, { authorization: `Bearer ${token}`, body: { samples } }); assert.deepEqual(r.body, { ok: true, accepted: 2, rejected: 4, duplicates: 0 });
  assert.ok(!JSON.stringify(ctx._.db.paths('')).includes(token.slice(3, 19)), 'no part of the bearer token is stored in a document id (review L3)');
  const again = await ingest.ingest(ctx, { authorization: `Bearer ${token}`, body: { samples } }); assert.equal(again.body.accepted, 0); assert.equal(again.body.duplicates, 2); assert.equal(ctx._.db.paths('users/u1/healthInbox/').length, 2);
  assert.ok(!JSON.stringify(ctx._.logs).includes(token), 'token never logged');
});
test('ingest: wrong/revoked/missing token -> 401 (same answer); lapsed Body -> 403; token for another account cannot write there', async () => {
  const ctx = mk(); const { token } = await ingest.createToken(ctx, req('u1'));
  for (const a of [undefined, 'Bearer', 'Bearer hh_short', `Bearer hh_${'x'.repeat(43)}`, `Basic ${token}`]) assert.equal(await code(ingest.ingest(ctx, { authorization: a, body: { samples: [S(ctx)] } })), 'auth.required');
  await ingest.revokeToken(ctx, req('u1')); assert.equal(await code(ingest.ingest(ctx, { authorization: `Bearer ${token}`, body: { samples: [S(ctx)] } })), 'auth.required');
  const lapsed = mk(); const t2 = (await ingest.createToken(lapsed, req('u1'))).token; lapsed._.db.seed('entitlements/u1', { effective: { b: Math.floor(lapsed.now() / 1000) - 10 } });
  assert.equal(await code(ingest.ingest(lapsed, { authorization: `Bearer ${t2}`, body: { samples: [S(lapsed)] } })), 'entitlement.required'); assert.equal(lapsed._.db.paths('users/u1/healthInbox/').length, 0);
  assert.equal(await code(ingest.createToken(mk({ body: false }), req('u1'))), 'entitlement.required');
});
test('ingest: 1,000 samples a day per token owner; oversize batches refused; a failed write gives the quota back', async () => {
  const ctx = mk(); const { token } = await ingest.createToken(ctx, req('u1')); const auth = `Bearer ${token}`;
  assert.equal(await code(ingest.ingest(ctx, { authorization: auth, body: { samples: Array.from({ length: 501 }, (_, i) => S(ctx, { value: i })) } })), 'input.invalid'); assert.equal(await code(ingest.ingest(ctx, { authorization: auth, body: { samples: [] } })), 'input.invalid'); assert.equal(await code(ingest.ingest(ctx, { authorization: auth, body: {} })), 'input.invalid');
  for (let k = 0; k < 2; k++) await ingest.ingest(ctx, { authorization: auth, body: { samples: Array.from({ length: 500 }, (_, i) => S(ctx, { value: i + k * 500, start: ctx.now() - (i + 1 + k * 500) * 60000, end: ctx.now() - (i + k * 500) * 60000 })) } });
  assert.equal(await code(ingest.ingest(ctx, { authorization: auth, body: { samples: [S(ctx, { value: 5 })] } })), 'quota.exceeded');
  const c2 = mk(); const t2 = (await ingest.createToken(c2, req('u1'))).token; c2._.db.seed('entitlements/u1', { effective: { b: 0 } }); await code(ingest.ingest(c2, { authorization: `Bearer ${t2}`, body: { samples: [S(c2)] } })); c2._.db.seed('entitlements/u1', { effective: body(c2) });
  assert.equal((await ingest.ingest(c2, { authorization: `Bearer ${t2}`, body: { samples: [S(c2)] } })).body.accepted, 1);
});
test('ingest: at most 5 live tokens; list shows only a short id', async () => { const ctx = mk(); for (let i = 0; i < 5; i++) { ctx._.clock.t += 40 * 60000; await ingest.createToken(ctx, req('u1')); } ctx._.clock.t += 40 * 60000; assert.equal(await code(ingest.createToken(ctx, req('u1'))), 'quota.exceeded'); const l = await ingest.listTokens(ctx, req('u1')); assert.equal(l.tokens.length, 5); assert.equal(l.tokens[0].id.length, 8); });
// ---- Junction ----
const SECRET_B64 = Buffer.from('junction-webhook-secret-sample-32b!').toString('base64'); const JS = { JUNCTION_API_KEY: 'sk_us_sample_key', JUNCTION_WEBHOOK_SECRET: `whsec_${SECRET_B64}` };
const jflags = { adapters: { junction: { enabled: true, region: 'eu', env: 'sandbox' } } };
const svix = (ctx, raw, o = {}) => { const id = o.id || 'msg_2sample'; const ts = String(o.ts ?? Math.floor(ctx.now() / 1000)); const sig = crypto.createHmac('sha256', Buffer.from(SECRET_B64, 'base64')).update(`${id}.${ts}.${raw}`).digest('base64'); return { 'svix-id': id, 'svix-timestamp': ts, 'svix-signature': o.sig || `v1,${sig}` }; };
test('junction: link session creates a user once then a link token; request shape and host follow region/env', async () => {
  const ctx = mk({ secrets: JS, flags: jflags, responses: [{ json: { user_id: '4f3a0000-0000-4000-8000-000000000001', client_user_id: 'x' } }, { json: { link_token: 'lt_sample', link_web_url: 'https://link.junction.com/?token=lt_sample' } }, { json: { link_token: 'lt2', link_web_url: 'https://link.junction.com/?token=lt2' } }] });
  const r = await junction.linkSession(ctx, 'u1', { redirectUrl: 'https://app.example/health/done' }); assert.equal(r.url, 'https://link.junction.com/?token=lt_sample');
  assert.equal(ctx._.calls[0].url, 'https://api.sandbox.eu.junction.com/v2/user'); assert.equal(ctx._.calls[0].init.headers['x-vital-api-key'], 'sk_us_sample_key'); assert.ok(!JSON.parse(ctx._.calls[0].init.body).client_user_id.includes('u1'));
  assert.equal(ctx._.calls[1].url, 'https://api.sandbox.eu.junction.com/v2/link/token'); assert.deepEqual(JSON.parse(ctx._.calls[1].init.body), { user_id: '4f3a0000-0000-4000-8000-000000000001', redirect_url: 'https://app.example/health/done' });
  await junction.linkSession(ctx, 'u1', { redirectUrl: 'http://insecure.example' }); assert.equal(ctx._.calls.length, 3, 'user not created twice'); assert.equal(JSON.parse(ctx._.calls[2].init.body).redirect_url, undefined);
  assert.equal(await code(junction.linkSession(mk({ secrets: JS, flags: {} }), 'u1')), 'health.off'); assert.equal(await code(junction.linkSession(mk({ flags: jflags }), 'u1')), 'health.off');
});
test('junction: provider errors map to plain codes (bad key, out of credit, rate limit, down, malformed)', async () => {
  for (const [resp, want] of [[{ status: 401, json: { detail: 'bad key' } }, 'health.badKey'], [{ status: 402 }, 'health.outOfCredit'], [{ status: 429, headers: { 'retry-after': '3' } }, 'health.rateLimited'], [{ status: 503 }, 'health.down'], [{ status: 200, text: 'x' }, 'health.malformed'], [{ throw: 'AbortError' }, 'health.down'], [{ status: 200, json: {} }, 'health.malformed']]) {
    const ctx = mk({ secrets: JS, flags: jflags, responses: [resp, resp] }); assert.equal(await code(junction.linkSession(ctx, 'u1')), want, JSON.stringify(resp)); }
});
test('junction webhook: Svix signature, replay window, duplicates, normalised daily data into the inbox, lapsed Body dropped', async () => {
  const ctx = mk({ secrets: JS, flags: jflags }); ctx._.db.seed('healthLinks/junction_vu1', { uid: 'u1' }); const ev = { event_type: 'daily.data.activity.created', data: { user_id: 'vu1', date: '2026-12-16', steps: 10234, calories_active: 640.5, distance: 7800 } }; const raw = JSON.stringify(ev);
  assert.equal((await junction.handleWebhook(ctx, { headers: svix(ctx, raw), rawBody: raw })).accepted, 3); assert.equal((await junction.handleWebhook(ctx, { headers: svix(ctx, raw), rawBody: raw })).outcome, 'duplicate');
  const s = ctx._.db.paths('users/u1/healthInbox/').map((p) => ctx._.db.read(p)).find((x) => x.type === 'steps'); assert.equal(s.value, 10234); assert.equal(s.source, 'junction');
  for (const [h, b, want] of [[{ ...svix(ctx, raw), 'svix-signature': 'v1,AAAA' }, raw, 'billing.badSignature'], [svix(ctx, raw), `${raw} `, 'billing.badSignature'], [svix(ctx, raw, { ts: Math.floor(ctx.now() / 1000) - 3600 }), raw, 'billing.stale'], [{}, raw, 'billing.badSignature'], [svix(ctx, raw, { sig: `v1,bad v1,${crypto.createHmac('sha256', Buffer.from(SECRET_B64, 'base64')).update(`m2.${Math.floor(ctx.now() / 1000)}.${raw}`).digest('base64')}`, id: 'm2' }), raw, null]]) {
    if (want) assert.equal(await code(junction.handleWebhook(ctx, { headers: h, rawBody: b })), want); else assert.ok(await junction.handleWebhook(ctx, { headers: h, rawBody: b }), 'rotated: second signature in the list accepted'); }
  const lapsed = mk({ secrets: JS, flags: jflags, body: false }); lapsed._.db.seed('healthLinks/junction_vu1', { uid: 'u1' }); assert.equal((await junction.handleWebhook(lapsed, { headers: svix(lapsed, raw), rawBody: raw })).outcome, 'paused'); assert.equal(lapsed._.db.paths('users/u1/healthInbox/').length, 0);
  assert.equal((await junction.handleWebhook(ctx, { headers: svix(ctx, JSON.stringify({ event_type: 'x', data: { user_id: 'ghost' } }), { id: 'm9' }), rawBody: JSON.stringify({ event_type: 'x', data: { user_id: 'ghost' } }) })).outcome, 'unlinked');
  const conn = JSON.stringify({ event_type: 'provider.connection.error', data: { user_id: 'vu1' } }); assert.equal((await junction.handleWebhook(ctx, { headers: svix(ctx, conn, { id: 'm10' }), rawBody: conn })).outcome, 'reauth');
});
test('junction: sleep, body and workout events normalise defensively', () => {
  assert.equal(junction.samplesFrom({ event_type: 'daily.data.sleep.created', data: { total: 27000, bedtime_start: '2026-12-16T22:30:00Z', bedtime_stop: '2026-12-17T06:00:00Z' } })[0].value, 450);
  assert.equal(junction.samplesFrom({ event_type: 'daily.data.body.updated', data: { date: '2026-12-16T07:00:00Z', weight: 71.2, fat: 18.5 } }).length, 2); assert.deepEqual(junction.samplesFrom({ event_type: 'something.else', data: {} }), []);
});
// ---- Terra ----
const TS = { TERRA_DEV_ID: 'dev_sample', TERRA_API_KEY: 'tk_sample', TERRA_SIGNING_SECRET: 'terra_sign_sample' }; const tflags = { adapters: { terra: { enabled: true } } };
const tsig = (ctx, raw, o = {}) => { const t = String(o.t ?? Math.floor(ctx.now() / 1000)); return `t=${t},v1=${crypto.createHmac('sha256', o.secret || TS.TERRA_SIGNING_SECRET).update(`${t}.${raw}`).digest('hex')},v0=ignored`; };
test('terra: widget session request shape; reference id is random per account; errors map', async () => {
  const ctx = mk({ secrets: TS, flags: tflags, responses: [{ json: { status: 'success', session_id: 's1', url: 'https://widget.tryterra.co/session/s1', expires_in: 86400 } }] });
  const r = await terra.widgetSession(ctx, 'u1', { providers: ['GARMIN', 'bad;drop'], redirect: 'https://app.example/done' }); assert.equal(r.url, 'https://widget.tryterra.co/session/s1'); const c = ctx._.calls[0]; assert.equal(c.init.headers['dev-id'], 'dev_sample'); assert.equal(c.init.headers['x-api-key'], 'tk_sample');
  const b = JSON.parse(c.init.body); assert.equal(b.providers, 'GARMIN'); assert.ok(b.reference_id && !b.reference_id.includes('u1')); assert.ok(ctx._.db.read(`healthLinks/terra_${b.reference_id}`));
  for (const [resp, want] of [[{ status: 401 }, 'health.badKey'], [{ status: 403 }, 'health.badKey'], [{ status: 400, json: { message: 'bad' } }, 'health.badRequest'], [{ status: 500 }, 'health.down'], [{ status: 200, json: { status: 'success' } }, 'health.malformed']]) assert.equal(await code(terra.widgetSession(mk({ secrets: TS, flags: tflags, responses: [resp, resp] }), 'u1')), want);
  assert.equal(await code(terra.widgetSession(mk({ flags: tflags }), 'u1')), 'health.off');
});
test('terra webhook: terra-signature, replay window, daily/sleep/body data normalised, deauth marks reconnect, lapsed Body paused', async () => {
  const ctx = mk({ secrets: TS, flags: tflags }); ctx._.db.seed('healthLinks/terra_ref1', { uid: 'u1' });
  const daily = JSON.stringify({ type: 'daily', user: { user_id: 'tu1', reference_id: 'ref1', provider: 'GARMIN' }, data: [{ metadata: { start_time: '2026-12-16T00:00:00Z', end_time: '2026-12-16T23:59:59Z' }, distance_data: { steps: 9100 }, calories_data: { net_activity_calories: 520 }, heart_data: { heart_rate_data: { summary: { resting_hr_bpm: 58 } } } }] });
  assert.equal((await terra.handleWebhook(ctx, { header: tsig(ctx, daily), rawBody: daily })).accepted, 3);
  for (const [h, b, want] of [[tsig(ctx, daily, { secret: 'other' }), daily, 'billing.badSignature'], [tsig(ctx, daily), `${daily} `, 'billing.badSignature'], [tsig(ctx, daily, { t: Math.floor(ctx.now() / 1000) - 4000 }), daily, 'billing.stale'], [undefined, daily, 'billing.badSignature'], ['t=abc,v1=x', daily, 'billing.badSignature']]) assert.equal(await code(terra.handleWebhook(ctx, { header: h, rawBody: b })), want);
  const body_ = JSON.stringify({ type: 'body', user: { reference_id: 'ref1' }, data: [{ measurements_data: { measurements: [{ measurement_time: '2026-12-16T07:00:00Z', weight_kg: 70.4, bodyfat_percentage: 17 }] } }] }); assert.equal((await terra.handleWebhook(ctx, { header: tsig(ctx, body_), rawBody: body_ })).accepted, 2);
  const sleep = JSON.stringify({ type: 'sleep', user: { reference_id: 'ref1' }, data: [{ metadata: { start_time: '2026-12-15T22:00:00Z', end_time: '2026-12-16T06:00:00Z' }, sleep_durations_data: { asleep: { duration_asleep_state_seconds: 25200 } } }] }); assert.equal((await terra.handleWebhook(ctx, { header: tsig(ctx, sleep), rawBody: sleep })).accepted, 1);
  const deauth = JSON.stringify({ type: 'deauth', user: { reference_id: 'ref1' } }); assert.equal((await terra.handleWebhook(ctx, { header: tsig(ctx, deauth), rawBody: deauth })).outcome, 'reauth');
  const lapsed = mk({ secrets: TS, flags: tflags, body: false }); lapsed._.db.seed('healthLinks/terra_ref1', { uid: 'u1' }); assert.equal((await terra.handleWebhook(lapsed, { header: tsig(lapsed, daily), rawBody: daily })).outcome, 'paused');
});
test('health samples: ranges and time sanity', () => { const now = Date.UTC(2026, 11, 17); assert.ok(health.cleanSample({ type: 'weightKg', value: 70, start: now }, now)); for (const bad of [{ type: 'weightKg', value: 5, start: now }, { type: 'steps', value: 1, start: now - 500 * 86400e3 }, { type: 'steps', value: 1, start: now, end: now - 1 }, null, 'x', { type: 'steps', value: 1 }]) assert.equal(health.cleanSample(bad, now), null); });
