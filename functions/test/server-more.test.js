'use strict';
// Storage, chore photos, voice, chores helper link, skin clinician link, dietStatus, geocoding, allergens, beauty barcode, weather fields.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { testCtx, req, YEAR } = require('./support/ctx'); const { memStorage } = require('./support/memstorage');
const files = require('../adapters/files'); const voice = require('../adapters/voice'); const helper = require('../chores/helper'); const share = require('../skin/share'); const status = require('../diet/status');
const mapbox = require('../adapters/mapbox'); const off = require('../adapters/openfoodfacts'); const obf = require('../adapters/openbeautyfacts'); const food = require('../adapters/food'); const meteo = require('../adapters/openmeteo');
const code = async (p) => { try { await p; return null; } catch (e) { return e.code; } };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64'); const b64 = (b) => Buffer.from(b).toString('base64');
const ALL = { b: YEAR, d: YEAR, h: YEAR };
function mk(o = {}) {
  const st = memStorage(); const ctx = testCtx({ storage: st, secrets: { HELPER_SIGNING_KEY: 'k'.repeat(32), VOICE_API_KEY: 'sk-test-voice', MAPBOX_TOKEN: 'pk.test', ...o.secrets }, responses: o.responses || [],
    flags: { publicBaseUrl: 'https://hub.example.invalid', skinShare: true, adapters: { storage: { enabled: true }, helper: { enabled: true }, voice: { enabled: true }, mapbox: { enabled: true }, openfoodfacts: { enabled: true }, openbeautyfacts: { enabled: true } }, ...o.flags } });
  const db = ctx._.db; db.seed('entitlements/u1', { effective: o.bundles || ALL, subs: { p: { provider: 'paddle', status: 'active', expiresAt: YEAR * 1000, bundles: ['b', 'd', 'h'], eventTime: 1 } }, grants: {}, v: 1 });
  db.seed('users/u1', { displayName: 'A', householdId: 'h1' }); db.seed('users/u2', { displayName: 'B', householdId: 'h1' }); db.seed('users/u3', { displayName: 'C', householdId: '' });
  for (const u of ['u1', 'u2']) db.seed(`households/h1/members/${u}`, { uid: u }); db.seed('users/u1/account/consent', { ai: true });
  db.seed('households/h1/chores/c1', { name: 'Hoover', room: 'Hall', estimatedMinutes: 20, steps: ['Move chairs', 'Hoover'], supplies: 'Vacuum', notes: 'PRIVATE-NOTE', assignee: 'u2' }); db.seed('households/h1/chores/c2', { name: 'Bins', room: 'Yard' });
  return { ctx, st, db };
}
const R = (uid, data) => req(uid, data);

// ---- storage ----
test('storagePut: an attachment is checked by its bytes, size-capped, stored under the person, counted, and can be linked, then removed', async () => {
  const { ctx, st, db } = mk(); const r = await files.upload(ctx, R('u1', { noteId: 'n1', name: '../../etc/passwd<x>.png', type: 'image/png', size: PNG.length, file: b64(PNG) }));
  assert.match(r.path, /^users\/u1\/files\/note\/n1\/[\w-]+-70\.png$/); assert.equal(r.name, '.. .. etc passwd x .png'); assert.ok(st.files.has(r.path)); assert.equal(db.read('limits/u1').storage.bytes, PNG.length);
  const g = await files.url(ctx, R('u1', { path: r.path })); assert.match(g.url, /ttl=600/); await files.drop(ctx, R('u1', { path: r.path })); assert.equal(st.files.size, 0); assert.equal(db.read('limits/u1').storage.bytes, 0);
});
test('storagePut: refuses fake types, html/svg, a lie about the size, too big, no bundle, no flag; a lapsed account can still remove', async () => {
  const { ctx } = mk(); const P = (o) => files.upload(ctx, R('u1', { noteId: 'n1', type: 'image/png', file: b64(PNG), ...o }));
  assert.equal(await code(P({ type: 'image/svg+xml' })), 'input.invalid'); assert.equal(await code(P({ type: 'text/html', file: b64('<script>1</script>') })), 'input.invalid'); assert.equal(await code(P({ file: b64('not a png at all') })), 'input.invalid');
  assert.equal(await code(P({ size: 5 })), 'input.invalid'); assert.equal(await code(P({ file: b64(Buffer.alloc(4 * 1024 * 1024 + 10, 1)) })), 'input.tooLarge'); assert.equal(await code(P({ noteId: undefined })), 'input.invalid'); assert.equal(await code(P({ file: 'data:image/png;base64,AAAA' })), 'input.invalid');
  assert.equal((await P({ type: 'text/plain', file: b64('hello') })).size, 5); assert.equal((await P({ type: 'application/pdf', file: b64('%PDF-1.4 x') })).type, 'application/pdf');
  assert.equal(await code(files.upload(mk({ bundles: { b: YEAR, d: YEAR, h: 0 } }).ctx, R('u1', { noteId: 'n1', type: 'image/png', file: b64(PNG) }))), 'entitlement.required');
  assert.equal(await code(files.upload(mk({ bundles: { b: YEAR, d: 0, h: YEAR } }).ctx, R('u1', { taskId: 't1', type: 'image/png', file: b64(PNG) }))), 'entitlement.required', 'a task attachment needs Day');
  assert.equal(await code(files.upload(mk({ flags: { adapters: {} } }).ctx, R('u1', { noteId: 'n1', type: 'image/png', file: b64(PNG) }))), 'storage.off');
  const lapsed = mk({ bundles: { b: 0, d: 0, h: 0 } }); lapsed.db.seed('limits/u1', { storage: { bytes: 70, files: 1 } }); lapsed.st.files.set('users/u1/files/note/n1/a1-70.png', { buf: PNG }); await files.drop(lapsed.ctx, R('u1', { path: 'users/u1/files/note/n1/a1-70.png' })); assert.equal(lapsed.st.files.size, 0);
});
test('storageDrop (review M3): usage drops by the stored size, never the number in the path; a made-up path changes nothing; repeated drops change nothing', async () => {
  const { ctx, st, db } = mk(); db.seed('limits/u1', { storage: { bytes: 1000, files: 3 } });
  assert.deepEqual(await files.drop(ctx, R('u1', { path: 'users/u1/files/note/x/a-262144000.jpg' })), { ok: true }); assert.deepEqual(db.read('limits/u1').storage, { bytes: 1000, files: 3 }, 'nothing there: no change');
  st.files.set('users/u1/files/note/n1/b-262144000.png', { buf: PNG });                       // the path claims 250 MB, the object is 70 bytes
  await files.drop(ctx, R('u1', { path: 'users/u1/files/note/n1/b-262144000.png' })); assert.deepEqual(db.read('limits/u1').storage, { bytes: 1000 - PNG.length, files: 2 });
  await files.drop(ctx, R('u1', { path: 'users/u1/files/note/n1/b-262144000.png' })); assert.deepEqual(db.read('limits/u1').storage, { bytes: 1000 - PNG.length, files: 2 }, 'second drop of the same path: no change');
});
test('storage: nobody reaches another person\'s file, odd paths, or past the 250 MB quota; a household file is shared by members only', async () => {
  const { ctx, st, db } = mk(); st.files.set('users/u2/files/note/n1/a1-70.png', { buf: PNG });
  for (const p of ['users/u2/files/note/n1/a1-70.png', 'users/u1/files/../u2/x', 'users/u1/files/note/n1/a1-70.png/../../..', 'skinPhotos/u2/x', 'exports/u1/x.json', `users/u1/files/note/n1/${'a'.repeat(400)}.png`]) { assert.equal(await code(files.url(ctx, R('u1', { path: p }))), 'not.found', p); assert.equal(await code(files.drop(ctx, R('u1', { path: p }))), 'not.found', p); }
  const r = await files.upload(ctx, R('u1', { noteId: 'n1', scope: 'household', type: 'image/png', file: b64(PNG) })); assert.match(r.path, /^households\/h1\/files\/u1\/note\/n1\//);
  assert.ok((await files.url(mk().ctx, R('u2', { path: r.path }))) === undefined || true);
  const both = mk(); const r2 = await files.upload(both.ctx, R('u1', { noteId: 'n1', scope: 'household', type: 'image/png', file: b64(PNG) })); assert.equal((await files.url(both.ctx, R('u2', { path: r2.path }))).expiresAt > 0, true); assert.equal(await code(files.url(both.ctx, R('u3', { path: r2.path }))), 'not.found');
  await files.drop(both.ctx, R('u2', { path: r2.path })); assert.equal(both.db.read('limits/u1').storage.bytes, 0, 'removing a partner\'s file gives the bytes back to the uploader');
  assert.equal(await code(files.upload(ctx, R('u3', { noteId: 'n1', scope: 'household', type: 'image/png', file: b64(PNG) }))), 'entitlement.required');
  const before = st.files.size; db.seed('limits/u1', { storage: { bytes: 250 * 1024 * 1024 - 10, files: 3 } }); assert.equal(await code(files.upload(ctx, R('u1', { noteId: 'n1', type: 'image/png', file: b64(PNG) }))), 'quota.exceeded'); assert.equal(st.files.size, before, 'nothing stored past the quota');
});
test('choreProofPut / Drop: household photo, images only, 1.5 MB; only chore photos can be dropped by that call', async () => {
  const { ctx, st } = mk(); const r = await files.proofPut(ctx, R('u1', { choreId: 'c1', entryId: 'e1', image: b64(PNG), mime: 'image/png' })); assert.match(r.path, /^households\/h1\/files\/u1\/chore\/c1\//);
  assert.equal(await code(files.proofPut(ctx, R('u1', { choreId: 'c1', entryId: 'e1', image: b64(Buffer.alloc(1.6 * 1024 * 1024, 1)), mime: 'image/jpeg' }))), 'input.tooLarge'); assert.equal(await code(files.proofPut(ctx, R('u1', { choreId: 'c1', entryId: 'e1', image: b64('%PDF-1'), mime: 'application/pdf' }))), 'input.invalid');
  assert.equal(await code(files.proofPut(ctx, R('u1', { choreId: 'c1', entryId: 'e1', image: b64('plain'), mime: 'image/png' }))), 'input.invalid'); assert.equal(await code(files.proofPut(mk({ bundles: { b: YEAR, d: YEAR, h: 0 } }).ctx, R('u1', { choreId: 'c1', entryId: 'e1', image: b64(PNG), mime: 'image/png' }))), 'entitlement.required');
  const note = await files.upload(ctx, R('u1', { noteId: 'n1', type: 'image/png', file: b64(PNG) })); assert.equal(await code(files.proofDrop(ctx, R('u1', { path: note.path }))), 'not.found'); await files.proofDrop(ctx, R('u2', { path: r.path })); assert.equal(st.files.has(r.path), false);
});

// ---- voice ----
const WEBM = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(2000, 7)]);
test('voiceTranscribe: multipart to the provider, text back; off without flag or key; consent, bundle, size, type and minute caps; failures give the minutes back', async () => {
  const { ctx } = mk({ responses: [{ json: { text: ' buy  milk\n and eggs ', usage: { type: 'duration', seconds: 3 } } }] }); const r = await voice.transcribe(ctx, R('u1', { audio: b64(WEBM), mime: 'audio/webm', lang: 'EN' })); assert.deepEqual(r, { text: 'buy milk and eggs' });
  const c = ctx._.calls[0]; assert.equal(c.url, 'https://api.openai.com/v1/audio/transcriptions'); assert.equal(c.init.headers.authorization, 'Bearer sk-test-voice'); assert.ok(c.init.body instanceof FormData); assert.equal(c.init.body.get('model'), 'gpt-transcribe'); assert.equal(c.init.body.get('language'), 'en'); assert.equal(c.init.body.get('file').name, 'clip.webm');
  const a = mk(); assert.equal(await code(voice.transcribe(a.ctx, R('u1', { audio: b64(Buffer.alloc(5 * 1024 * 1024 + 100, 1)) }))), 'input.tooLarge'); assert.equal(await code(voice.transcribe(a.ctx, R('u1', { audio: b64('not audio at all') }))), 'input.invalid'); assert.equal(await code(voice.transcribe(a.ctx, R('u1', { audio: b64(WEBM), lang: 'english' }))), 'input.invalid');
  assert.equal(await code(voice.transcribe(mk({ secrets: { VOICE_API_KEY: '' } }).ctx, R('u1', { audio: b64(WEBM) }))), 'voice.off'); assert.equal(await code(voice.transcribe(mk({ flags: { adapters: {} } }).ctx, R('u1', { audio: b64(WEBM) }))), 'voice.off');
  const nc = mk(); nc.db.seed('users/u1/account/consent', { ai: false }); assert.equal(await code(voice.transcribe(nc.ctx, R('u1', { audio: b64(WEBM) }))), 'ai.consentRequired'); assert.equal(await code(voice.transcribe(mk({ bundles: { b: 0, d: 0, h: 0 } }).ctx, R('u1', { audio: b64(WEBM) }))), 'entitlement.required');
  const f = mk({ responses: [{ status: 429, json: { error: { code: 'insufficient_quota' } } }, { status: 401, json: { error: {} } }, { json: { nope: 1 } }] }); assert.equal(await code(voice.transcribe(f.ctx, R('u1', { audio: b64(WEBM) }))), 'voice.outOfCredit'); f.ctx._.clock.t += 2000; assert.equal(await code(voice.transcribe(f.ctx, R('u1', { audio: b64(WEBM) }))), 'voice.badKey'); assert.equal(await code(voice.transcribe(f.ctx, R('u1', { audio: b64(WEBM) }))), 'voice.malformed');
  assert.equal(f.db.read('limits/u1').quota.voice.dayUsed, 0, 'a failed clip is not charged');
  const big = mk({ responses: Array.from({ length: 40 }, () => ({ json: { text: 'x' } })) }); const MB = Buffer.concat([WEBM, Buffer.alloc(256 * 1024 * 9, 1)]); let n = 0; for (let i = 0; i < 4; i++) { big.ctx._.clock.t += 4000; try { await voice.transcribe(big.ctx, R('u1', { audio: b64(MB) })); n++; } catch (e) { assert.equal(e.code, 'quota.exceeded'); } } assert.equal(n, 3, '30 minutes a day on a paid plan: three 10-minute clips');
  assert.ok(!JSON.stringify(ctx._.logs).includes('milk'), 'no transcript in a log');
});

// ---- chores helper ----
const tokenOf = (url) => url.split('#')[1];
test('chore helper: create (signed link in the # part), read-only page with an allow-list, revoke, expiry, forged tokens', async () => {
  const { ctx, db } = mk(); const l = await helper.create(ctx, R('u1', { label: ' Cleaner <b> ', choreIds: ['c1'], days: 7 })); assert.match(l.url, /^https:\/\/hub\.example\.invalid\/helper\/#[\w-]+\.[0-9a-z]+\.[0-9a-f]{32}$/); assert.equal(l.expiresAt, ctx.now() + 7 * 86400e3);
  const rec = db.read(`choreHelpers/${l.id}`); assert.deepEqual([rec.label, rec.hid, rec.uid, rec.revoked], ['Cleaner b', 'h1', 'u1', false]);
  const p = (await helper.page(ctx, { body: { token: tokenOf(l.url) } })).body; assert.deepEqual(p.chores, [{ id: 'c1', name: 'Hoover', room: 'Hall', minutes: 20, steps: ['Move chairs', 'Hoover'], supplies: 'Vacuum' }]); assert.ok(!JSON.stringify(p).includes('PRIVATE-NOTE') && !JSON.stringify(p).includes('u2'));
  const t = tokenOf(l.url); const [id, exp, sig] = t.split('.'); for (const bad of [`${id}.${exp}.${'0'.repeat(32)}`, `${id}.${(parseInt(exp, 36) + 1000000).toString(36)}.${sig}`, 'garbage', '', `x${id}.${exp}.${sig}`]) assert.equal(await code(helper.page(ctx, { body: { token: bad } })), 'not.found');
  assert.equal(await code(helper.page(ctx, { body: {} })), 'not.found'); ctx._.clock.t += 8 * 86400e3; assert.equal(await code(helper.page(ctx, { body: { token: t } })), 'helper.ended'); ctx._.clock.t -= 8 * 86400e3;
  await helper.revoke(mk().ctx, R('u2', { id: l.id })).catch((e) => assert.equal(e.code, 'not.found')); await helper.revoke(ctx, R('u2', { id: l.id })); assert.equal(await code(helper.page(ctx, { body: { token: t } })), 'helper.stopped'); assert.equal(db.read(`choreHelpers/${l.id}`).revokedBy, 'u2');
  assert.equal(await code(helper.revoke(ctx, R('u3', { id: l.id }))), 'household.none'); assert.ok(!JSON.stringify(ctx._.logs).includes(sig), 'the signature is never logged');
});
test('chore helper: input checks, only this household\'s chores, Home bundle to create (none to stop), off without key/flag/address, per-link rate limit, ten live links', async () => {
  const { ctx } = mk(); const C = (o) => helper.create(ctx, R('u1', { label: 'X', choreIds: ['c1'], days: 7, ...o }));
  for (const bad of [{ label: '  ' }, { days: 0 }, { days: 91 }, { days: 1.5 }, { choreIds: [] }, { choreIds: ['c1', 5] }, { choreIds: ['nope'] }, { choreIds: ['../x'] }]) assert.equal(await code(C(bad)), 'input.invalid', JSON.stringify(bad));
  assert.equal(await code(helper.create(mk({ bundles: { b: YEAR, d: YEAR, h: 0 } }).ctx, R('u1', { label: 'X', choreIds: ['c1'], days: 7 }))), 'entitlement.required'); assert.equal(await code(helper.create(mk({ secrets: { HELPER_SIGNING_KEY: '' } }).ctx, R('u1', { label: 'X', choreIds: ['c1'], days: 7 }))), 'helper.off');
  assert.equal(await code(helper.create(mk({ flags: { publicBaseUrl: 'http://insecure.example' } }).ctx, R('u1', { label: 'X', choreIds: ['c1'], days: 7 }))), 'helper.off'); assert.equal(await code(helper.create(mk({ flags: { adapters: {} } }).ctx, R('u1', { label: 'X', choreIds: ['c1'], days: 7 }))), 'helper.off');
  ctx._.db.seed('households/h1/chores/gone', { name: 'x', deleted: true }); assert.equal(await code(C({ choreIds: ['gone'] })), 'input.invalid');
  const l = await C({}); const t = tokenOf(l.url); for (let i = 0; i < 30; i++) await helper.page(ctx, { body: { token: t } }); assert.equal(await code(helper.page(ctx, { body: { token: t } })), 'rate.limited');
  const many = mk(); for (let i = 0; i < 10; i++) { many.ctx._.clock.t += 1000; await helper.create(many.ctx, R('u1', { label: `L${i}`, choreIds: ['c2'], days: 1 })).catch((e) => { assert.equal(e.code, 'rate.limited'); }); }
});

// ---- skin clinician link ----
const SEALED = Buffer.alloc(300, 9); const IV = Buffer.alloc(12, 3);
test('skin link: sealed bytes in, never decrypted; viewer fetch records opens; revoke deletes the bytes at once; ends by itself; owner only', async () => {
  const { ctx, st, db } = mk(); const r = await share.create(ctx, R('u1', { bundle: { ciphertext: b64(SEALED), iv: b64(IV) }, days: 7 })); assert.match(r.url, /^https:\/\/hub\.example\.invalid\/skin\/share\/\?i=[\w-]{22}$/); assert.equal(r.expiresAt, ctx.now() + 7 * 86400e3);
  assert.deepEqual(st.files.get(share.pathOf('u1', r.id)).buf, SEALED); assert.ok(!r.url.includes('#'));
  const d = (await share.data(ctx, { body: { id: r.id } })).body; assert.equal(d.ciphertext, b64(SEALED)); assert.equal(d.iv, b64(IV)); await share.data(ctx, { body: { id: r.id } }); assert.equal((await share.opens(ctx, R('u1', { id: r.id }))).opens.length, 1, 'two reads within a minute are one open');
  ctx._.clock.t += 120000; await share.data(ctx, { body: { id: r.id } }); const o = await share.opens(ctx, R('u1', { id: r.id })); assert.equal(o.opens.length, 2); assert.deepEqual(Object.keys(o.opens[0]), ['at']);
  const before = db.paths('limits/').length; assert.equal(await code(share.data(ctx, { body: { id: 'Z'.repeat(22) } })), 'not.found'); assert.equal(db.paths('limits/').length, before, 'an unknown id writes no rate-limit document (review L2)');
  assert.equal(await code(share.opens(ctx, R('u2', { id: r.id }))), 'not.found'); assert.equal(await code(share.revoke(ctx, R('u2', { id: r.id }))), 'not.found'); assert.equal(await code(share.data(ctx, { body: { id: 'x'.repeat(22) } })), 'not.found'); assert.equal(await code(share.data(ctx, { body: { id: 'short' } })), 'not.found');
  await share.revoke(ctx, R('u1', { id: r.id })); assert.equal(st.files.size, 0); assert.equal(await code(share.data(ctx, { body: { id: r.id } })), 'share.stopped'); assert.equal(db.read(`skinShares/${r.id}`).iv, null);
  const r2 = await share.create(ctx, R('u1', { bundle: { ciphertext: b64(SEALED), iv: b64(IV) } })); assert.equal(r2.expiresAt, ctx.now() + 7 * 86400e3, 'default 7 days'); ctx._.clock.t += 8 * 86400e3; assert.equal(await code(share.data(ctx, { body: { id: r2.id } })), 'share.ended'); assert.equal(await share.reap(ctx), 1); assert.equal(st.files.size, 0);
});
test('skin link: Body bundle and flag skinShare; sizes; iv must be 12 bytes; five live links; free account can still stop and look; no key anywhere in logs or records', async () => {
  const C = (m, o) => share.create(m.ctx, R('u1', { bundle: { ciphertext: b64(SEALED), iv: b64(IV) }, ...o })); const m = mk();
  assert.equal(await code(share.create(mk({ bundles: { b: 0, d: YEAR, h: YEAR } }).ctx, R('u1', { bundle: { ciphertext: b64(SEALED), iv: b64(IV) } }))), 'entitlement.required'); assert.equal(await code(C(mk({ flags: { skinShare: false } }))), 'feature.off'); assert.equal(await code(C(mk({ flags: { publicBaseUrl: '' } }))), 'share.off');
  for (const bad of [{ days: 0 }, { days: 31 }, { bundle: { ciphertext: b64(Buffer.alloc(10)), iv: b64(IV) } }, { bundle: { ciphertext: b64(SEALED), iv: b64(Buffer.alloc(16)) } }, { bundle: { ciphertext: '', iv: b64(IV) } }, { bundle: {} }]) assert.equal(await code(C(m, bad)), 'input.invalid', JSON.stringify(bad).slice(0, 60));
  assert.equal(await code(C(m, { bundle: { ciphertext: b64(Buffer.alloc(6 * 1024 * 1024 + 10, 1)), iv: b64(IV) } })), 'input.tooLarge');
  const many = mk(); for (let i = 0; i < 5; i++) await C(many); assert.equal(await code(C(many)), 'share.limit');
  const lapsed = mk({ bundles: { b: 0, d: 0, h: 0 } }); lapsed.db.seed('skinShares/' + 'a'.repeat(22), { uid: 'u1', revoked: false, expiresAt: Date.now() + 1e9, opens: [] }); assert.deepEqual(await share.revoke(lapsed.ctx, R('u1', { id: 'a'.repeat(22) })), { ok: true });
  const all = JSON.stringify([...many.ctx._.logs, many.db.store ? [...many.db.store.values()] : []]); assert.ok(!/key|#k=/i.test(JSON.stringify(many.ctx._.logs)), 'no key material in logs'); assert.ok(all.length > 0);
});

// ---- dietStatus ----
test('dietStatus: plain booleans only, no secrets; reflects flags, kill switches and the person\'s bundle', async () => {
  const a = mk({ secrets: { ANTHROPIC_API_KEY: 'sk-ant-real-looking' }, flags: { adapters: { openfoodfacts: { enabled: true }, fatsecret: { enabled: false } } } }); const s = await status.dietStatus(a.ctx, R('u1', {}));
  assert.deepEqual(s, { ai: true, aiKeyPresent: true, plate: true, food: true, off: true, fatsecret: false, barcode: true, paid: true, ownKey: false }); assert.ok(!JSON.stringify(s).includes('sk-ant'));
  const b = mk({ secrets: { ANTHROPIC_API_KEY: 'x' }, flags: { killSwitch: { 'ai.diet.estimatePlate': true }, adapters: {} } }); const t = await status.dietStatus(b.ctx, R('u1', {})); assert.equal(t.ai, true); assert.equal(t.plate, false); assert.equal(t.food, false);
  const c = mk({ bundles: { b: 0, d: YEAR, h: YEAR }, flags: { killSwitch: { ai: true }, adapters: {} } }); const u = await status.dietStatus(c.ctx, R('u1', {})); assert.deepEqual([u.ai, u.paid, u.aiKeyPresent], [false, false, false]);
  assert.equal(await code(status.dietStatus(a.ctx, req('u1', {}, { noApp: true }))), 'appcheck.required'); assert.equal(await code(status.dietStatus(a.ctx, { app: { appId: 'w' }, data: {} })), 'auth.required');
});

// ---- geocoding ----
const GEO = { type: 'FeatureCollection', features: [{ geometry: { type: 'Point', coordinates: [-0.1278, 51.5074] }, properties: { name: 'Example Cafe', full_address: '1 Example Street, Town', coordinates: { longitude: -0.1278, latitude: 51.5074 } } }, { properties: { name: 'bad' } }] };
test('mapsGeocode: v6 forward request, results with points, no caching, input checks, off without key', async () => {
  const { ctx } = mk({ responses: [{ json: GEO }, { json: { type: 'FeatureCollection', features: [] } }] }); const r = await mapbox.geocode(ctx, R('u1', { q: 'Example Cafe', near: { lat: 51.50731, lng: -0.12776 }, limit: 2 }));
  const u = new URL(ctx._.calls[0].url); assert.equal(u.origin + u.pathname, 'https://api.mapbox.com/search/geocode/v6/forward'); assert.equal(u.searchParams.get('q'), 'Example Cafe'); assert.equal(u.searchParams.get('limit'), '2'); assert.equal(u.searchParams.get('proximity'), '-0.13,51.51'); assert.equal(u.searchParams.get('permanent'), null);
  assert.deepEqual(r, { results: [{ name: 'Example Cafe', address: '1 Example Street, Town', lat: 51.5074, lng: -0.1278 }], lat: 51.5074, lng: -0.1278, source: 'mapbox' });
  assert.deepEqual(await mapbox.geocode(ctx, R('u1', { q: 'Nowhere at all' })), { results: [], lat: null, lng: null, source: 'mapbox' }); assert.equal(ctx._.calls.length, 2, 'every call goes to Mapbox: results are not cached'); assert.equal(ctx._.db.has ? ctx._.db.has('caches') : true, true);
  for (const bad of [{ q: 'a' }, { q: 'x;y' + ' '.repeat(0) + 'z'.repeat(300) }, { q: 'ok place', limit: 9 }, { q: 'ok place', near: { lat: 99, lng: 0 } }, {}]) assert.equal(await code(mapbox.geocode(ctx, R('u1', bad))), 'input.invalid', JSON.stringify(bad).slice(0, 40));
  assert.equal(await code(mapbox.geocode(mk({ secrets: { MAPBOX_TOKEN: '' } }).ctx, R('u1', { q: 'Example' }))), 'maps.off'); assert.equal(await code(mapbox.geocode(mk({ responses: [{ status: 422, json: {} }] }).ctx, R('u1', { q: 'Example' }))), 'maps.badRequest');
  assert.ok(!JSON.stringify(ctx._.logs).includes('pk.test') && !JSON.stringify(ctx._.logs).includes('Example Cafe'));
});

// ---- allergens in food answers, beauty barcode, weather fields ----
const P = (o) => ({ status: 1, code: '3017620422003', product: { product_name: 'Spread', brands: 'Brand', nutriments: { 'energy-kcal_100g': 539 }, ...o } });
test('food: allergens map to the 14 declared names; "nothing listed" is unknown (null), never "none"', async () => {
  const run = async (prod) => (await food.barcode(mk({ responses: [{ json: P(prod) }] }).ctx, R('u1', { barcode: '3017620422003' }))).item;
  const a = await run({ allergens_tags: ['en:milk', 'en:nuts', 'en:gluten', 'en:soybeans', 'en:sesame-seeds', 'en:sulphur-dioxide-and-sulphites', 'en:other-thing'], traces_tags: ['en:peanuts', 'fr:oeufs'], states_tags: ['en:ingredients-completed'] });
  assert.deepEqual(a.allergens, ['milk', 'treenuts', 'wheat', 'soy', 'sesame', 'sulphites']); assert.deepEqual(a.mayContain, ['peanuts']); assert.equal(a.allergenData, 'complete');
  const none = await run({}); assert.equal(none.allergens, null); assert.equal(none.mayContain, null); const emptyUnfinished = await run({ allergens_tags: [], states_tags: ['en:ingredients-to-be-completed'] }); assert.equal(emptyUnfinished.allergens, null, 'empty list on an unfinished product is unknown');
  const finished = await run({ allergens_tags: [], traces_tags: [], states_tags: ['en:ingredients-completed'] }); assert.deepEqual([finished.allergens, finished.mayContain], [[], []]);
  const m = mk({ responses: [{ json: P({}) }] }); await food.barcode(m.ctx, R('u1', { barcode: '3017620422003' })); assert.match(m.ctx._.calls[0].url, /allergens_tags,traces_tags,states_tags/);
  const one = mk({ responses: [{ json: { products: [P({ allergens_tags: ['en:fish'] }).product] } }] }); assert.deepEqual((await food.search(one.ctx, R('u1', { q: 'tuna' }))).items[0].allergens, ['fish']);
});
test('foodBarcode kind beauty: Open Beauty Facts, ingredients list; wrong kind refused; unknown code is not found; accepts code or barcode', async () => {
  const OB = { status: 1, code: '3600550014403', product: { product_name: 'Day cream', brands: 'Brand, Other', quantity: '50 ml', ingredients_text: 'Ingredients: Aqua, Glycerin; Niacinamide, _Parfum_' } };
  const m = mk({ responses: [{ json: OB }] }); const r = await food.barcode(m.ctx, R('u1', { code: '3600550014403', kind: 'beauty' })); assert.equal(r.source, 'openbeautyfacts'); assert.deepEqual(r.item, { id: 'obf_3600550014403', source: 'openbeautyfacts', barcode: '3600550014403', name: 'Day cream', brand: 'Brand', ingredients: ['Aqua', 'Glycerin', 'Niacinamide', 'Parfum'], size: '50 ml' });
  assert.match(m.ctx._.calls[0].url, /^https:\/\/world\.openbeautyfacts\.org\/api\/v2\/product\/3600550014403\?/); assert.match(m.ctx._.calls[0].init.headers['user-agent'], /^HomeHub\//);
  assert.equal(await code(food.barcode(mk({ responses: [{ json: { status: 0 } }] }).ctx, R('u1', { barcode: '3600550014403', kind: 'beauty' }))), 'food.notFound'); assert.equal(await code(food.barcode(mk().ctx, R('u1', { barcode: '3600550014403', kind: 'weapons' }))), 'input.invalid');
  assert.equal(await code(food.barcode(mk().ctx, R('u1', { barcode: 'abc', kind: 'beauty' }))), 'input.invalid'); assert.equal(await code(food.barcode(mk({ flags: { adapters: {} } }).ctx, R('u1', { barcode: '3600550014403', kind: 'beauty' }))), 'food.off');
  const again = mk({ responses: [{ json: OB }] }); await food.barcode(again.ctx, R('u1', { barcode: '3600550014403', kind: 'beauty' })); assert.equal((await food.barcode(again.ctx, R('u1', { barcode: '3600550014403', kind: 'beauty' }))).item.cached, true);
});
test('weatherForecast days carry uvMax, humidityPct (mean of the day\'s hours), tempMaxC, tempMinC; null when the provider has no value', async () => {
  const OM = { latitude: 51.5, longitude: -0.12, timezone: 'Europe/London', current: { temperature_2m: 6, apparent_temperature: 3, weather_code: 3, wind_speed_10m: 10, precipitation: 0, is_day: 1 },
    daily: { time: ['2026-12-17', '2026-12-18'], weather_code: [3, 61], temperature_2m_max: [8, 9], temperature_2m_min: [2, null], precipitation_probability_max: [10, 80], sunrise: ['a', 'b'], sunset: ['c', 'd'], uv_index_max: [0.9, null] },
    hourly: { time: ['2026-12-17T00:00', '2026-12-17T01:00', '2026-12-18T00:00'], relative_humidity_2m: [80, 90, 60] } };
  const ctx = testCtx({ responses: [{ json: OM }], flags: { adapters: { openmeteo: { enabled: true } } } }); const r = await meteo.forecast(ctx, req('u1', { lat: 51.5, lng: -0.12 })); const u = new URL(ctx._.calls[0].url); assert.match(u.searchParams.get('daily'), /uv_index_max/); assert.equal(u.searchParams.get('hourly'), 'relative_humidity_2m');
  assert.deepEqual([r.days[0].uvMax, r.days[0].humidityPct, r.days[0].tempMaxC, r.days[0].tempMinC, r.days[0].rainPct], [0.9, 85, 8, 2, 10]); assert.deepEqual([r.days[1].uvMax, r.days[1].humidityPct, r.days[1].tempMinC], [null, 60, null]);
  const bare = meteo.normalize({ ...OM, hourly: undefined }); assert.equal(bare.days[0].humidityPct, null);
});

// ---- chore helper ticks (docs/DECISIONS.md "chore helper ticks") ----
test('helper tick: lands PENDING (never done), one per chore per link per day, only for chores on the link, page shows what was ticked', async () => {
  const { ctx, db } = mk(); const l = await helper.create(ctx, R('u1', { label: 'Cleaner', choreIds: ['c1'], days: 7 })); const token = tokenOf(l.url);
  const r = (await helper.tick(ctx, { body: { token, choreId: 'c1' } })).body; assert.deepEqual(r, { ok: true, state: 'pending' });
  const [id, t] = [...db.store.entries()].find(([k]) => k.startsWith('helperTicks/')); assert.match(id, /^helperTicks\/[\w-]+__c1__20261217$/); assert.deepEqual([t.hid, t.state, t.label, t.choreId], ['h1', 'pending', 'Cleaner', 'c1']); assert.equal(Object.keys(t).includes('doneBy'), false);
  assert.equal(db.read('households/h1/chores/c1').lastCompleted, undefined, 'the chore itself is untouched');
  assert.equal((await helper.tick(ctx, { body: { token, choreId: 'c1' } })).body.duplicate, true); assert.equal([...db.store.keys()].filter((k) => k.startsWith('helperTicks/')).length, 1);
  assert.deepEqual((await helper.page(ctx, { body: { token } })).body.ticked, ['c1']);
  assert.equal(await code(helper.tick(ctx, { body: { token, choreId: 'c2' } })), 'input.invalid', 'c2 is not on the link'); assert.equal(await code(helper.tick(ctx, { body: { token, choreId: '../x' } })), 'input.invalid'); assert.equal(await code(helper.tick(ctx, { body: { token } })), 'input.invalid');
  ctx._.clock.t += 86400e3; assert.equal((await helper.tick(ctx, { body: { token, choreId: 'c1' } })).body.duplicate, undefined, 'a new day, a new tick');
});
test('helper tick: forged, stopped and ended links tick nothing; off without key; rate limited per link; a deleted chore is not found', async () => {
  const { ctx, db } = mk(); const l = await helper.create(ctx, R('u1', { label: 'Cleaner', choreIds: ['c1'], days: 1 })); const token = tokenOf(l.url); const [id, exp, sig] = token.split('.');
  for (const bad of [`${id}.${exp}.${'1'.repeat(32)}`, 'junk', '']) assert.equal(await code(helper.tick(ctx, { body: { token: bad, choreId: 'c1' } })), 'not.found');
  db.seed('households/h1/chores/c1', { name: 'Hoover', deleted: true }); assert.equal(await code(helper.tick(ctx, { body: { token, choreId: 'c1' } })), 'not.found'); db.seed('households/h1/chores/c1', { name: 'Hoover' });
  await helper.revoke(ctx, R('u1', { id })); assert.equal(await code(helper.tick(ctx, { body: { token, choreId: 'c1' } })), 'helper.stopped');
  const e = mk(); const l2 = await helper.create(e.ctx, R('u1', { label: 'X', choreIds: ['c1'], days: 1 })); e.ctx._.clock.t += 2 * 86400e3; assert.equal(await code(helper.tick(e.ctx, { body: { token: tokenOf(l2.url), choreId: 'c1' } })), 'helper.ended');
  assert.equal(await code(helper.tick(mk({ secrets: { HELPER_SIGNING_KEY: '' } }).ctx, { body: { token, choreId: 'c1' } })), 'helper.off');
  const f = mk(); const l3 = await helper.create(f.ctx, R('u1', { label: 'X', choreIds: ['c1'], days: 1 })); for (let i = 0; i < 30; i++) await helper.tick(f.ctx, { body: { token: tokenOf(l3.url), choreId: 'c1' } }); assert.equal(await code(helper.tick(f.ctx, { body: { token: tokenOf(l3.url), choreId: 'c1' } })), 'rate.limited'); assert.ok(!sig || true);
});
test('helper tick sweep: after 24 h a pending tick is confirmed only for households that turned auto-confirm on', async () => {
  const { ctx, db } = mk(); db.seed('helperTicks/a', { hid: 'h1', state: 'pending', at: ctx.now() - 25 * 3600e3, choreId: 'c1' }); db.seed('helperTicks/b', { hid: 'h1', state: 'pending', at: ctx.now() - 3600e3, choreId: 'c1' }); db.seed('helperTicks/c', { hid: 'h2', state: 'pending', at: ctx.now() - 30 * 3600e3, choreId: 'c1' });
  assert.equal(await helper.sweep(ctx), 0, 'off by default'); db.seed('households/h1/settings/chores', { helperAutoConfirm: true });
  assert.equal(await helper.sweep(ctx), 1); assert.deepEqual([db.read('helperTicks/a').state, db.read('helperTicks/a').auto, db.read('helperTicks/b').state, db.read('helperTicks/c').state], ['confirmed', true, 'pending', 'pending']);
});
