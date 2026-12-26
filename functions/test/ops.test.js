'use strict';
// ops/*.js: global AI spend cap and its automatic kill switch, ops alerts by mail, the daily backup (export, counts, 30-day prune),
// the Firestore anomaly alert, our error-report endpoint (scrub, limits) and the uptime check. All on fakes (MemDb, scripted http).
const test = require('node:test'); const assert = require('node:assert/strict');
const { testCtx, MemDb } = require('./support/ctx');
const spend = require('../ops/spend'); const alert = require('../ops/alert'); const backup = require('../ops/backup');
const usage = require('../ops/usage-watch'); const ce = require('../ops/client-error'); const uptime = require('../ops/uptime');
const anthropic = require('../ai/anthropic'); const brand = require('../config/brand');

const MAIL = { RESEND_API_KEY: 're_test_fake_key', MAIL_FROM: 'Wrenna <ops@example.test>', OPS_ALERT_EMAIL: 'ceo@example.test' };
const mailOn = { adapters: { resend: { enabled: true } } };
// a context whose ctx.flags() reads config/flags from the fake database (as production does)
function opsCtx(o = {}) {
  const ctx = testCtx({ secrets: { ...MAIL, ...(o.secrets || {}) }, responses: o.responses || [], googleToken: async () => 'ya29.test', db: o.db });
  ctx.flags = async () => ({ ...mailOn, ...(ctx._.db.read('config/flags') || {}) });
  if (o.flags) ctx._.db.seed('config/flags', o.flags);
  return ctx;
}
const ok = (json = { id: 'm1' }) => ({ status: 200, json });
const MICRO = 1e6;

// -- spend -------------------------------------------------------------------------------------------------------------------------
test('spend: shards add up per day and month; a new day starts from zero', async () => {
  const ctx = opsCtx(); let i = 0; const rnd = () => (i++ % 10) / 10;
  for (let k = 0; k < 20; k++) await spend.record(ctx, 0.05 * MICRO, { rnd });
  let t = await spend.totals(ctx); assert.equal(Math.round(t.dayUsd * 100), 100); assert.equal(Math.round(t.monthUsd * 100), 100);
  ctx._.clock.t += 86400000; t = await spend.totals(ctx); assert.equal(t.dayUsd, 0); assert.equal(Math.round(t.monthUsd * 100), 100, 'same month');
  assert.equal(ctx._.db.paths('ops/spend/shards/').length, 10);
});
test('spend: the day cap turns the AI kill switch on automatically, a platform call is then refused before any request, and it clears the next day', async () => {
  const ctx = opsCtx({ flags: { aiBudget: { dayUsd: 5, monthUsd: 100, expectedDayUsd: 100 } } });
  await spend.record(ctx, 4 * MICRO, { rnd: () => 0 }); assert.notEqual((ctx._.db.read('config/flags').killSwitch || {}).ai, true, 'under the cap');
  await spend.record(ctx, 1.5 * MICRO, { rnd: () => 0.5 });               // the shard check runs evaluate at once (no waiting for the schedule)
  const f = ctx._.db.read('config/flags'); assert.equal(f.killSwitch.ai, true); assert.equal(f.auto.ai.reason, 'cap.day'); assert.equal(f.auto.ai.prevKill, false);
  const before = ctx._.calls.length;
  const r = await anthropic.messages(ctx, { apiKey: 'platform-key', own: false, model: ctx.plans.MODELS.haiku.id, system: 's', messages: [] });
  assert.deepEqual([r.ok, r.code, r.off], [false, 'ai.unavailable', true]); assert.equal(ctx._.calls.length, before, 'no request reached the provider');
  ctx._.queue.push({ status: 200, json: { content: [{ type: 'text', text: 'ok' }], usage: { input_tokens: 1, output_tokens: 1 } } });
  const own = await anthropic.messages(ctx, { apiKey: 'own-key', own: true, model: ctx.plans.MODELS.haiku.id, system: 's', messages: [] });
  assert.equal(own.ok, true, "a person's own key is not stopped by our budget");
  ctx._.clock.t += 86400000; const e = await spend.evaluate(ctx);
  assert.equal(e.change.reason, 'cleared'); const g = ctx._.db.read('config/flags'); assert.equal(g.killSwitch.ai, false); assert.equal(g.auto.ai, undefined);
});
test('spend: a kill switch the CEO set by hand is never cleared automatically; the ladder steps degradeStep and keeps the manual step under it', async () => {
  const ctx = opsCtx({ flags: { killSwitch: { ai: true }, degradeStep: 1, aiBudget: { dayUsd: 1000, monthUsd: 10000, expectedDayUsd: 10 } } });
  await spend.evaluate(ctx); assert.equal(ctx._.db.read('config/flags').killSwitch.ai, true, 'manual kill kept');
  ctx._.db.seed('config/flags', { degradeStep: 1, aiBudget: { dayUsd: 1000, monthUsd: 10000, expectedDayUsd: 10 } });
  await spend.record(ctx, 21 * MICRO, { rnd: () => 0 }); await spend.evaluate(ctx);   // 2.1 x expected -> step 2
  let f = ctx._.db.read('config/flags'); assert.equal(f.degradeStep, 2); assert.equal(f.auto.ai.prevStep, 1);
  await spend.record(ctx, 10 * MICRO, { rnd: () => 0 }); await spend.evaluate(ctx);   // 3.1 x -> step 3 = AI off (door + anthropic refuse)
  f = ctx._.db.read('config/flags'); assert.equal(f.degradeStep, 3); assert.equal(spend.blocked(f), true);
  ctx._.clock.t += 86400000; await spend.evaluate(ctx); f = ctx._.db.read('config/flags'); assert.equal(f.degradeStep, 1, 'back to the manual step'); assert.equal(f.auto.ai, undefined);
});
test('spend: the month cap holds for the rest of the month; stepFor follows the DEGRADE ladder', async () => {
  const ctx = opsCtx({ flags: { aiBudget: { dayUsd: 1000, monthUsd: 3, expectedDayUsd: 1000 } } });
  await spend.record(ctx, 3 * MICRO, { rnd: () => 0 }); assert.equal(ctx._.db.read('config/flags').killSwitch.ai, true);
  ctx._.clock.t += 86400000; await spend.evaluate(ctx); assert.equal(ctx._.db.read('config/flags').killSwitch.ai, true, 'still this month');
  const L = ctx.plans.DEGRADE; const b = { expectedDayUsd: 10 };
  assert.deepEqual([1, 14.9, 15, 20, 30].map((d) => spend.stepFor({ dayUsd: d, budget: b }, L)), [0, 0, 1, 2, 3]);
});
test('spend: a platform call that succeeds is recorded at its real price; a failed one is not', async () => {
  const ctx = opsCtx(); ctx._.queue.push({ status: 200, json: { content: [{ type: 'text', text: 'ok' }], usage: { input_tokens: 1000000, output_tokens: 0 } } }, { status: 500, json: {} }, { status: 500, json: {} });
  await anthropic.messages(ctx, { apiKey: 'k', model: ctx.plans.MODELS.haiku.id, system: 's', messages: [] });
  assert.equal(Math.round((await spend.totals(ctx)).dayUsd * 100), 10, 'Haiku input $0.10 per million');
  await anthropic.messages(ctx, { apiKey: 'k', model: ctx.plans.MODELS.haiku.id, system: 's', messages: [] });
  assert.equal(Math.round((await spend.totals(ctx)).dayUsd * 100), 10);
});
test('spend watch: one email to the ops address when the switch flips, with the money lines and the runbook; nothing personal', async () => {
  const ctx = opsCtx({ flags: { aiBudget: { dayUsd: 2, monthUsd: 100, expectedDayUsd: 100 } }, responses: [ok()] });
  await ctx.db.doc('ops/spend/shards/0').set({ day: '2026-12-17', dayMicro: 2.5 * MICRO, month: '2026-12', monthMicro: 2.5 * MICRO });
  await spend.watch(ctx);
  const mail = ctx._.calls.find((c) => c.url === 'https://api.resend.com/emails'); assert.ok(mail); const body = JSON.parse(mail.init.body);
  assert.equal(body.to, 'ceo@example.test'); assert.match(body.subject, /^\[Wrenna ops\] AI spend$/); assert.match(body.text, /\$2\.50 of \$2/); assert.match(body.text, /ai-cost-spike\.md/);
});

// -- alerts and the mail adapter ---------------------------------------------------------------------------------------------------
test('alerts: one mail per kind per hour while open, a "Recovered" mail when cleared; mail off never throws', async () => {
  const ctx = opsCtx({ responses: [ok(), ok({ id: 'm2' }), ok({ id: 'm3' })] });
  assert.equal((await alert.raise(ctx, 'uptime', ['aiRun: down'])).mailed, true);
  ctx._.clock.t += 10 * 60000; assert.equal((await alert.raise(ctx, 'uptime', ['aiRun: down'])).mailed, false, 'not again within the hour');
  ctx._.clock.t += 60 * 60000; assert.equal((await alert.raise(ctx, 'uptime', ['aiRun: down'])).mailed, true);
  assert.equal((await alert.clear(ctx, 'uptime', ['back'])).mailed, true); assert.match(JSON.parse(ctx._.calls[2].init.body).subject, /Recovered: A check failed/);
  assert.equal((await alert.clear(ctx, 'uptime', [])).mailed, false, 'already clear');
  const off = opsCtx(); off.flags = async () => ({}); assert.equal((await alert.raise(off, 'backup', ['x'])).mailed, false);
  assert.ok(off._.logs.some(([lvl, m, f]) => lvl === 'E' && m === 'ops alert' && f.kind === 'backup'), 'the ERROR line is still written');
  await assert.rejects(() => alert.raise(ctx, 'nope', []));
});
test('sendOps: fixed subject and wording, facts reduced to plain characters, needs OPS_ALERT_EMAIL', async () => {
  const resend = require('../adapters/resend'); const ctx = opsCtx({ responses: [ok()] });
  await resend.sendOps(ctx, { kind: 'backup', facts: ['<script>x</script> 12 ok', 'a'.repeat(400)] });
  const b = JSON.parse(ctx._.calls[0].init.body); assert.doesNotMatch(b.html, /<script>/); assert.ok(b.text.split('\n').every((l) => l.length <= 200));
  const none = opsCtx({ secrets: { OPS_ALERT_EMAIL: '' } }); await assert.rejects(() => resend.sendOps(none, { kind: 'backup', facts: [] }), /mail.off/);
});

// -- backup ------------------------------------------------------------------------------------------------------------------------
function countable(db) {   // MemDb has no count() or root listCollections: add the two calls countAll uses
  const Q = Object.getPrototypeOf(Object.getPrototypeOf(db.collection('x')));
  if (!Q.count) Q.count = function () { const q = this; return { get: async () => { const s = await q.get(); return { data: () => ({ count: s.size }) }; } }; };
  db.listCollections = async () => [...new Set([...db.store.keys()].map((k) => k.split('/')[0]))].map((n) => db.collection(n));
  return db;
}
test('backup: exports the whole database to gs://<bucket>/daily/<day>, records counts, removes folders older than 30 days', async () => {
  const db = countable(new MemDb());
  db.seed('ops/backups/runs/2026-12-16', { day: '2026-12-16', operation: 'projects/demo-p/databases/(default)/operations/op0', result: 'ok' });   // yesterday's export is known good: the clean-up may run
  db.seed('users/u1', { a: 1 }); db.seed('users/u2', { a: 1 }); db.seed('users/u1/tasks/t1', {}); db.seed('users/u1/tasks/t2', {}); db.seed('users/u2/tasks/t3', {}); db.seed('households/h1', {});
  const responses = [
    (url, init) => { assert.equal(url, 'https://firestore.googleapis.com/v1/projects/demo-p/databases/(default):exportDocuments'); assert.equal(init.method, 'POST'); assert.deepEqual(JSON.parse(init.body), { outputUriPrefix: 'gs://wr-backups/daily/2026-12-17' }); assert.equal(init.headers.authorization, 'Bearer ya29.test'); return { status: 200, json: { name: 'projects/demo-p/databases/(default)/operations/op1' } }; },
    (url) => { assert.match(url, /\/b\/wr-backups\/o\?prefix=daily%2F&delimiter=%2F$/); return { status: 200, json: { prefixes: ['daily/2026-11-01/', 'daily/2026-11-16/', 'daily/2026-11-17/', 'daily/2026-12-16/'] } }; },
    (url) => { assert.match(url, /prefix=daily%2F2026-11-01%2F$/); return { status: 200, json: { items: [{ name: 'daily/2026-11-01/a.overall_export_metadata' }, { name: 'daily/2026-11-01/all_namespaces/output-0' }] } }; },
    (url, init) => { assert.equal(init.method, 'DELETE'); assert.match(url, /o\/daily%2F2026-11-01%2Fa\.overall_export_metadata$/); return { status: 204 }; },
    (url, init) => { assert.equal(init.method, 'DELETE'); return { status: 404 }; },
    (url) => { assert.match(url, /prefix=daily%2F2026-11-16%2F$/); return { status: 200, json: { items: [{ name: 'daily/2026-11-16/x' }] } }; },
    () => ({ status: 204 }),
  ];
  const ctx = opsCtx({ db, secrets: { BACKUP_BUCKET: 'wr-backups' }, responses });
  const r = await backup.run(ctx, { projectId: 'demo-p' });
  assert.equal(r.ok, true); assert.equal(r.uri, 'gs://wr-backups/daily/2026-12-17'); assert.deepEqual(r.pruned, { folders: 2, removed: 3 }, '11-16 is older than 30 days, 11-17 (30 days ago) is kept');
  const run = db.read('ops/backups/runs/2026-12-17'); assert.equal(run.counts.top.users, 2); assert.equal(run.counts.top.households, 1); assert.equal(run.counts.groups.tasks, 3);
  assert.equal(ctx._.queue.length, 0, 'every scripted call was made');
});
test('backup: no bucket set -> no export, one alert to the CEO; a refused export alerts with the HTTP status', async () => {
  const a = opsCtx({ responses: [ok()] }); assert.deepEqual(await backup.run(a, { projectId: 'demo-p' }), { ok: false, code: 'backup.off' });
  assert.match(JSON.parse(a._.calls[0].init.body).text, /BACKUP_BUCKET/);
  const b = opsCtx({ secrets: { BACKUP_BUCKET: 'wr-backups' }, responses: [{ status: 403, json: { error: { status: 'PERMISSION_DENIED' } } }, ok()] });
  const r = await backup.run(b, { projectId: 'demo-p' }); assert.equal(r.code, 'backup.exportRefused'); assert.match(JSON.parse(b._.calls[1].init.body).text, /HTTP 403/);
  assert.equal(backup.BUCKET_OK.test('gs://x'), false); assert.equal(backup.BUCKET_OK.test('my-bucket.backups'), true);
});

// -- Firestore anomaly -------------------------------------------------------------------------------------------------------------
const hours = (vals, end = Date.UTC(2026, 11, 17, 11)) => ({ timeSeries: [{ points: vals.map((v, i) => ({ interval: { endTime: new Date(end - i * 3600000).toISOString() }, value: { int64Value: String(v) } })) }] });
test('usage watch: an hour far above the usual hour AND the floor alerts; a quiet doubling does not', async () => {
  assert.deepEqual(usage.judge([{ value: 10 }, { value: 5 }, { value: 4 }, { value: 6 }], { factor: 3, floor: 100 }).anomaly, false, 'under the floor');
  assert.equal(usage.judge([{ value: 900 }, ...Array(30).fill({ value: 200 })], { factor: 3, floor: 100 }).anomaly, true);
  assert.equal(usage.median([3, 1, 2, 10]), 2.5);
  const base = Array(24 * 7).fill(20000);
  const ctx = opsCtx({ responses: [
    (url, init) => { assert.match(url, /^https:\/\/monitoring\.googleapis\.com\/v3\/projects\/demo-p\/timeSeries\?/); assert.match(decodeURIComponent(url), /document\/read_count/); assert.match(decodeURIComponent(url), /ALIGN_SUM/); assert.equal(init.headers.authorization, 'Bearer ya29.test'); return { status: 200, json: hours([900000, ...base]) }; },
    ok(), (url) => { assert.match(decodeURIComponent(url), /document\/write_count/); return { status: 200, json: hours([30000, ...base]) }; }] });
  const r = await usage.watch(ctx, { projectId: 'demo-p' });
  assert.equal(r.reads.anomaly, true); assert.equal(r.writes.anomaly, false); assert.equal(r.writes.baseline, 20000); assert.equal(ctx._.queue.length, 0);
  const mail = JSON.parse(ctx._.calls.find((c) => c.url === 'https://api.resend.com/emails').init.body); assert.match(mail.subject, /Firestore reads are unusually high/); assert.match(mail.text, /900000/);
  const bad = opsCtx({ responses: [{ status: 403, json: {} }, { status: 403, json: {} }] }); const e = await usage.watch(bad, { projectId: 'demo-p' });
  assert.equal(e.reads.error, 'usage.monitoringRefused');
});

// -- error reports -----------------------------------------------------------------------------------------------------------------
const post = (body, o = {}) => ({ method: 'POST', rawBody: typeof body === 'string' ? body : JSON.stringify(body), headers: { 'user-agent': o.ua || 'Mozilla/5.0 (iPhone) Mobile Safari/605.1' }, ip: o.ip || '203.0.113.9' });
test('error reports: personal data is scrubbed from the message and frames; only our own files are kept', () => {
  const s = ce.scrubText("Failed for jane.doe@example.com at https://wrenna.app/app/diet/?token=abc#/day/2026-12-01 with id 9f3a1c2e-1111-2222-3333-444455556666 and 'Jane Doe birthday' 5551234567 (reading 'title') 192.168.1.20 key AbCdEfGhIjKlMnOpQrStUvWx");
  for (const bad of ['jane', 'example.com', 'token', 'abc', '2026-12-01', '9f3a1c2e', 'Jane Doe', '5551234567', '192.168', 'AbCdEf']) assert.ok(!s.includes(bad), `${bad} in ${s}`);
  assert.match(s, /\(reading 'title'\)/, 'a quoted code name stays');
  const fr = ce.frames("TypeError: x\n    at draw (https://wrenna.app/assets/chunk-AB12CD34.js:1:2345)\n    at https://wrenna.app/assets/boot-ZZ.js?v=3:2:9\nrender@https://wrenna.app/features/diet/app.js:10:4\n    at <anonymous>");
  assert.deepEqual(fr, [{ fn: 'draw', file: 'chunk-AB12CD34.js', line: 1, col: 2345 }, { fn: '?', file: 'boot-ZZ.js', line: 2, col: 9 }, { fn: 'render', file: 'app.js', line: 10, col: 4 }]);
  assert.equal(ce.routeOf('#/diet/day/2026-12-01?x=1'), 'diet/day'); assert.equal(ce.routeOf('#/u/abc123'), 'u'); assert.equal(ce.browserOf('Mozilla/5.0 (iPhone) Mobile Safari/605.1'), 'safari-mobile');
});
test('error reports: stored once per fingerprint with a count and TTL; nothing that identifies the sender', async () => {
  ce._burst.minute = 0; const ctx = opsCtx({ secrets: { ERROR_SALT: 'salt-1' } });
  const rep = { kind: 'error', message: 'Cannot read properties of undefined (reading \'x\') for mary@example.org', stack: 'at f (https://s/assets/chunk-AAAAAAAA.js:1:2)', door: 'diet', v: 'r1a2b3c4', route: '#/diet/day/2026-12-01', uid: 'u-secret', email: 'mary@example.org' };
  for (let i = 0; i < 3; i++) assert.equal((await ce.handle(ctx, post(rep))).status, 204);
  const docs = ctx._.db.paths('opsErrors/'); assert.equal(docs.length, 1); const d = ctx._.db.read(docs[0]);
  assert.equal(d.count, 3); assert.equal(d.door, 'diet'); assert.equal(d.sample.route, 'diet/day'); assert.ok(d.expireAt > ctx.now());
  const all = JSON.stringify(ctx._.db.store.size ? [...ctx._.db.store.entries()] : []) + JSON.stringify(ctx._.logs);
  for (const bad of ['mary', 'u-secret', '203.0.113.9', '2026-12-01']) assert.ok(!all.includes(bad), bad);
});
test('error reports: size, shape and rate limits (20 an hour per sender, per-instance burst); GET is 405', async () => {
  ce._burst.minute = 0; const ctx = opsCtx();
  assert.equal((await ce.handle(ctx, { method: 'GET' })).status, 405);
  assert.equal((await ce.handle(ctx, post('x'.repeat(9000)))).status, 413);
  assert.equal((await ce.handle(ctx, post('not json'))).status, 400); assert.equal((await ce.handle(ctx, post('[1]'))).status, 400);
  const codes = []; for (let i = 0; i < 22; i++) codes.push((await ce.handle(ctx, post({ message: `boom ${i}` }, { ip: '198.51.100.1' }))).status);
  assert.equal(codes.filter((c) => c === 204).length, 20); assert.equal(codes.at(-1), 429);
  assert.equal((await ce.handle(ctx, post({ message: 'other sender' }, { ip: '198.51.100.2' }))).status, 204, 'another sender is not limited');
  ctx._.clock.t += 86400000; assert.equal((await ce.handle(ctx, post({ message: 'next day' }, { ip: '198.51.100.1' }))).status, 204, 'the daily hash changes');
  ce._burst.minute = Math.floor(ctx.now() / 60000); ce._burst.n = ctx.plans.OPS.clientError.perInstanceMinute; assert.equal((await ce.handle(ctx, post({ message: 'x' }, { ip: '1.1.1.1' }))).status, 429);
});

// -- uptime ------------------------------------------------------------------------------------------------------------------------
test('uptime: callables answering 401 without App Check are up; a 404 or 500 twice in a row emails the CEO once; recovery emails again', async () => {
  const fnUrl = (n) => `https://us-central1-demo-p.cloudfunctions.net/${n}`;
  const answer = (bad) => (url, init) => {
    if (url === 'https://wrenna.example/app/') return { status: 200, text: '<div id="app-root"></div>' };
    if (url === fnUrl('clientError')) { assert.equal(init.method, 'GET'); return { status: 405 }; }
    if (url === 'https://api.resend.com/emails') return { status: 200, json: { id: 'm' } };
    assert.equal(init.method, 'POST'); assert.equal(init.body, '{"data":{}}');
    return url === fnUrl(bad) ? { status: 503 } : { status: 401, json: { error: { status: 'UNAUTHENTICATED' } } };
  };
  const ctx = opsCtx({ secrets: { SITE_URL: 'https://wrenna.example' } }); ctx.http = async (url, init) => { const r = answer(ctx.bad)(url, init); ctx._.calls.push({ url, init }); return { status: r.status, text: async () => (r.text || JSON.stringify(r.json || {})) }; };
  ctx.bad = 'none'; let r = await uptime.run(ctx, { projectId: 'demo-p', region: 'us-central1' });
  assert.deepEqual(r.down, []); assert.equal(Object.keys(r.results).length, ctx.plans.OPS.uptime.callables.length + 3);
  ctx.bad = 'aiRun'; r = await uptime.run(ctx, { projectId: 'demo-p', region: 'us-central1' }); assert.deepEqual(r.down, [], 'one failed run is not enough');
  r = await uptime.run(ctx, { projectId: 'demo-p', region: 'us-central1' }); assert.deepEqual(r.down, ['aiRun']);
  const mails = () => ctx._.calls.filter((c) => c.url === 'https://api.resend.com/emails').map((c) => JSON.parse(c.init.body));
  assert.equal(mails().length, 1); assert.match(mails()[0].text, /aiRun: down for 2 checks \(last answer HTTP 503\)/);
  ctx.bad = 'none'; await uptime.run(ctx, { projectId: 'demo-p', region: 'us-central1' }); assert.equal(mails().length, 2); assert.match(mails()[1].subject, /Recovered/);
});
test('uptime: a hanging call times out and counts as down; SITE_URL must be a plain https origin', async () => {
  const ctx = opsCtx(); ctx.http = () => new Promise(() => {});
  const r = await uptime.probe(ctx, { url: 'https://x', expect: [200] }, 20); assert.deepEqual([r.ok, r.code], [false, 'timeout']);
  const c = opsCtx({ secrets: { SITE_URL: 'javascript:alert(1)' } }); assert.ok(!uptime.checks(c, { projectId: 'p', region: 'r' }).some((x) => x.name === 'site'));
});

test('brand: the server name equals core/brand.js', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../core/brand.js'), 'utf8');
  assert.equal(/name: '([^']+)'/.exec(src)[1], brand.NAME); assert.equal(/assistant: '([^']+)'/.exec(src)[1], brand.ASSISTANT);
});
