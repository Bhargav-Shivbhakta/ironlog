'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { testCtx, req, grant, YEAR } = require('./support/ctx');
const { requireEntitled } = require('../lib/entitled');
const { callable } = require('../lib/callable');
const limit = require('../lib/limit');
const idem = require('../lib/idempotency');
const { encrypt, decrypt } = require('../lib/crypto');
const { validate } = require('../lib/schema');
const { call, genericCode } = require('../lib/http');
const { scrub, makeLogger } = require('../lib/log');
const { bundleOf, lists } = require('../lib/catalog');
const code = async (p) => { try { await p; return null; } catch (e) { return e.code; } };

test('guard: no App Check -> appcheck.required; no auth -> auth.required; unverified email -> auth.emailUnverified', async () => {
  const ctx = testCtx();
  assert.equal(await code(requireEntitled(ctx, req('u1', {}, { noApp: true }), {})), 'appcheck.required');
  assert.equal(await code(requireEntitled(ctx, { app: { appId: 'w' }, data: {} }, {})), 'auth.required');
  assert.equal(await code(requireEntitled(ctx, req('u1', {}, { verified: false }), {})), 'auth.emailUnverified');
});
test('guard: App Check ok but no bundle -> entitlement.required; bundle active -> ok; other bundle not enough', async () => {
  const ctx = testCtx(); grant(ctx._.db, 'u1', { b: YEAR, d: 0, h: 0 });
  assert.equal(await code(requireEntitled(ctx, req('u1'), { bundle: 'h' })), 'entitlement.required');
  assert.equal((await requireEntitled(ctx, req('u1'), { bundle: 'b' })).uid, 'u1');
  assert.equal(await code(requireEntitled(ctx, req('nobody'), { bundle: 'b' })), 'entitlement.required');
});
test('guard: request body claiming plan:everything is ignored; an expired bundle is refused', async () => {
  const ctx = testCtx(); grant(ctx._.db, 'u1', { b: Math.floor(ctx.now() / 1000) - 5, d: 0, h: 0 });
  assert.equal(await code(requireEntitled(ctx, req('u1', { plan: 'everything', ent: { b: YEAR } }), { bundle: 'b' })), 'entitlement.required');
});
test('guard: revoked token, kill switch, oversize payload', async () => {
  const ctx = testCtx({ revoked: { u1: Date.UTC(2026, 11, 17, 11, 30) }, flags: { killSwitch: { ai: true } } }); grant(ctx._.db, 'u1', { b: YEAR });
  assert.equal(await code(requireEntitled(ctx, req('u1'), { bundle: 'b' })), 'auth.revoked');
  const c2 = testCtx({ flags: { killSwitch: { ai: true } } }); grant(c2._.db, 'u2', { b: YEAR });
  assert.equal(await code(requireEntitled(c2, req('u2'), { bundle: 'b', feature: 'ai' })), 'feature.off');
  assert.equal(await code(requireEntitled(c2, req('u2', { x: 'a'.repeat(40000) }), { bundle: 'b' })), 'input.tooLarge');
});
test('rate limit: 5 per window then rate.limited with retryAfter; window resets', async () => {
  const ctx = testCtx();
  for (let i = 0; i < 5; i++) await limit.hit(ctx, 'u1', 'ai');
  try { await limit.hit(ctx, 'u1', 'ai'); assert.fail('should refuse'); } catch (e) { assert.equal(e.code, 'rate.limited'); assert.ok(e.retryAfterSec > 0 && e.retryAfterSec <= 60); }
  ctx._.clock.t += 61000; await limit.hit(ctx, 'u1', 'ai');
  await limit.hit(ctx, 'u2', 'ai'); // another person is unaffected
});
test('quota: day and month caps, release gives units back, cost ceiling blocks', async () => {
  const ctx = testCtx(); const caps = { day: 3, month: 5, costMicroMonth: 1000 };
  assert.ok((await limit.reserve(ctx, 'u1', 'ai', 3, caps)).ok);
  assert.equal((await limit.reserve(ctx, 'u1', 'ai', 1, caps)).ok, false);
  await limit.release(ctx, 'u1', 'ai', 2); assert.ok((await limit.reserve(ctx, 'u1', 'ai', 1, caps)).ok);
  ctx._.clock.t += 86400e3; assert.ok((await limit.reserve(ctx, 'u1', 'ai', 2, caps)).ok);      // next day: month has 4 used, 1 left
  assert.equal((await limit.reserve(ctx, 'u1', 'ai', 2, caps)).ok, false);
  await limit.addCost(ctx, 'u2', 'ai', 0); assert.ok((await limit.reserve(ctx, 'u2', 'ai', 1, caps)).ok);
  await limit.addCost(ctx, 'u2', 'ai', 2000); assert.equal((await limit.reserve(ctx, 'u2', 'ai', 1, caps)).ok, false);
});
test('idempotency: webhook once(); crashed first attempt can be retaken; call guard blocks duplicates and replays results', async () => {
  const ctx = testCtx();
  assert.equal((await idem.begin(ctx, 'billingEvents/paddle_e1')).first, true);
  assert.equal((await idem.begin(ctx, 'billingEvents/paddle_e1')).first, false);
  ctx._.clock.t += 130e3; assert.equal((await idem.begin(ctx, 'billingEvents/paddle_e1')).retaken, true);
  await idem.finish(ctx, 'billingEvents/paddle_e1', { x: 1 }); const again = await idem.begin(ctx, 'billingEvents/paddle_e1');
  assert.equal(again.done, true);
  let runs = 0; let release; const slow = idem.guardCall(ctx, 'u1_a', 10, () => new Promise((r) => { runs++; release = r; }));
  assert.equal(await code(idem.guardCall(ctx, 'u1_a', 10, async () => { runs++; })), 'call.inFlight');
  release('R'); assert.equal(await slow, 'R'); assert.equal(await idem.guardCall(ctx, 'u1_a', 10, async () => { runs++; return 'no'; }), 'R'); assert.equal(runs, 1);
});
test('idempotency: a failed call frees the key so a retry can run', async () => {
  const ctx = testCtx(); await code(idem.guardCall(ctx, 'k', 10, async () => { throw new Error('boom'); }));
  assert.equal(await idem.guardCall(ctx, 'k', 10, async () => 'ok'), 'ok');
});
test('crypto: AES-GCM round trip, tamper and wrong aad fail, rotation by kid', () => {
  const secret = (n) => ({ ENC_KEY_1: Buffer.alloc(32, 1).toString('base64'), ENC_KEY_2: Buffer.alloc(32, 2).toString('base64') }[n]);
  const r = encrypt(secret, '1', 'sk-ant-sample', 'u1'); assert.equal(decrypt(secret, r, 'u1'), 'sk-ant-sample');
  assert.throws(() => decrypt(secret, r, 'u2')); assert.throws(() => decrypt(secret, { ...r, ct: Buffer.from('xx').toString('base64') }, 'u1'));
  const r2 = encrypt(secret, '2', 'new', 'u1'); assert.equal(decrypt(secret, r, 'u1'), 'sk-ant-sample'); assert.equal(decrypt(secret, r2, 'u1'), 'new');
  assert.throws(() => encrypt(() => undefined, '9', 'x'));
});
test('schema: type, range, enum, required, strip unknown, reject __proto__', () => {
  const s = { type: 'object', required: ['a'], additionalProperties: false, properties: { a: { type: 'integer', minimum: 1, maximum: 5 }, b: { type: 'string', maxLength: 3, enum: ['x', 'yy'] } } };
  assert.ok(validate(s, { a: 2, b: 'x' }).ok); assert.equal(validate(s, { a: 9 }).ok, false); assert.equal(validate(s, { b: 'x' }).ok, false);
  assert.equal(validate(s, { a: 1, z: 1 }).ok, false); assert.deepEqual(validate(s, { a: 1, z: 1 }, { strip: true }).value, { a: 1 });
  assert.equal(validate(s, JSON.parse('{"a":1,"__proto__":{"x":1}}')).ok, false);
});
test('schema (review L5): command.interpret args are closed: at most 6 fields, each a string of at most 60 characters, also in strip mode', () => {
  const args = require('../ai/tasks').TASKS['command.interpret'].output.properties.args;
  assert.equal(args.additionalProperties.type, 'string'); assert.equal(args.maxProperties, 6);
  const s = { type: 'object', additionalProperties: false, properties: { command: { type: ['string', 'null'] }, args } };
  for (const strip of [false, true]) {
    assert.deepEqual(validate(s, { command: 'todo.add', args: { title: 'Milk' } }, { strip }).value, { command: 'todo.add', args: { title: 'Milk' } });
    assert.equal(validate(s, { command: 'x', args: { title: { nested: 'object' } } }, { strip }).ok, false);
    assert.equal(validate(s, { command: 'x', args: { title: 'y'.repeat(61) } }, { strip }).ok, false);
    assert.equal(validate(s, { command: 'x', args: Object.fromEntries([...Array(7).keys()].map((i) => ['k' + i, 'v'])) }, { strip }).ok, false);
  }
});
test('http helper: parses json, maps timeout/network, retries on 503 then succeeds, generic code table', async () => {
  const ctx = testCtx({ responses: [{ status: 503 }, { status: 200, json: { a: 1 } }] });
  const r = await call(ctx, { url: 'https://x.test/a', retries: 1 }); assert.equal(r.status, 200); assert.deepEqual(r.json, { a: 1 });
  const c2 = testCtx({ responses: [{ throw: 'AbortError' }] }); assert.equal((await call(c2, { url: 'https://x.test' })).error, 'timeout');
  assert.equal(genericCode('bank', { status: 401 }), 'bank.badKey'); assert.equal(genericCode('bank', { status: 429 }), 'bank.rateLimited');
  assert.equal(genericCode('bank', { status: 200, ok: true, json: undefined }), 'bank.malformed'); assert.equal(genericCode('bank', { error: 'timeout' }), 'bank.down');
});
test('callable wrapper: AppError becomes a coded HttpsError; unknown errors leak nothing', async () => {
  class H extends Error { constructor(g, m, d) { super(m); this.g = g; this.d = d; } }
  const ctx = testCtx(); const f = callable(ctx, 'x', H, async (r) => { if (r.data.k === 1) { const { fail } = require('../lib/errors'); fail('ai.capped'); } throw new Error('secret sk-ant-123 leaked?'); });
  await assert.rejects(f({ data: { k: 1 }, auth: { uid: 'u1' } }), (e) => e.g === 'resource-exhausted' && e.message === 'ai.capped' && e.d.fallback === 'rules');
  await assert.rejects(f({ data: {}, auth: { uid: 'u1' } }), (e) => e.message === 'server.error' && !/sk-ant/.test(JSON.stringify(e.d)));
  assert.ok(!JSON.stringify(ctx._.logs).includes('sk-ant'));
});
test('log scrubbing: only allow-listed, safe-looking values reach the log', () => {
  const out = scrub({ uid: 'abc123', email: 'a@example.test', prompt: 'eat 500 kcal', code: 'ai.capped', token: 'tok', tokensIn: 10, outcome: 'user@example.org', fn: 'ai' });
  assert.deepEqual(out, { code: 'ai.capped', tokensIn: 10, outcome: '[dropped]', fn: 'ai' }, 'the uid is never written (no LOG_SALT: no user hash either; test/log.test.js)');
  const lines = []; makeLogger((l) => lines.push(l)).info('hello person@example.org', { uid: 'u1', email: 'a@example.test' }); assert.ok(!lines[0].includes('@example.test'));
});
test('catalog: every kind in data/kinds.js is classified (free or a bundle), no drift with the registry', async () => {
  const { KINDS } = await import('../../data/kinds.js'); const missing = Object.keys(KINDS).filter((k) => bundleOf(k) === null);
  assert.deepEqual(missing, []);
  const all = Object.values(lists).flat(); assert.equal(new Set(all).size, all.length, 'a kind sits in two bundles');
  for (const k of ['events', 'occasions', 'occasionCategories', 'alarms', 'focusSessions', 'dailyScores']) assert.equal(bundleOf(k), '', `${k} is free (CEO bundles 2026-12-18)`);
  for (const k of ['notes', 'lists', 'listItems']) assert.equal(bundleOf(k), 'h', `${k} is Home`);
  assert.equal(require('../lib/catalog').APP_BUNDLE.notes, 'h'); assert.equal(require('../lib/catalog').DOOR_BUNDLE.clock, '');
});
test('catalog: firestore.rules carries the bundle lists exactly as rulesFragment() prints them (review M5: rules and functions cannot drift)', () => {
  const rules = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../firestore.rules'), 'utf8');
  const m = /\/\/ catalog:begin\n([\s\S]*?)\n\s*\/\/ catalog:end/.exec(rules); assert.ok(m, 'catalog markers in firestore.rules');
  const norm = (t) => t.split('\n').map((l) => l.trim()).join('\n');
  assert.equal(norm(m[1]), norm(require('../lib/catalog').rulesFragment()));
  for (const fn of ['paidWriteOk(uid, kind);', 'householdPaidOk(hid, kind);']) assert.ok(rules.includes(fn), fn);
});
