'use strict';
const test = require('node:test'); const assert = require('node:assert/strict');
const { testCtx } = require('./support/ctx');
const resend = require('../adapters/resend');
const SECRETS = { RESEND_API_KEY: 're_test_fake_key', MAIL_FROM: 'Home Hub <hello@example.test>' };
const on = { adapters: { resend: { enabled: true } } };
const mk = (responses, o = {}) => { const c = testCtx({ secrets: SECRETS, flags: on, responses, ...o }); c.auth.email = async (uid) => (uid === 'u1' ? 'person@example.test' : null); return c; };
const URL = 'https://signed.example/exports/u1/job.json?sig=abc123456';

test('resend: builds the documented request; the address goes to the provider only, never to logs or docs', async () => {
  const c = mk([{ status: 200, json: { id: '49a3999c-0ce1-4ea6-ab68-afcd6dc2e794' } }]);
  const r = await resend.send(c, { uid: 'u1', template: 'export', url: URL, expiresAt: c._.clock.t + 7 * 86400000 });
  assert.equal(r.id, '49a3999c-0ce1-4ea6-ab68-afcd6dc2e794');
  const call = c._.calls[0]; assert.equal(call.url, 'https://api.resend.com/emails'); assert.equal(call.init.method, 'POST');
  const h = call.init.headers; assert.equal(h.authorization, 'Bearer re_test_fake_key'); assert.ok(h['idempotency-key'].length <= 256);
  const body = JSON.parse(call.init.body); assert.equal(body.to, 'person@example.test'); assert.match(body.html, /Download your data/); assert.match(body.text, /7 days/);
  assert.ok(!JSON.stringify(c._.logs).includes('person@example.test')); assert.equal(c._.db.paths('').length, 0);
});
test('resend: html escapes the link; non-https links and unknown templates are refused', async () => {
  const c = mk([{ status: 200, json: { id: 'x' } }]);
  await assert.rejects(resend.send(c, { uid: 'u1', template: 'export', url: 'http://plain.example/x-long-enough' }), (e) => e.code === 'input.invalid');
  await assert.rejects(resend.send(c, { uid: 'u1', template: 'promo', url: URL }), (e) => e.code === 'input.invalid');
  assert.ok(!resend.TEMPLATES.export({ url: 'https://a.example/?x="><script>', expiresAt: Date.now() + 1e9 }).html.includes('<script>'));
});
test('resend: every documented error maps to a plain code', async () => {
  const cases = [[401, { name: 'missing_api_key' }, 'mail.badKey'], [403, { name: 'restricted_api_key' }, 'mail.badKey'], [403, { name: 'validation_error' }, 'mail.badRequest'],
    [429, { name: 'daily_quota_exceeded' }, 'mail.outOfCredit'], [429, { name: 'monthly_quota_exceeded' }, 'mail.outOfCredit'], [429, { name: 'rate_limit_exceeded' }, 'mail.rateLimited'],
    [409, { name: 'concurrent_idempotent_requests' }, 'mail.rateLimited'], [422, { name: 'missing_required_field' }, 'mail.badRequest'], [400, { name: 'validation_error' }, 'mail.badRequest'],
    [500, { name: 'application_error' }, 'mail.down'], [503, { name: 'service_unavailable' }, 'mail.down'], [200, { nothing: 1 }, 'mail.malformed']];
  for (const [status, json, code] of cases) {
    const c = mk(Array(3).fill({ status, json })); await assert.rejects(resend.send(c, { uid: 'u1', template: 'export', url: URL }), (e) => e.code === code, `${status} ${json.name}`);
  }
  const c = mk([{ throw: 'TimeoutError' }, { throw: 'TimeoutError' }]); await assert.rejects(resend.send(c, { uid: 'u1', template: 'export', url: URL }), (e) => e.code === 'mail.down');
});
test('resend: off without flag or key; no address on the account is a clean refusal; self-test uses the documented test address', async () => {
  const off = testCtx({ secrets: SECRETS }); await assert.rejects(resend.send(off, { uid: 'u1', template: 'export', url: URL }), (e) => e.code === 'mail.off');
  const nokey = testCtx({ flags: on }); await assert.rejects(resend.send(nokey, { uid: 'u1', template: 'export', url: URL }), (e) => e.code === 'mail.off');
  const c = mk([]); await assert.rejects(resend.send(c, { uid: 'nobody', template: 'export', url: URL }), (e) => e.code === 'mail.badRequest'); assert.equal(c._.calls.length, 0);
  const t = mk([{ status: 200, json: { id: 'x' } }]); assert.deepEqual(await resend.selfTest(t), { ok: true }); assert.equal(JSON.parse(t._.calls[0].init.body).to, 'delivered@resend.dev');
});
test('ingest: strict per-token request rate and a payload size cap', async () => {
  const ingest = require('../adapters/ingest'); const { req, grant, YEAR } = require('./support/ctx');
  const c = testCtx(); grant(c._.db, 'u1', { b: YEAR, d: 0, h: 0 });
  const { token } = await ingest.createToken(c, req('u1', { label: 'x' }));
  const ok = { authorization: `Bearer ${token}`, body: { samples: [{ type: 'steps', value: 100, start: c._.clock.t - 3600e3, source: 'shortcut' }] } };
  for (let i = 0; i < 12; i++) await ingest.ingest(c, ok);
  await assert.rejects(ingest.ingest(c, ok), (e) => e.code === 'rate.limited');
  c._.clock.t += 61000; await assert.rejects(ingest.ingest(c, { authorization: ok.authorization, body: { samples: [{ type: 'steps', value: 1, note: 'x'.repeat(300000) }] } }), (e) => e.code === 'input.tooLarge');
});
test('bank link needs a second factor in this sign-in; the flag relaxes it for sandbox', async () => {
  const { requireEntitled } = require('../lib/entitled'); const { req, grant, YEAR } = require('./support/ctx');
  const c = testCtx(); grant(c._.db, 'u1', { b: 0, d: 0, h: YEAR }); const r = req('u1');
  await assert.rejects(requireEntitled(c, r, { bundle: 'h', mfa: 'bank' }), (e) => e.code === 'auth.mfaRequired');
  r.auth.token.firebase = { sign_in_second_factor: 'totp' }; await requireEntitled(c, r, { bundle: 'h', mfa: 'bank' });
  const c2 = testCtx({ flags: { mfa: { bank: false } } }); grant(c2._.db, 'u1', { b: 0, d: 0, h: YEAR }); await requireEntitled(c2, req('u1'), { bundle: 'h', mfa: 'bank' });
});
