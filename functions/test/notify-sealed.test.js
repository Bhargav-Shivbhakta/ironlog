'use strict';
// round 5 server contract: notifyMember, sealed Skin/Training photos through storagePut/Get/Drop, To-Do sharePaused.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { testCtx, req, YEAR } = require('./support/ctx'); const { memStorage } = require('./support/memstorage');
const { notifyMember } = require('../push/notify'); const files = require('../adapters/files'); const R = require('../push/reminders'); const sp = require('../lib/sharepaused');
const code = async (p) => { try { await p; return null; } catch (e) { return e.code; } };
const fcmOk = { json: { name: 'projects/demo/messages/0:1' } }; const TOK = (n) => `fcm-token-${n}-`.padEnd(40, 'x');
const ALL = { b: YEAR, d: YEAR, h: YEAR };

function mkN({ responses = [fcmOk, fcmOk, fcmOk], bundles = ALL, settings } = {}) {
  const ctx = testCtx({ secrets: { FCM_PROJECT_ID: 'demo-hub' }, responses, googleToken: async () => 'ya29.fcm' }); const db = ctx._.db;
  db.seed('entitlements/u1', { effective: bundles, subs: {}, grants: {}, v: 1 });
  db.seed('users/u1', { householdId: 'h1' }); db.seed('users/u2', { householdId: 'h1' }); db.seed('users/u3', { householdId: '' }); db.seed('users/u4', { householdId: '' }); db.seed('users/u5', { householdId: 'h9' });
  for (const u of ['u1', 'u2']) db.seed(`households/h1/members/${u}`, { uid: u });
  db.seed('users/u2/pushSubscriptions/s1', { owner: 'u2', platform: 'web', token: TOK(1), doors: ['today'], failCount: 0 });
  db.seed('users/u3/pushSubscriptions/s1', { owner: 'u3', platform: 'web', token: TOK(3), doors: ['pledge'], failCount: 0 });
  if (settings) db.seed('users/u2/settings/notify', settings); return { ctx, db };
}
const send = (ctx, data, uid = 'u1') => notifyMember(ctx, req(uid, { toUid: 'u2', type: 'pledge.cheer', pledgeId: 'p1', name: 'Sam', ...data }));

test('notifyMember: a household member gets a fixed message by push and one notice record; the text is the server\'s', async () => {
  const { ctx, db } = mkN(); assert.deepEqual(await send(ctx, {}), { ok: true, delivered: true });
  const m = JSON.parse(ctx._.calls[0].init.body).message; assert.equal(m.token, TOK(1)); assert.deepEqual(m.notification, { title: 'Sam cheered you on', body: 'Open Pledge to see it.' });
  const [rec] = [...db.store].filter(([k]) => k.startsWith('users/u2/reminders/')).map(([, v]) => v); assert.equal(rec.title, 'Sam cheered you on'); assert.equal(rec.state, 'sent'); assert.equal(rec.owner, 'u2'); assert.equal(rec.sourceId, 'p1');
  assert.ok(!JSON.stringify(ctx._.logs).includes('Sam'), 'the name is never logged');
  assert.equal((await send(mkN().ctx, { type: 'pledge.nudge', name: undefined })).delivered, true); assert.equal((await send(mkN().ctx, { type: 'pledge.invite.cancel' })).ok, true);
});
test('notifyMember: only the three types, a plain first name, no free text, no stray recipients', async () => {
  const { ctx } = mkN();
  for (const bad of [{ type: 'pledge.custom' }, { type: undefined }, { type: '__proto__' }, { type: 'toString' }, { name: 'x'.repeat(41) }, { name: 'Sam <b>hi</b>' }, { name: 'see http://x.y/z' }, { name: 'Sam1' }, { name: 5 }, { toUid: '../u2' }, { toUid: '' }, { pledgeId: 'a/b' }, { pledgeId: undefined }]) assert.equal(await code(send(ctx, bad)), 'input.invalid', JSON.stringify(bad));
  const r = await notifyMember(ctx, req('u1', { toUid: 'u2', type: 'pledge.cheer', pledgeId: 'p1', text: 'FREE TEXT', title: 'T', body: 'B' })); assert.equal(r.ok, true);
  assert.ok(!ctx._.calls.some((c) => /FREE TEXT/.test(c.init.body)), 'extra fields never travel'); assert.deepEqual(Object.keys(r).sort(), ['delivered', 'ok']);
  assert.equal(await code(notifyMember(ctx, req('u1', { toUid: 'u2', type: 'pledge.cheer', pledgeId: 'p1', name: "Anne-Marie O'Neil" }))), null);
});
test('notifyMember: not signed in, no App Check, no paid plan at all (any paid plan may nudge)', async () => {
  const { ctx } = mkN(); assert.equal(await code(notifyMember(ctx, { data: {}, app: { appId: 'w' } })), 'auth.required'); assert.equal(await code(notifyMember(ctx, req('u1', { toUid: 'u2' }, { noApp: true }))), 'appcheck.required');
  assert.equal(await code(send(mkN({ bundles: { b: 0, d: 0, h: 0 } }).ctx, {})), 'entitlement.required');
  assert.notEqual(await code(send(mkN({ bundles: { b: 0, d: 0, h: YEAR } }).ctx, {})), 'entitlement.required', 'Home alone is enough');
});
test('notifyMember: a stranger, myself, a missing person and a block all answer the same not.found; a supporter or circle member is allowed', async () => {
  const { ctx, db } = mkN();
  for (const to of ['u3', 'u5', 'u1', 'nobody']) assert.equal(await code(send(ctx, { toUid: to })), 'not.found', to);
  db.seed('users/u1/pledgeShares/p1', { supporter: { uid: 'u3', state: 'agreed' } }); assert.equal((await send(ctx, { toUid: 'u3' })).delivered, true, 'my supporter');
  assert.equal(await code(send(ctx, { toUid: 'u3', pledgeId: 'other' })), 'not.found', 'a different pledge'); db.seed('users/u1/pledgeShares/p1', { supporter: { uid: 'u3', state: 'stopped' } }); assert.equal(await code(send(ctx, { toUid: 'u3' })), 'not.found', 'stopped');
  db.seed('users/u4/pledgeShares/p7', { supporter: { uid: 'u1', state: 'agreed' } }); db.seed('users/u4/pushSubscriptions/s1', { owner: 'u4', token: TOK(4), doors: ['today'], platform: 'web' }); assert.equal((await send(ctx, { toUid: 'u4', pledgeId: 'p7' })).ok, true, 'I support them');
  db.seed('users/u1/pledges/p2', { supporters: ['u3'] }); assert.equal((await send(ctx, { toUid: 'u3', pledgeId: 'p2' })).ok, true, 'pledges.supporters');
  db.seed('users/u1/circleRefs/c1', {}); db.seed('circles/c1', { state: 'active' }); db.seed('circles/c1/members/u5', { uid: 'u5' }); db.seed('users/u5/pushSubscriptions/s1', { owner: 'u5', token: TOK(5), doors: ['today'], platform: 'web' });
  assert.equal((await send(ctx, { toUid: 'u5' })).ok, true, 'circle member'); db.seed('circles/c1', { state: 'closed' }); assert.equal(await code(send(ctx, { toUid: 'u5' })), 'not.found', 'closed circle');
  db.seed('blocks/u2', { list: { u1: 1 } }); assert.equal(await code(send(ctx, {})), 'not.found', 'receiver blocked sender'); db.seed('blocks/u2', { list: {} }); db.seed('blocks/u1', { list: { u2: 1 } }); assert.equal(await code(send(ctx, {})), 'not.found', 'sender blocked receiver');
  assert.equal(ctx._.calls.length, 4);
});
test('notifyMember: rate limits per sender, per pair and per person; the 6th in an hour is refused', async () => {
  const { ctx } = mkN({ responses: Array(10).fill(fcmOk) }); for (let i = 0; i < 5; i++) await send(ctx, {}); assert.equal(await code(send(ctx, {})), 'rate.limited');
  ctx._.clock.t += 3600e3 + 1; assert.equal((await send(ctx, {})).ok, true, 'the window passes');
  const b = mkN({ responses: Array(40).fill(fcmOk) }); b.db.seed('limits/u1', { rate: { notify: { start: b.ctx.now(), count: 30 } } }); assert.equal(await code(send(b.ctx, {})), 'rate.limited', 'per sender');
  assert.equal(b.ctx._.calls.length, 0);
});
test('notifyMember: the receiver\'s settings win (off, Pledge off, kind off, paused today, quiet hours); no device is not an error', async () => {
  for (const settings of [{ on: false }, { apps: { pledge: false } }, { kinds: { 'pledge.cheer': false } }, { pausedDay: '2026-12-17', tz: 'UTC' }]) {
    const { ctx, db } = mkN({ settings }); assert.deepEqual(await send(ctx, {}), { ok: true, delivered: false }, JSON.stringify(settings)); assert.equal(ctx._.calls.length, 0); assert.equal([...db.store.keys()].filter((k) => k.startsWith('users/u2/reminders/')).length, 0, 'nothing written');
  }
  const q = mkN({ settings: { quiet: { enabled: true, from: '09:00', to: '15:00' }, tz: 'UTC' } }); assert.deepEqual(await send(q.ctx, {}), { ok: true, delivered: false }); assert.equal(q.ctx._.calls.length, 0, 'no push in quiet hours');
  assert.equal([...q.db.store.entries()].filter(([k]) => k.startsWith('users/u2/reminders/'))[0][1].held, 'quiet', 'but the notice is there');
  const none = mkN(); none.db.store.delete('users/u2/pushSubscriptions/s1'); assert.deepEqual(await send(none.ctx, {}), { ok: true, delivered: false });
  const dead = mkN({ responses: [{ status: 404, json: { error: { code: 404, status: 'NOT_FOUND', message: 'x', details: [{ '@type': 'type.googleapis.com/google.firebase.fcm.v1.FcmError', errorCode: 'UNREGISTERED' }] } } }] }); assert.equal((await send(dead.ctx, {})).delivered, false); assert.equal(dead.db.store.has('users/u2/pushSubscriptions/s1'), false, 'a dead token is dropped');
});

// ---- sealed photos ----
const SEALED = Buffer.from(Array.from({ length: 300 }, (_, i) => (i * 37) % 256)); const b64 = (b) => Buffer.from(b).toString('base64');
function mkS(o = {}) {
  const st = memStorage(); const ctx = testCtx({ storage: st, flags: { adapters: { storage: { enabled: true } } } }); const db = ctx._.db;
  db.seed('entitlements/u1', { effective: o.bundles || ALL, subs: {}, grants: {}, v: 1 }); db.seed('users/u1', {}); return { ctx, st, db };
}
const P = (ctx, d, uid = 'u1') => files.upload(ctx, req(uid, { skinPath: 'skinPhotos/u1/a1.bin', type: 'application/octet-stream', file: b64(SEALED), ...d }));
test('storagePut skinPath: sealed bytes stored as sent, never inspected, counted, got by a link, dropped by size', async () => {
  const { ctx, st, db } = mkS(); assert.deepEqual(await P(ctx, {}), { path: 'skinPhotos/u1/a1.bin' }); assert.deepEqual(st.files.get('skinPhotos/u1/a1.bin').buf, SEALED); assert.equal(st.files.get('skinPhotos/u1/a1.bin').type, 'application/octet-stream');
  assert.deepEqual(db.read('limits/u1').storage, { bytes: 300, files: 1 }); const png = Buffer.from('iVBORw0KGgo=', 'base64'); await P(ctx, { skinPath: 'skinPhotos/u1/b.bin', file: b64(png) }); assert.equal(st.files.has('skinPhotos/u1/b.bin'), true, 'looks like a PNG: still just bytes');
  assert.deepEqual(await P(ctx, {}), { path: 'skinPhotos/u1/a1.bin' }, 'same path and size again: an answered retry'); assert.deepEqual(db.read('limits/u1').storage, { bytes: 300 + png.length, files: 2 }, 'not counted twice');
  assert.equal(await code(P(ctx, { file: b64(Buffer.alloc(299, 1)) })), 'input.invalid', 'never replaced');
  const g = await files.url(ctx, req('u1', { path: 'skinPhotos/u1/a1.bin' })); assert.match(g.url, /skinPhotos\/u1\/a1\.bin\?ttl=600/);
  assert.deepEqual(await files.drop(ctx, req('u1', { path: 'skinPhotos/u1/a1.bin' })), { ok: true }); assert.equal(st.files.has('skinPhotos/u1/a1.bin'), false); assert.deepEqual(db.read('limits/u1').storage, { bytes: png.length, files: 1 });
  await files.drop(ctx, req('u1', { path: 'skinPhotos/u1/a1.bin' })); assert.deepEqual(db.read('limits/u1').storage, { bytes: png.length, files: 1 }, 'second drop changes nothing');
});
test('storagePut skinPath: owner only, 3 MB, octet-stream only, path shape, Body bundle, flag, quota; a lapsed account can still drop and see', async () => {
  const { ctx, st, db } = mkS();
  for (const [d, c] of [[{ skinPath: 'skinPhotos/u2/a.bin' }, 'not.found'], [{ type: 'image/png' }, 'input.invalid'], [{ type: undefined }, 'input.invalid'], [{ skinPath: 'skinPhotos/u1/../u2/a' }, 'input.invalid'], [{ skinPath: 'skinPhotos/u1/' }, 'input.invalid'], [{ skinPath: 'skinPhotos/u1/a/b' }, 'input.invalid'],
    [{ skinPath: 'users/u1/files/x' }, 'input.invalid'], [{ skinPath: 'skinPhotos/u1/.hidden' }, 'input.invalid'], [{ noteId: 'n1' }, 'input.invalid'], [{ scope: 'household' }, 'input.invalid'], [{ file: '' }, 'input.invalid'], [{ file: 'not base64!' }, 'input.invalid'], [{ size: 5 }, 'input.invalid'],
    [{ file: b64(Buffer.alloc(3 * 1024 * 1024 + 1, 7)) }, 'input.tooLarge']]) assert.equal(await code(P(ctx, d)), c, JSON.stringify(d).slice(0, 60));
  assert.equal(st.files.size, 0); const big = Buffer.alloc(3 * 1024 * 1024, 7); assert.equal(await code(P(ctx, { file: b64(big) })), null, 'exactly 3 MB is fine');
  assert.equal(await code(P(mkS({ bundles: { b: 0, d: YEAR, h: YEAR } }).ctx, {})), 'entitlement.required', 'Body bundle'); assert.equal(await code(files.upload(testCtx({ storage: memStorage() }), { data: { skinPath: 'skinPhotos/u1/a1.bin', type: 'application/octet-stream', file: b64(SEALED) }, app: { appId: 'w' } })), 'auth.required');
  const q = mkS(); q.db.seed('limits/u1', { storage: { bytes: 250 * 1024 * 1024 - 10, files: 3 } }); assert.equal(await code(P(q.ctx, {})), 'quota.exceeded'); assert.equal(q.st.files.size, 0);
  const off = mkS(); off.ctx.flags = async () => ({ adapters: {} }); assert.equal(await code(P(off.ctx, {})), 'storage.off');
  const lapsed = mkS({ bundles: { b: 0, d: 0, h: 0 } }); lapsed.st.files.set('skinPhotos/u1/z.bin', { buf: SEALED }); assert.equal((await files.url(lapsed.ctx, req('u1', { path: 'skinPhotos/u1/z.bin' }))).expiresAt > 0, true); await files.drop(lapsed.ctx, req('u1', { path: 'skinPhotos/u1/z.bin' })); assert.equal(lapsed.st.files.size, 0);
  assert.equal(await code(files.url(ctx, req('u2', { path: 'skinPhotos/u1/a1.bin' }))), 'not.found'); assert.equal(await code(files.drop(ctx, req('u2', { path: 'skinPhotos/u1/a1.bin' }))), 'not.found'); assert.equal(await code(files.proofDrop(ctx, req('u1', { path: 'skinPhotos/u1/a1.bin' }))), 'not.found', 'chore drop never touches sealed photos');
});
test('storage.rules and the server agree on the sealed path, the 3 MB cap and the type', () => {
  const fs = require('node:fs'); const rules = fs.readFileSync(require('node:path').join(__dirname, '..', '..', 'storage.rules'), 'utf8'); const plans = require('../config/plans');
  assert.match(rules, /match \/skinPhotos\/\{uid\}\/\{file\}/); assert.match(rules, new RegExp(`<= ${plans.FILES.sealedMaxBytes / 1024 / 1024} \\* 1024 \\* 1024`)); assert.match(rules, /contentType == 'application\/octet-stream'/); assert.match(rules, /paidBody\(\)/);
});

// ---- To-Do sharePaused ----
test('sharePaused: a paused list tells nobody but its owner; un-pausing takes effect at once; only a real true pauses', async () => {
  const ctx = testCtx(); const db = ctx._.db; db.seed('users/o/taskLists/L1', { name: 'Home', circleId: 'c1', sharePaused: true }); db.seed('users/o/taskLists/L2', { name: 'Work', circleId: 'c1', sharePaused: 'yes' }); db.seed('circles/c1/taskLists/L3', { sharePaused: true });
  const t = (listId, recipient, extra = {}) => sp.mayTell(ctx, { owner: 'o', recipient, listId, circleId: 'c1', ...extra });
  assert.equal(await t('L1', 'x'), false); assert.equal(await t('L1', 'o'), true, 'the owner still hears'); assert.equal(await t('L2', 'x'), true); assert.equal(await t('L3', 'x'), false, 'shared-space list'); assert.equal(await t('nolist', 'x'), true);
  assert.equal(await sp.mayTell(ctx, { owner: 'o', recipient: 'x', listId: '../x' }), true);
  db.seed('users/o/taskLists/L1', { name: 'Home', circleId: 'c1', sharePaused: false }); assert.equal(await t('L1', 'x'), true);
  db.seed('users/o/taskLists/L1', { sharePaused: true }); db.seed('users/x/pushSubscriptions/s1', { owner: 'x', token: TOK(8), doors: ['today'], platform: 'web' });
  assert.equal((await R.onInboxCreated(ctx, { uid: 'x', id: 'i1', data: { status: 'new', owner: 'o', listId: 'L1', circleId: 'c1' } })).outcome, 'paused'); assert.equal(ctx._.calls.length, 0, 'no push');
  ctx._.queue.push(fcmOk); assert.equal((await R.onInboxCreated(ctx, { uid: 'x', id: 'i2', data: { status: 'new', owner: 'o' } })).outcome, 'sent', 'a note that is not about a list is unchanged');
});

// ---- Budget receipts: the path budget/receipts/<txn>-<rand> in the caller's own space ----
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(100, 3)]);
const RP = (ctx, d = {}, uid = 'u1') => files.upload(ctx, req(uid, { receiptPath: 'budget/receipts/t1-ab12cd', type: 'image/png', file: b64(PNG), ...d }));
test('storagePut receiptPath: a real image stored in the caller\'s own space, counted, got by a link, dropped; the same path is another file for another person', async () => {
  const { ctx, st, db } = mkS(); assert.deepEqual(await RP(ctx), { path: 'budget/receipts/t1-ab12cd' }); assert.deepEqual(st.files.get('users/u1/files/budget/receipts/t1-ab12cd').buf, PNG);
  assert.deepEqual(db.read('limits/u1').storage, { bytes: PNG.length, files: 1 }); assert.deepEqual(await RP(ctx), { path: 'budget/receipts/t1-ab12cd' }, 'a retry'); assert.deepEqual(db.read('limits/u1').storage, { bytes: PNG.length, files: 1 });
  const g = await files.url(ctx, req('u1', { path: 'budget/receipts/t1-ab12cd' })); assert.match(g.url, /users\/u1\/files\/budget\/receipts\/t1-ab12cd\?ttl=600/);
  assert.match((await files.url(ctx, req('u2', { path: 'budget/receipts/t1-ab12cd' }))).url, /users\/u2\/files\/budget/, 'u2 only ever reaches their own space, never u1\'s file');
  assert.deepEqual(await files.drop(ctx, req('u1', { path: 'budget/receipts/t1-ab12cd' })), { ok: true }); assert.equal(st.files.size, 0); assert.deepEqual(db.read('limits/u1').storage, { bytes: 0, files: 0 });
});
test('storagePut receiptPath: refused for a wrong path, a fake image, a text file, too big, no Home bundle, the flag off; never replaces', async () => {
  const { ctx, st } = mkS();
  for (const [d, c] of [[{ receiptPath: 'budget/receipts/../x' }, 'input.invalid'], [{ receiptPath: 'budget/other/x' }, 'input.invalid'], [{ receiptPath: 'budget/receipts/a/b' }, 'input.invalid'], [{ type: 'text/plain' }, 'input.invalid'], [{ type: 'application/octet-stream' }, 'input.invalid'],
    [{ file: b64(Buffer.from('not an image at all')) }, 'input.invalid'], [{ noteId: 'n1' }, 'input.invalid'], [{ file: b64(Buffer.concat([PNG, Buffer.alloc(4 * 1024 * 1024)])) }, 'input.tooLarge']]) assert.equal(await code(RP(ctx, d)), c, JSON.stringify(d).slice(0, 50));
  assert.equal(st.files.size, 0); await RP(ctx); assert.equal(await code(RP(ctx, { file: b64(Buffer.concat([PNG, Buffer.alloc(5)])) })), 'input.invalid', 'never replaced');
  assert.equal(await code(RP(mkS({ bundles: { b: YEAR, d: YEAR, h: 0 } }).ctx)), 'entitlement.required', 'Home bundle'); const off = mkS(); off.ctx.flags = async () => ({ adapters: {} }); assert.equal(await code(RP(off.ctx)), 'storage.off');
});
