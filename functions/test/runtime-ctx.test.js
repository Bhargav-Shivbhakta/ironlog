'use strict';
// runtime/ctx.js is the one file that binds firebase-admin; here the SDK modules are replaced by fakes (Module._load) so the wiring is checked without an emulator.
// What this proves: secret handling ("" / "off" / throwing = off), storage calls, task-queue naming and ALREADY_EXISTS mapping, flags read, auth helpers.
// What it cannot prove: that the real SDKs accept these calls (needs the emulator or a live project).
const test = require('node:test'); const assert = require('node:assert/strict'); const Module = require('node:module');
const calls = []; const files = new Map(); let docData = { exists: false }; let enqueueError = null; let userRecord = {};
const rec = (n, ...a) => { calls.push([n, ...a]); };
const fakeBucket = { file: (p) => ({
  save: async (b, o) => { rec('save', p, o); files.set(p, b); }, download: async () => { if (!files.has(p)) { const e = new Error('nf'); e.code = 404; throw e; } return [files.get(p)]; },
  delete: async (o) => { rec('delete', p, o); if (!files.has(p) && !(o && o.ignoreNotFound)) { const e = new Error('nf'); e.code = 404; throw e; } files.delete(p); },
  getMetadata: async () => { if (!files.has(p)) { const e = new Error('nf'); e.code = 404; throw e; } return [{ size: String(Buffer.from(files.get(p)).length) }]; }, getSignedUrl: async (o) => { rec('sign', p, o); return ['https://signed.test/' + p]; } }),
  deleteFiles: async (o) => { rec('deleteFiles', o); }, getFiles: async ({ prefix }) => [[...files.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name }))] };
const fakes = {
  'firebase-admin/app': { getApps: () => [1], initializeApp: () => rec('init') },
  'firebase-admin/firestore': { getFirestore: () => ({ settings: (o) => rec('settings', o), doc: (p) => ({ get: async () => { rec('docget', p); return { exists: docData.exists, data: () => docData.data }; } }) }), Timestamp: { fromMillis: (ms) => ({ ms }) }, FieldValue: { delete: () => 'DEL' } },
  'firebase-admin/auth': { getAuth: () => ({ setCustomUserClaims: async (u, c) => rec('claims', u, c), getUser: async (u) => { if (userRecord.missing) { const e = new Error('x'); e.code = 'auth/user-not-found'; throw e; } return userRecord; }, deleteUser: async (u) => { if (userRecord.missing) { const e = new Error('x'); e.code = 'auth/user-not-found'; throw e; } if (userRecord.boom) throw new Error('boom'); rec('deleteUser', u); } }) },
  'firebase-admin/functions': { getFunctions: () => ({ taskQueue: (q) => ({ enqueue: async (data, o) => { rec('enqueue', q, data, o); if (enqueueError) throw enqueueError; } }) }) },
  'firebase-admin/storage': { getStorage: () => ({ bucket: () => fakeBucket }) },
};
const load = Module._load; Module._load = function (req, ...r) { return fakes[req] || load.call(this, req, ...r); };
const { build, camel } = require('../runtime/ctx');
const secrets = { A: { value: () => 'real-key' }, B: { value: () => '' }, C: { value: () => 'off' }, D: { value: () => { throw new Error('not bound'); } } };
const ctx = build({ secrets, region: 'us-central1' });

test('camel: queue names become the function names', () => { assert.equal(camel('reminders-03'), 'reminders03'); assert.equal(camel('bank-sync'), 'bankSync'); assert.equal(camel('plain'), 'plain'); });
test('secrets: a real value is returned; "", "off", a throwing handle and an unknown name are all "not set"', () => {
  assert.equal(ctx.secret('A'), 'real-key'); for (const n of ['B', 'C', 'D', 'Z']) assert.equal(ctx.secret(n), undefined, n);
});
test('flags: reads config/flags, {} when the doc does not exist', async () => {
  docData = { exists: true, data: { skinShare: true } }; assert.deepEqual(await ctx.flags(), { skinShare: true }); assert.ok(calls.some((c) => c[0] === 'docget' && c[1] === 'config/flags'));
  docData = { exists: false }; assert.deepEqual(await ctx.flags(), {});
});
test('firestore is opened ignoring undefined properties; ts() and fieldDelete come from the SDK', () => {
  assert.ok(calls.some((c) => c[0] === 'settings' && c[1].ignoreUndefinedProperties === true)); assert.deepEqual(ctx.ts(5), { ms: 5 }); assert.equal(ctx.fieldDelete, 'DEL');
});
test('storage: put/get/remove/signedUrl/deletePrefix/list; a missing file is null, not an error', async () => {
  await ctx.storage.put('a/b.txt', Buffer.from('hi'), 'text/plain'); assert.deepEqual(calls.find((c) => c[0] === 'save')[2], { contentType: 'text/plain', resumable: false });
  assert.equal((await ctx.storage.get('a/b.txt')).toString(), 'hi'); assert.equal(await ctx.storage.get('a/none.txt'), null);
  assert.deepEqual(await ctx.storage.list('a/'), ['a/b.txt']);
  const t0 = Date.now(); assert.equal(await ctx.storage.signedUrl('a/b.txt', 60), 'https://signed.test/a/b.txt'); const s = calls.find((c) => c[0] === 'sign')[2]; assert.equal(s.action, 'read'); assert.ok(s.expires >= t0 + 60000 && s.expires <= Date.now() + 60000);
  await ctx.storage.remove('a/b.txt'); assert.deepEqual(calls.find((c) => c[0] === 'delete')[2], { ignoreNotFound: true }); assert.equal(await ctx.storage.get('a/b.txt'), null);
  await ctx.storage.put('a/c.txt', Buffer.from('hello'), 'text/plain'); assert.equal(await ctx.storage.removeSized('a/c.txt'), 5, 'size from metadata'); assert.equal(await ctx.storage.removeSized('a/c.txt'), null, 'nothing there');
  await ctx.storage.deletePrefix('users/u1/'); assert.deepEqual(calls.find((c) => c[0] === 'deleteFiles')[1], { prefix: 'users/u1/', force: true });
});
test('storage.get rethrows anything that is not a 404', async () => {
  fakeBucket.file = ((orig) => (p) => ({ ...orig(p), download: async () => { const e = new Error('denied'); e.code = 403; throw e; } }))(fakeBucket.file);
  await assert.rejects(ctx.storage.get('x'), { message: 'denied' });
});
test('tasks.enqueue: queue path uses region + camelCase function, task id = name, ALREADY_EXISTS is mapped to code 6, other errors pass through', async () => {
  await ctx.tasks.enqueue({ name: 'n1', queue: 'reminders-03', atMs: 1000, data: { a: 1 } }); const c = calls.find((x) => x[0] === 'enqueue');
  assert.equal(c[1], 'locations/us-central1/functions/reminders03'); assert.deepEqual(c[2], { a: 1 }); assert.equal(c[3].id, 'n1'); assert.equal(c[3].scheduleTime.getTime(), 1000);
  for (const err of [Object.assign(new Error('x'), { code: 'functions/task-already-exists' }), new Error('6 ALREADY_EXISTS: task')]) { enqueueError = err; await assert.rejects(ctx.tasks.enqueue({ name: 'n1', queue: 'q', atMs: 1, data: {} }), (e) => e.message === 'ALREADY_EXISTS' && e.code === 6); }
  enqueueError = new Error('quota'); await assert.rejects(ctx.tasks.enqueue({ name: 'n2', queue: 'q', atMs: 1, data: {} }), { message: 'quota' }); enqueueError = null;
});
test('auth: claims, revokedAfter (0 when never), email (null when the user is gone), deleteUser ignores user-not-found only', async () => {
  await ctx.auth.setClaims('u1', { b: 1 }); assert.deepEqual(calls.find((c) => c[0] === 'claims').slice(1), ['u1', { b: 1 }]);
  userRecord = { tokensValidAfterTime: 'Thu, 17 Dec 2026 10:00:00 GMT', email: 'x@example.test' }; assert.equal(await ctx.auth.revokedAfter('u1'), Date.parse('Thu, 17 Dec 2026 10:00:00 GMT')); assert.equal(await ctx.auth.email('u1'), 'x@example.test');
  userRecord = {}; assert.equal(await ctx.auth.revokedAfter('u1'), 0); assert.equal(await ctx.auth.email('u1'), null);
  userRecord = { missing: true }; assert.equal(await ctx.auth.email('u1'), null); await ctx.auth.deleteUser('u1');
  userRecord = { boom: true }; await assert.rejects(ctx.auth.deleteUser('u1'), { message: 'boom' }); userRecord = {};
});
test('oidc.verify: no Bearer header is null without calling Google', async () => { assert.equal(await ctx.oidc.verify('', { audience: 'a' }), null); assert.equal(await ctx.oidc.verify('Basic abc', { audience: 'a' }), null); });
