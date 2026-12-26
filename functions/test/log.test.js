'use strict';
// Structured logs (lib/log.js): one helper, levels, a request id on every line of a call, and NO email or uid in any line, also when the
// real handlers run with the real logger (launch ops 2026-12-23).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { makeLogger, scrub, withRequest, ridOf } = require('../lib/log');
const { callable, httpResult } = require('../lib/callable');
const { testCtx, req, YEAR } = require('./support/ctx');
const { ok } = require('./fixtures/anthropic');
const { FAKE_KEY } = require('./support/fakes');

const UID = 'Zq3xV9mK2pLr8TbN4cYw7HdE1sJa';            // the shape of a Firebase uid (28 letters and digits), invented
const EMAIL = 'someone.private@example.test';
const capture = (o) => { const lines = []; return { lines, log: makeLogger((l) => lines.push(l), o), parsed: () => lines.map((l) => JSON.parse(l)) }; };
const clean = (lines) => { const all = lines.join('\n'); assert.ok(!all.includes(UID), 'a uid reached the log'); assert.ok(!all.includes(EMAIL) && !/@example\.test/.test(all), 'an email reached the log'); };

test('levels: debug < info < warn < error; LOG_LEVEL sets the lowest written; Cloud Logging severity names', () => {
  const a = capture({ level: 'warn' }); a.log.debug('d'); a.log.info('i'); a.log.warn('w'); a.log.error('e');
  assert.deepEqual(a.parsed().map((l) => l.severity), ['WARNING', 'ERROR']);
  const b = capture({ level: 'debug' }); b.log.debug('d'); assert.equal(b.parsed()[0].severity, 'DEBUG');
  const c = capture({}); c.log.debug('d'); c.log.info('i'); assert.deepEqual(c.parsed().map((l) => l.severity), ['INFO'], 'default info');
});
test('no email and no uid in any line: not in the fields, not in the message, not under another name; uid becomes a salted hash or nothing', () => {
  const was = process.env.LOG_SALT; delete process.env.LOG_SALT;
  try {
    const a = capture({}); a.log.info(`signed in ${EMAIL} as ${UID}`, { uid: UID, email: EMAIL, code: UID, reason: EMAIL, eventId: UID, fn: 'x', n: 3 });
    clean(a.lines); const l = a.parsed()[0]; assert.equal(l.user, undefined, 'no salt: no user field'); assert.equal(l.code, '[dropped]'); assert.equal(l.n, 3); assert.equal(l.fn, 'x');
    process.env.LOG_SALT = 'test-salt-not-real-0123456789abcdef';
    const b = capture({}); b.log.info('ok', { uid: UID }); b.log.info('ok', { uid: UID }); b.log.info('ok', { uid: 'someoneElse0000000000000000a' });
    clean(b.lines); const [x, y, z] = b.parsed(); assert.match(x.user, /^[0-9a-f]{12}$/); assert.equal(x.user, y.user, 'the same person, the same hash'); assert.notEqual(x.user, z.user);
    process.env.LOG_SALT = 'off'; const c = capture({}); c.log.info('ok', { uid: UID }); assert.equal(c.parsed()[0].user, undefined, '"off" counts as no salt');
  } finally { if (was === undefined) delete process.env.LOG_SALT; else process.env.LOG_SALT = was; }
  assert.deepEqual(scrub({ outcome: 'https://x.test/a?b', status: 'ok' }), { outcome: '[dropped]', status: 'ok' });
});
test('request id: every line of one call carries the same rid (across awaits), another call another; the trace header is used when present', async () => {
  const a = capture({ project: 'demo-proj' });
  await Promise.all([withRequest('rid-one', async () => { a.log.info('a1'); await new Promise((r) => setTimeout(r, 5)); a.log.info('a2'); }), withRequest('rid-two', async () => { a.log.info('b1'); })]);
  const by = a.parsed().reduce((m, l) => ({ ...m, [l.message]: l.rid }), {}); assert.equal(by.a1, 'rid-one'); assert.equal(by.a2, 'rid-one'); assert.equal(by.b1, 'rid-two');
  a.log.info('outside'); assert.equal(a.parsed().pop().rid, undefined);
  const t = ridOf({ headers: { 'x-cloud-trace-context': '0123456789abcdef0123456789abcdef/1;o=1' } }); assert.equal(t.trace, '0123456789abcdef0123456789abcdef'); assert.equal(t.rid, '0123456789abcdef');
  await withRequest(t.rid, async () => a.log.info('traced'), t.trace); assert.equal(a.parsed().pop()['logging.googleapis.com/trace'], 'projects/demo-proj/traces/0123456789abcdef0123456789abcdef');
  assert.match(ridOf(null).rid, /^[0-9a-f]{16}$/); assert.equal(withRequest('bad id <x>', () => 1), 1);
});
test('the callable and HTTP wrappers open one request scope; their own lines carry it and no uid', async () => {
  const a = capture({}); const ctx = testCtx(); ctx.log = a.log;
  class HttpsError extends Error { constructor(g, m, d) { super(m); this.g = g; this.d = d; } }
  const f = callable(ctx, 'demo', HttpsError, async () => { ctx.log.info('inside', { fn: 'demo', uid: UID }); return { ok: true }; });
  await f({ data: {}, auth: { uid: UID, token: { email: EMAIL } }, rawRequest: { headers: {} } });
  await httpResult(ctx, 'hook', async () => { ctx.log.info('hook ran', { fn: 'hook' }); return { status: 200 }; });
  const ls = a.parsed(); clean(a.lines); assert.ok(ls.length >= 3); assert.ok(ls.every((l) => typeof l.rid === 'string' && l.rid.length > 0));
  assert.equal(ls[0].rid, ls[1].rid, 'inside and the wrapper\'s "ok" line share the call\'s id'); assert.notEqual(ls[1].rid, ls[2].rid);
});
test('real handlers with the real logger: the AI door, the waitlist and the counters write no email and no uid', async () => {
  const a = capture({});
  const ai = testCtx({ secrets: { ANTHROPIC_API_KEY: FAKE_KEY }, responses: [ok({ options: [{ name: 'Brown rice', kcal: 190, why: 'More fibre' }] })] }); ai.log = a.log;
  ai._.db.seed(`entitlements/${UID}`, { effective: { b: YEAR }, subs: { p: { provider: 'paddle', status: 'active', expiresAt: YEAR * 1000, bundles: ['b'], eventTime: 1 } }, grants: {}, v: 1 }); ai._.db.seed(`users/${UID}/account/consent`, { ai: true });
  const r = await require('../ai/door').run(ai, req(UID, { task: 'diet.swap', input: { food: { name: `rice for ${EMAIL}`, kcal: 200 } } })); assert.equal(r.source, 'ai');
  const site = testCtx(); site.log = a.log;
  await require('../ops/landing').handleWaitlist(site, { method: 'POST', rawBody: JSON.stringify({ email: EMAIL, variant: 'mix' }), headers: { origin: 'https://wrenna.app', 'content-type': 'application/json', 'x-forwarded-host': 'wrenna.app', 'x-forwarded-for': '203.0.113.5, 35.191.0.1' } });
  await require('../ops/feature-count').handle(site, { method: 'POST', rawBody: JSON.stringify({ counts: { 'open.today': 1, [EMAIL]: 1 } }) });
  assert.ok(a.lines.length >= 3); clean(a.lines);
});
test('one helper: no function module writes to the console itself (scripts and emulator files excepted)', () => {
  const root = path.join(__dirname, '..'), bad = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (['node_modules', 'test', 'scripts'].includes(e.name)) continue; const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (f.endsWith('.js') && !f.endsWith('.emulator.js')) { const t = fs.readFileSync(f, 'utf8').split('\n'); t.forEach((line, i) => { if (/console\.(log|info|warn|error|debug)\(/.test(line) && !/require\.main === module/.test(line)) bad.push(`${path.relative(root, f)}:${i + 1}`); }); } } };
  walk(root); assert.deepEqual(bad, []);
});
