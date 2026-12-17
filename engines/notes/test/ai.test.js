import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAi } from '../ai.js';
import { createStorageClient, createCircleClient, createVoiceClient, codeOf, ask } from '../adapters.js';
import { splitSpoken, parseCommand, suggestItems, fromShare, dumpToItems, bestList } from '../capture.js';

const online = () => true, img = { mediaType: 'image/jpeg', data: 'AAAA' }, opts = { online, timeoutMs: 200, retries: 1 };
const door = (fn) => { const log = []; return { log, call: async (name, p) => { log.push([name, p]); return fn(name, p); } }; };
test('photo of a list: a proposal with every line ticked to keep; weird answers are cleaned; the call carries only the image', async () => {
  const d = door(() => ({ source: 'ai', result: { kind: 'list', title: ' Fridge  list ', items: [{ t: 'milk' }, { t: '' }, 'eggs', { t: 'x'.repeat(900) }, { t: 'sub', parent: 0 }], text: '', confidence: 7 } }));
  const ai = createAi({ call: d.call, resize: async () => img, opts }), p = await ai.readImage({ name: 'f.jpg' }); assert.equal(p.ok, true); assert.equal(p.title, 'Fridge list'); assert.deepEqual(p.items.map((x) => (x.t.length > 20 ? x.t.length : x.t)), ['milk', 'eggs', 400, 'sub']); assert.ok(p.items.every((x) => x.keep)); assert.equal(p.confidence, 1);
  assert.deepEqual(Object.keys(d.log[0][1]).sort(), ['input', 'requestId', 'task']); assert.deepEqual(Object.keys(d.log[0][1].input).sort(), ['hint', 'image']);
});
test('every error has a plain message and a fallback: off, offline, capped, bad key, out of credit, too big, bad answer, timeout', async () => {
  const mk = (e, o = {}) => createAi({ call: async () => { throw e; }, resize: async () => img, opts: { ...opts, ...o } });
  assert.equal((await createAi({ call: async () => ({}), enabled: () => false, resize: async () => img }).readImage({})).code, 'off');
  assert.equal((await mk({ message: 'ai.capped' }).readImage({})).code, 'ai-cap'); assert.equal((await mk({ details: { code: 'ai.keyInvalid' } }).readImage({})).code, 'key-invalid'); assert.equal((await mk({ message: 'ai.outOfCredit' }).readImage({})).code, 'out-of-credit');
  assert.equal((await mk({ message: 'entitlement.required' }).readImage({})).code, 'not-paid'); assert.equal((await mk({ message: 'feature.off' }).readImage({})).code, 'no-key'); assert.equal((await createAi({ call: async () => ({}), resize: async () => img, opts: { online: () => false } }).readImage({})).code, 'offline');
  const slow = createAi({ call: () => new Promise(() => {}), resize: async () => img, opts: { ...opts, timeoutMs: 20, retries: 0 } }); assert.equal((await slow.readImage({})).code, 'timeout');
  assert.equal((await createAi({ call: async () => ({ source: 'ai', result: { items: [] } }), resize: async () => img, opts }).readImage({})).code, 'bad-response'); assert.equal((await createAi({ call: async () => ({}), resize: async () => ({ mediaType: 'image/jpeg', data: 'A'.repeat(2300000) }), opts }).readImage({})).code, 'too-big');
  for (const x of [await mk({ message: 'ai.capped' }).readImage({}), await createAi({ call: async () => ({}), enabled: () => false, resize: async () => img }).readImage({})]) { assert.ok(x.message.length > 10); assert.ok(x.fallback); }
});
test('a locked note is never sent: every AI call refuses it before any request', async () => {
  const d = door(() => ({})), ai = createAi({ call: d.call, resize: async () => img, opts }), rec = { locked: true };
  for (const r of [await ai.structure('secret text', rec), await ai.summarise('secret text', rec), await ai.sections(['a'], ['Produce'], rec), await ai.readImage({}, { rec })]) assert.equal(r.code, 'locked'); assert.equal(d.log.length, 0);
});
test('rules answer (the server could not use the model): the on-device version is used and says so', async () => {
  const ai = createAi({ call: async () => ({ source: 'rules', result: null, reason: 'ai.unavailable' }), opts });
  const s = await ai.structure('milk\neggs'); assert.equal(s.local, true); assert.deepEqual(s.items.map((x) => x.t), ['milk', 'eggs']); assert.deepEqual((await ai.sections(['milk', 'apple'], ['Produce', 'Dairy'])).assign, [{ t: 'milk', section: 'Dairy' }, { t: 'apple', section: 'Produce' }]);
  assert.deepEqual((await createAi({ call: async () => ({}), enabled: () => false }).splitItems('add milk and eggs')).items, ['Add milk', 'Eggs']);
});
test('sections from the AI are limited to the list sections; others become Other', async () => {
  const ai = createAi({ call: async () => ({ source: 'ai', result: { assign: [{ t: 'zaatar', section: 'Pantry' }, { t: 'x', section: 'Made up aisle' }] } }), opts }); assert.deepEqual((await ai.sections(['zaatar', 'x'], ['Pantry'])).assign, [{ t: 'zaatar', section: 'Pantry' }, { t: 'x', section: 'Other' }]);
});
test('attachments: size cap, off until the key exists, plain answers', async () => {
  const st = createStorageClient({ call: async () => ({ path: 'p/1' }), opts }); assert.equal((await st.upload({ noteId: 'n', name: 'a.jpg', type: 'image/jpeg', size: 11 * 1024 * 1024 })).code, 'too-big'); assert.deepEqual(await st.upload({ noteId: 'n', name: 'a.jpg', type: 'image/jpeg', size: 100 }), { ok: true, path: 'p/1' });
  assert.equal((await createStorageClient({ call: async () => ({}), enabled: () => false }).upload({ size: 5 })).code, 'off'); assert.equal((await createStorageClient({ call: async () => ({}), opts }).upload({ size: 5 })).code, 'bad-response');
});
test('circles use the documented callables and refuse a bad role or an empty reason', async () => {
  const d = door((n) => ({ cid: 'c1', code: 'ABCDE12345' })), c = createCircleClient({ call: d.call, opts }); assert.equal((await c.create({ name: ' Flat ' })).cid, 'c1'); await c.invite({ cid: 'c1', role: 'viewer' }); assert.equal((await c.invite({ cid: 'c1', role: 'coach' })).code, 'invalid'); await c.accept({ code: 'ABCDE12345' });
  assert.deepEqual(d.log.map((x) => x[0]), ['createCircle', 'createCircleInvite', 'acceptCircleInvite']); assert.equal(d.log[0][1].app, 'notes'); assert.equal((await c.report({ targetId: 'x', reason: '' })).code, 'invalid');
});
test('voice: the phone first; the server only when the phone fails; clear messages', async () => {
  assert.equal((await createVoiceClient({ device: async () => ' add milk ' }).listen()).via, 'device'); assert.equal((await createVoiceClient({ device: async () => { throw new Error('not-allowed'); } }).listen()).code, 'permission');
  assert.equal((await createVoiceClient({ call: async () => ({ text: 'eggs' }), device: async () => { throw new Error('x'); }, opts }).listen({ audio: { size: 5 } })).via, 'server'); assert.equal((await createVoiceClient({ call: async () => ({}), enabled: () => false }).listen({ audio: { size: 5 } })).code, 'off');
});
test('spoken lists: commas, "and", filler words, pairs kept together; commands find the list by name', () => {
  assert.deepEqual(splitSpoken('milk, eggs and rice'), ['Milk', 'Eggs', 'Rice']); assert.deepEqual(splitSpoken('some salt and pepper, the bread & butter plus tea'), ['Salt and pepper', 'Bread', 'Butter', 'Tea']); assert.deepEqual(splitSpoken('salt and pepper'), ['Salt and pepper']);
  const heads = [{ id: 'a', type: 'list', title: 'Shopping' }, { id: 'b', type: 'list', title: 'Packing' }, { id: 'c', type: 'note', title: 'Ideas' }, { id: 'd', type: 'list', title: 'Weekend', shopping: true }];
  const c = parseCommand('add milk, eggs and rice to the shopping list', heads); assert.deepEqual([c.action, c.items, c.list], ['add', ['Milk', 'Eggs', 'Rice'], 'a']); assert.equal(parseCommand('put charger on my packing list', heads).list, 'b'); assert.equal(parseCommand('add flowers to the party list', heads).create, true);
  assert.deepEqual(parseCommand('new note: wifi password', heads), { action: 'new', kind: 'note', title: 'wifi password' }); assert.equal(parseCommand('hello there', heads), null); assert.equal(bestList('groceries', heads).id, 'd'); assert.deepEqual(parseCommand('add bananas', heads).items, ['Bananas']);
  assert.deepEqual(dumpToItems('- a\n- b\n  c'), ['a', 'b', 'c']); assert.equal(fromShare({ title: 'Wifi', text: 'pass 123' }).kind, 'note');
});
test('type-ahead from your own history: prefix first, often and recent first, no repeat of what is on the list', () => {
  const past = [{ t: 'Milk', at: 5 }, { t: 'milk', at: 9 }, { t: 'Millet', at: 1 }, { t: 'Oat milk', at: 3 }, { t: 'Eggs', at: 2 }]; assert.deepEqual(suggestItems('mil', past), ['Milk', 'Millet', 'Oat milk']); assert.deepEqual(suggestItems('mil', past, { exclude: ['milk'] }), ['Millet', 'Oat milk']); assert.deepEqual(suggestItems('', past), []);
});
test('codeOf: server codes become ours', () => { for (const [c, w] of [['auth.required', 'unauthenticated'], ['ai.capped', 'ai-cap'], ['rate.limited', 'rate-limit'], ['input.invalid', 'invalid'], ['server.error', 'upstream'], ['blocked', 'blocked'], ['xyz', 'unknown']]) assert.equal(codeOf({ message: c }), w); });
