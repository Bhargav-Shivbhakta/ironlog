'use strict';
// ops/backup.js verifyPrevious and the clean-up guard (release hardening 2026-12-26; K-10 review H1). "The export started" is not "the backup
// exists". Each run checks the earlier exports' operations, records the result, alerts on a failed, unfinished or missing day, and cleans up
// only when the newest export KNOWN to be good is within keepDays, never removing that one's folder or anything newer.
const test = require('node:test'); const assert = require('node:assert/strict');
const { testCtx, MemDb } = require('./support/ctx');
const backup = require('../ops/backup');

const MAIL = { RESEND_API_KEY: 're_test_fake_key', MAIL_FROM: 'Wrenna <ops@example.test>', OPS_ALERT_EMAIL: 'ceo@example.test', BACKUP_BUCKET: 'wr-backups' };
function countable(db) {
  const Q = Object.getPrototypeOf(Object.getPrototypeOf(db.collection('x')));
  if (!Q.count) Q.count = function () { const q = this; return { get: async () => { const s = await q.get(); return { data: () => ({ count: s.size }) }; } }; };
  db.listCollections = async () => [...new Set([...db.store.keys()].map((k) => k.split('/')[0]))].filter((n) => n !== 'ops').map((n) => db.collection(n));
  return db;
}
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const TODAY = Date.UTC(2026, 11, 17, 12);
function ctxWith(responses, runs = {}) {
  const db = countable(new MemDb()); db.seed('users/u1', { a: 1 });
  for (const [day, rec] of Object.entries(runs)) db.seed(`ops/backups/runs/${day}`, { day, ...rec });
  const ctx = testCtx({ secrets: MAIL, responses, googleToken: async () => 'ya29.test', db });
  ctx.flags = async () => ({ adapters: { resend: { enabled: true } } });
  return ctx;
}
const OP = (n) => `projects/demo-p/databases/(default)/operations/op${n}`;
const exportOk = (url, init) => { assert.match(url, /:exportDocuments$/); assert.equal(init.method, 'POST'); return { status: 200, json: { name: OP('new') } }; };
const mail = () => ({ status: 200, json: { id: 'm1' } });
const mailed = (ctx) => ctx._.calls.filter((c) => /resend\.com/.test(c.url)).map((c) => JSON.parse(c.init.body).text).join('\n');
const deletes = (ctx) => ctx._.calls.filter((c) => c.init && c.init.method === 'DELETE').map((c) => decodeURIComponent(c.url));

test('yesterday\'s export finished -> recorded ok, the clean-up runs and keeps that folder', async () => {
  const ctx = ctxWith([
    (url, init) => { assert.equal(url, `https://firestore.googleapis.com/v1/${OP(0)}`); assert.equal(init.method, 'GET'); return { status: 200, json: { name: OP(0), done: true, response: {} } }; },
    exportOk,
    () => ({ status: 200, json: { prefixes: ['daily/2026-11-01/', 'daily/2026-12-16/'] } }),
    () => ({ status: 200, json: { items: [{ name: 'daily/2026-11-01/x' }] } }), () => ({ status: 204 }),
  ], { '2026-12-16': { operation: OP(0) } });
  const r = await backup.run(ctx, { projectId: 'demo-p' });
  assert.equal(r.ok, true); assert.deepEqual(r.pruned, { folders: 1, removed: 1 });
  assert.equal(ctx._.db.read('ops/backups/runs/2026-12-16').result, 'ok');
  assert.equal(ctx._.queue.length, 0, 'every scripted call was made');
});

test('yesterday\'s export FAILED -> recorded failed, alert, and nothing is pruned (no good backup within 30 days)', async () => {
  const ctx = ctxWith([() => ({ status: 200, json: { name: OP(0), done: true, error: { code: 7, status: 'PERMISSION_DENIED', message: 'service agent cannot write the bucket' } } }), exportOk, mail], { '2026-12-16': { operation: OP(0) } });
  const r = await backup.run(ctx, { projectId: 'demo-p' });
  assert.equal(r.ok, true); assert.equal(r.pruned.held, true); assert.deepEqual(deletes(ctx), []);
  assert.ok(!ctx._.calls.some((c) => /storage\.googleapis\.com/.test(c.url)), 'the bucket is not even listed');
  assert.equal(ctx._.db.read('ops/backups/runs/2026-12-16').resultCode, 'PERMISSION_DENIED');
  assert.match(mailed(ctx), /2026-12-16 did not finish: failed \(PERMISSION_DENIED\)/); assert.match(mailed(ctx), /No backup is known to be good/);
  assert.ok(!/service agent/.test(mailed(ctx)), 'only the status code is mailed');
});

test('K-10 H1: 40 failed days and a missed day -> the last good backup is never deleted', async () => {
  const runs = {}; for (let d = 1; d <= 40; d++) { const day = dayOf(Date.UTC(2026, 10, 5) + d * 864e5); if (day !== '2026-12-16' && day < '2026-12-17') runs[day] = { operation: OP(d), result: 'failed' }; }
  const ctx = ctxWith([exportOk, mail], runs);
  const r = await backup.run(ctx, { projectId: 'demo-p' });
  assert.equal(r.pruned.held, true); assert.deepEqual(deletes(ctx), []); assert.match(mailed(ctx), /No backup record for the day before 2026-12-17/);
});

test('a good backup older than keepDays, with failures since -> held; a good one inside the window -> only older folders go', async () => {
  const old = ctxWith([exportOk, mail], { '2026-11-10': { operation: OP(1), result: 'ok' }, '2026-12-16': { operation: OP(2), result: 'failed' } });
  assert.equal((await backup.run(old, { projectId: 'demo-p' })).pruned.held, true); assert.deepEqual(deletes(old), []);
  const mid = ctxWith([exportOk, () => ({ status: 200, json: { prefixes: ['daily/2026-11-01/', 'daily/2026-11-15/', 'daily/2026-12-01/', 'daily/2026-12-16/'] } }),
    () => ({ status: 200, json: { items: [{ name: 'daily/2026-11-01/a' }] } }), () => ({ status: 204 }), () => ({ status: 200, json: { items: [{ name: 'daily/2026-11-15/a' }] } }), () => ({ status: 204 }), mail],
  { '2026-12-01': { operation: OP(1), result: 'ok' }, '2026-12-16': { operation: OP(2), result: 'failed' } });
  const r = await backup.run(mid, { projectId: 'demo-p' });
  assert.deepEqual(deletes(mid).map((u) => /daily\/([\d-]+)\//.exec(u)[1]), ['2026-11-01', '2026-11-15']);
  assert.equal(r.pruned.removed, 2); assert.match(mailed(mid), /newest good backup is 2026-12-01/);
});

test('still running, or unreadable -> recorded, alert, held; a strange operation name is never fetched; the first run ever is quiet', async () => {
  for (const [first, want] of [[() => ({ status: 200, json: { name: OP(0), done: false, metadata: { operationState: 'PROCESSING' } } }), 'running'], [() => ({ status: 403, json: {} }), 'unknown']]) {
    const ctx = ctxWith([first, exportOk, mail], { '2026-12-16': { operation: OP(0) } });
    const r = await backup.run(ctx, { projectId: 'demo-p' });
    assert.equal(r.pruned.held, true, want); assert.equal(ctx._.db.read('ops/backups/runs/2026-12-16').result, want); assert.match(mailed(ctx), new RegExp(`did not finish: ${want}`));
  }
  const odd = ctxWith([exportOk, mail], { '2026-12-16': { operation: 'https://evil.example/x' } });
  await backup.run(odd, { projectId: 'demo-p' }); assert.ok(!odd._.calls.some((x) => /evil/.test(x.url)));
  const first = ctxWith([exportOk], {});
  const r = await backup.run(first, { projectId: 'demo-p' }); assert.equal(r.pruned.held, true); assert.equal(mailed(first), '', 'no alert on the very first run');
  assert.equal(first._.queue.length, 0);
});
