'use strict';
// docs/ACCOUNTS.md §14: the sign-up ticket's per-IP counter lives in ipLimits/{sha256(ip | day)} with expireAt (the TTL policy removes it after
// within 3 days: end of the key's UTC day + 1 hour, lib/limit.js ipExpire), never in limits/ (no TTL there). No IP is stored; a new day is a new key.
const test = require('node:test'); const assert = require('node:assert/strict');
const fs = require('node:fs'); const path = require('node:path');
const { testCtx } = require('./support/ctx');
const A = require('../account/account');

const NOW = Date.UTC(2026, 11, 17, 12, 0, 0);
const ALL = { terms: true, privacy: true, notMedical: true, healthData: true };
const anon = (data, ip = '203.0.113.9') => ({ app: { appId: 'web' }, data, rawRequest: { ip, headers: {} } });
const code = async (p) => { try { await p; return 'ok'; } catch (e) { return e.code; } };

test('signupTicket counts per IP in ipLimits/ with the shared expiry (end of its day + 1 hour); nothing in limits/; the IP itself is never written', async () => {
  const c = testCtx({ t: NOW, flags: { signupsOpen: true } });
  await A.signupTicket(c, anon({ email: 'a@example.test', birthDate: '1990-03-04', accept: ALL }));
  assert.deepEqual(c._.db.paths('limits').filter((p) => /ip_/.test(p)), [], 'no limits/ip_* record any more');
  const ipDocs = c._.db.paths('ipLimits'); assert.equal(ipDocs.length, 1);
  const d = c._.db.read(ipDocs[0]); assert.equal(d.rate.signupTicket.count, 1);
  const exp = d.expireAt && (d.expireAt.toMillis ? d.expireAt.toMillis() : +d.expireAt); assert.equal(exp, Date.UTC(2026, 11, 18, 1), 'expires at the end of its day + 1 hour (lib/limit.js ipExpire)');
  assert.ok(!JSON.stringify(c._.db.dump ? c._.db.dump() : [ipDocs, d]).includes('203.0.113.9'), 'the IP is not stored');
  for (let i = 0; i < 19; i++) await A.signupTicket(c, anon({ email: `m${i}@example.test`, birthDate: '1990-03-04', accept: ALL }));
  assert.equal(await code(A.signupTicket(c, anon({ email: 'z@example.test', birthDate: '1990-03-04', accept: ALL }))), 'rate.limited', '20 an hour per IP');
  assert.equal(await code(A.signupTicket(c, anon({ email: 'z@example.test', birthDate: '1990-03-04', accept: ALL }, '198.51.100.7'))), 'ok', 'another IP is counted apart');
  c._.clock.t += 86400e3; assert.equal(await code(A.signupTicket(c, anon({ email: 'y@example.test', birthDate: '1990-03-04', accept: ALL }))), 'ok', 'a new day is a new key');
});
test('the TTL policy that removes these records exists (ipLimits.expireAt)', () => {
  const idx = JSON.parse(fs.readFileSync(path.join(__dirname, '../../firestore.indexes.json'), 'utf8'));
  assert.ok(idx.fieldOverrides.some((f) => f.collectionGroup === 'ipLimits' && f.fieldPath === 'expireAt' && f.ttl === true));
});
test('the IP key is an HMAC with the server secret (LOG_SALT), not a plain hash anyone can rebuild; no secret: a plain hash, never the IP', async () => {
  const crypto = require('node:crypto'); const was = process.env.LOG_SALT; const day = '2026-12-17';
  try {
    process.env.LOG_SALT = 'test-salt-not-real-0123456789abcdef';
    const k = require('../lib/limit').ipKey('203.0.113.9', day);
    assert.equal(k, crypto.createHmac('sha256', process.env.LOG_SALT).update(`ip:203.0.113.9|${day}`).digest('hex').slice(0, 40));
    assert.notEqual(k, crypto.createHash('sha256').update(`203.0.113.9|${day}`).digest('hex').slice(0, 40), 'not the unsalted hash');
    const c = testCtx({ t: NOW, flags: { signupsOpen: true } }); await A.signupTicket(c, anon({ email: 'a@example.test', birthDate: '1990-03-04', accept: ALL }));
    assert.deepEqual(c._.db.paths('ipLimits'), [`ipLimits/${require('../lib/limit').ipKey('203.0.113.9', '2026-12-17')}`]);
    process.env.LOG_SALT = 'another-salt-value-0123456789abcd'; assert.notEqual(require('../lib/limit').ipKey('203.0.113.9', day), k, 'the secret changes the key');
    delete process.env.LOG_SALT; assert.equal(require('../lib/limit').ipKey('203.0.113.9', day), crypto.createHash('sha256').update(`203.0.113.9|${day}`).digest('hex').slice(0, 40));
    assert.doesNotMatch(require('../lib/limit').ipKey('203.0.113.9', day), /203/);
  } finally { if (was === undefined) delete process.env.LOG_SALT; else process.env.LOG_SALT = was; }
});
test('lib/limit.js: lookup() and ipHit() key ipLimits/ with the same HMAC; production without LOG_SALT warns at startup, never silently', async () => {
  const limit = require('../lib/limit'); const crypto = require('node:crypto'); const was = process.env.LOG_SALT;
  try {
    process.env.LOG_SALT = 'test-salt-not-real-0123456789abcdef';
    const c = testCtx({ t: NOW }); const day = new Date(NOW).toISOString().slice(0, 10);
    const want = `ipLimits/${crypto.createHmac('sha256', process.env.LOG_SALT).update(`ip:198.51.100.4|${day}`).digest('hex').slice(0, 40)}`;
    assert.equal((await limit.ipHit(c, '198.51.100.4', 'waitlistIp')).ok, true);
    await limit.lookup(c, { rawRequest: { ip: '198.51.100.4', headers: {} } }, 'u1', 'food');
    assert.deepEqual(c._.db.paths('ipLimits'), [want], 'both write the one HMAC-keyed record');
    assert.ok(c._.db.read(want).rate.waitlistIp && c._.db.read(want).rate.food); assert.equal(limit.ipKey('198.51.100.4', day), want.slice(9));
    
  } finally { if (was === undefined) delete process.env.LOG_SALT; else process.env.LOG_SALT = was; }
  // the startup warning: only in production (Cloud Run's K_SERVICE, not the emulator) and only without a salt
  const env = { ...process.env }; const out = [];
  try {
    delete process.env.LOG_SALT; delete process.env.FUNCTIONS_EMULATOR; process.env.K_SERVICE = 'signupticket';
    assert.equal(limit.warnIfNoSalt((m) => out.push(m)), true); assert.match(out[0], /"severity":"WARNING".*LOG_SALT is not set/);
    process.env.LOG_SALT = 'x'.repeat(32); assert.equal(limit.warnIfNoSalt((m) => out.push(m)), false);
    delete process.env.LOG_SALT; process.env.FUNCTIONS_EMULATOR = 'true'; assert.equal(limit.warnIfNoSalt((m) => out.push(m)), false, 'the emulator stays quiet');
    delete process.env.K_SERVICE; delete process.env.FUNCTIONS_EMULATOR; assert.equal(limit.warnIfNoSalt((m) => out.push(m)), false, 'tests stay quiet');
  } finally { for (const k of ['LOG_SALT', 'K_SERVICE', 'FUNCTIONS_EMULATOR']) { if (env[k] === undefined) delete process.env[k]; else process.env[k] = env[k]; } }
  // and at load: a fresh process in production without the salt prints it once
  const { spawnSync } = require('node:child_process');
  const r = spawnSync(process.execPath, ['-e', "require('./lib/limit')"], { cwd: require('node:path').join(__dirname, '..'), env: { PATH: process.env.PATH, K_SERVICE: 'x' }, encoding: 'utf8' });
  assert.match(r.stderr, /config\.logSaltMissing/);
});
