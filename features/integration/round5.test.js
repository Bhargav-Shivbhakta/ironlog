// Integration round 5: Grocery/To-Do/Chores/Notes wiring through the door, peek privacy, the one uid, the one AI setting, the photo store, Pledge to a supporter.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeHousehold } from './harness.js';
import { PEEKS, APP_OF, createLazyRegistry } from './lazy.js';
import { LOADERS } from './loaders.js';
import { MAP, MISSING, serverCall } from './server.js';
import { createStoragePort, createAiPort } from './ports.js';
import { clearPeeks } from '../../core/kv/snapshot.js';

const root = new URL('../../', import.meta.url);
const src = (f) => fs.readFileSync(new URL(f, root), 'utf8');
const T = '2026-12-17';

test('Grocery: Cook belongs to the grocery app, the loader gives the widget the router and the person, and Cook gets the bus so cook.step reaches Clock', async () => {
  assert.equal(APP_OF.cook, 'grocery'); assert.equal(APP_OF.grocery, 'grocery');
  const code = src('features/integration/loaders.js'); assert.match(code, /createCook\(\{ bus: h\.bus,/); assert.match(code, /registerGrocery\(\{[^}]*router: c\.router, uid: h\.me\(\)/);
  const h = await makeHousehold(), seen = [], off = h.bus.on('cook.step', (e) => seen.push(e));
  const diet = h.shims.cookDiet(), state = diet.state.bind(diet); // the sample recipes have no method: give the lunch one
  diet.state = async () => { const S = await state(); return { ...S, recipes: S.recipes.map((r) => (r.id === 'r-lunch' ? { ...r, method: ['Warm the dal.'] } : r)) }; };
  const { createCook } = await import('../../engines/grocery/cook-engine.js'), cook = createCook({ bus: h.bus, diet, kv: h.kv, today: h.today, hour: () => 12, me: h.me() });
  const m = await cook.model(); assert.ok(m.method.length, 'a recipe with a method is in the household'); await cook.step(0); await h.settle();
  assert.equal(cook.me, h.me(), 'Use it up adds the idea to my own plate');
  assert.equal(seen.length, 1); assert.equal(seen[0].data ? seen[0].data.text : seen[0].text, m.method[0]); if (typeof off === 'function') off();
  h.stop();
});
test('To-Do and Chores: the loaders hand over the router; every peek is in PEEKS (chores too); a peek can ask for its real app (c.ensure)', async () => {
  const code = src('features/integration/loaders.js') + src('features/integration/lazy.js'); assert.match(code, /registerTodo\(\{[^}]*router: c\.router/); assert.match(code, /registerChores\(.*router: c\.router/); assert.match(code, /registerNotes\(\{[^}]*kv: h\.kv/);
  assert.equal(typeof PEEKS.chores, 'function'); assert.equal(typeof PEEKS.todo, 'function');
  const asked = []; let ctx; const peeks = { todo: async (h, reg, c) => { ctx = c; reg.register({ type: 'todo', load: async () => ({ body: 'p' }) }); } };
  const r = createLazyRegistry({}, { loaders: { todo: async () => ({}) }, peeks, idle: () => {}, upgraded: (a) => asked.push(a) });
  await r.load('todo', 'M'); assert.equal(typeof ctx.ensure, 'function'); await ctx.ensure('todo'); assert.deepEqual(asked, ['todo']);
});
test('Notes: kv goes to the widget (its peek has data) and Grocery stock-in reaches the Grocery engine', async () => {
  const h = await makeHousehold(), g = await h.engine('grocery'); let got = null; const orig = g.stockIn; g.stockIn = async (l) => { got = l; return orig(l); };
  const r = await h.ports.notes.grocery.stockIn([{ name: 'Rice', qty: 2 }]); assert.deepEqual(got, [{ name: 'Rice', qty: 2 }]); assert.equal(r.count, 1); assert.equal(typeof r.undo, 'function');
  h.stop();
});

test('peek privacy: every *.peek.* key of the device store and localStorage goes at sign-out and account switch; private widgets keep no body text', async () => {
  const h = await makeHousehold({ seed: false }); for (const k of ['sch.peek.v1', 'notes.peek.v1', 'cal.peek.v1', 'plg.peek.v1']) await h.kv.set(k, { sizes: { M: { body: 'x' } } });
  const m = new Map([['budget.peek.alex.M.precision', 'x'], ['hub.owner', 'alex']]), ls = { get length() { return m.size; }, key: (i) => [...m.keys()][i], removeItem: (k) => m.delete(k) };
  await clearPeeks(h.kv, ls); assert.deepEqual((await h.kv.keys()).filter((k) => k.includes('.peek.')), []); assert.deepEqual([...m.keys()], ['hub.owner']);
  assert.ok(/clearPeeks\(kv, ls\)/.test(src('doors/door.js')), 'the door clears them where it clears the snapshots');
  // the keys every app uses are all inside what clearPeeks removes
  for (const f of ['features/schedule/peek.js', 'features/calendar/peek.js', 'features/notes/peek.js', 'features/pledge/peek.js', 'features/budget/peek.js', 'features/grocery/peek.js']) assert.ok(/\.peek\./.test(src(f)), f + ' keeps its peek under a *.peek.* key');
  { const pk = src('features/skin/peek.js').replace(/\/\/.*$/gm, ''); assert.ok(!/\.peek\.|localStorage|sessionStorage|indexedDB|\.kv\b|kv\.set|snap/i.test(pk), 'Skin (private) has a peek that keeps nothing on the device: no *.peek.* key, no snapshot, no storage; every draw is read from the store'); } assert.ok(!/peek/i.test(src('features/skin/widget.js').replace(/\/\/.*$/gm, '')), 'Skin widget stores no peek');
  const nw = src('features/notes/snap.js'); assert.match(nw, /x\.locked && !x\.sealed/); assert.match(nw, /if \(open\) delete snap\.sizes\[size\]/, 'Notes drops the kept body while a locked note is open');
  h.stop();
});

test('h.uid() is the one way to ask who is signed in', async () => {
  const h = await makeHousehold({ seed: false, hub: { me: 'sam' } }); assert.equal(h.uid(), 'sam'); assert.equal(h.uid(), h.me());
  const { peekKey } = await import('../budget/peek.js'); assert.match(peekKey(h.uid(), 'M', 'precision'), /^budget\.peek\.sam\./); assert.match(src('docs/DATA-FLOW.md') + src('features/integration/README.md'), /h\.uid\(\)/, 'documented');
  h.stop();
});

test('one AI setting: settings/ai {on}, per person, read through h.ai, replaces kv ai.on; the server still checks the entitlement', async () => {
  const h = await makeHousehold({ seed: false }); assert.equal(h.ai.on(), false); assert.equal(await h.ai.load(), false);
  const seen = []; h.bus.on('ai.changed', (e) => seen.push(e)); await h.ai.set(true); assert.equal(h.ai.on(), true);
  assert.equal((await h.store.get({ kind: 'settings', id: 'ai' })).on, true); assert.equal(await createAiPort(h.store).load(), true, 'a fresh port (next visit) reads it back');
  await h.ai.set('yes'); assert.equal(h.ai.on(), false, 'only a real true is on');
  assert.ok(!/kv\.get\('ai\.on'\)/.test(src('features/integration/ports.js')));
  h.stop();
});

test('storage port: put/get/remove go through storagePut/storageGet/storageDrop; Skin and Training photos use it when the shell has a server', async () => {
  const sent = []; const call = async (n, p) => { sent.push([n, p]); return n === 'storageGet' ? { url: 'https://x.test/f' } : { ok: true }; };
  const s = createStoragePort(call, { fetchBytes: async (u) => new Uint8Array([1, 2, u.length]) }); assert.equal(createStoragePort(null), null);
  await s.put('skinPhotos/alex/a.bin', new Uint8Array([1, 2, 3])); assert.deepEqual(sent[0], ['storagePut', { skinPath: 'skinPhotos/alex/a.bin', type: 'application/octet-stream', file: 'AQID' }]);
  await s.put('budget/receipts/t1-ab', new Uint8Array([0x89, 0x50, 4])); assert.deepEqual(sent.pop(), ['storagePut', { receiptPath: 'budget/receipts/t1-ab', type: 'image/png', file: 'iVAE' }]);
  assert.deepEqual([...(await s.get('skinPhotos/alex/a.bin'))], [1, 2, 16]); await s.remove('skinPhotos/alex/a.bin'); assert.deepEqual(sent.map((x) => x[0]), ['storagePut', 'storageGet', 'storageDrop']); assert.deepEqual(await s.list('skinPhotos/alex/'), []);
  const h = await makeHousehold({ seed: false, hub: { call } }); assert.deepEqual(Object.keys(h.ports.training.photos).sort(), ['add', 'image', 'list', 'remove', 'thumbnail']);
  const k = await h.engine('skin'); assert.ok(k.photos, 'the Skin engine has its photo store'); h.stop();
  const none = await makeHousehold({ seed: false }); assert.equal(none.ports.training.photos, null); none.stop();
});

test('Pledge: a message to a supporter goes through notifyMember (three fixed types, no free text); to me through Notifications; a refusal is silent', async () => {
  const sent = []; const h = await makeHousehold({ seed: false, hub: { call: async (n, p) => { sent.push([n, p]); return { ok: true }; } } }), p = h.ports.pledge;
  await p.send('sam', { type: 'pledge.cheer', pledgeId: 'p1', text: 'free text must not travel' });
  assert.deepEqual(sent, [['notifyMember', { toUid: 'sam', type: 'pledge.cheer', pledgeId: 'p1', name: 'Alex' }]]);
  await p.send('sam', { type: 'made.up', pledgeId: 'p1' }); assert.equal(sent.length, 1, 'only the three known types');
  await p.send(h.me(), { type: 'pledge.nudge', pledgeId: 'p1' }); assert.equal(sent.length, 1, 'to me: no server call'); assert.ok((await h.notify()).pending().some((x) => x.app === 'pledge'));
  const real = serverCall(async (n, p) => ({ n, p })); assert.deepEqual(await real('notifyMember', { toUid: 'sam' }), { n: 'notifyMember', p: { toUid: 'sam' } }); assert.ok(!MISSING.includes('notifyMember'), 'the server has it now');
  const h2 = await makeHousehold({ seed: false, hub: { call: real } }); await h2.ports.pledge.send('sam', { type: 'pledge.nudge', pledgeId: 'p' }); h2.stop();
  assert.match(src('functions/README.md'), /`notifyMember`[\s\S]*toUid[\s\S]*pledge\.cheer/, 'the contract is written for the server builder'); assert.match(src('functions/README.md'), /sharePaused/);
  h.stop();
});

test('Chores: the household helperAutoConfirm setting is off by default and reaches settings/chores through the engine', async () => {
  const h = await makeHousehold({ seed: false }), c = await h.engine('chores');
  assert.equal(await c.helper.autoConfirm(), false); await c.helper.setAutoConfirm(true); assert.equal((await h.store.get({ kind: 'settings', id: 'chores', owner: null })).helperAutoConfirm, true);
  assert.match(src('features/chores/app-c.js'), /hl\.auto/); assert.match(src('features/chores/app-acts-c.js'), /'hl\.auto'/);
  h.stop();
});

test('To-Do: Clock\'s focus minutes use the engine\'s own call; the tasks index (deleted, completedOn) is declared; the server honours sharePaused (README)', async () => {
  const h = await makeHousehold(), td = await h.adapter('todo'), id = (await td.add({ title: 'Write' })).id; let used = 0; const e = await h.engine('todo'), orig = e.focusMinutes; e.focusMinutes = (...a) => (used++, orig(...a));
  assert.equal((await td.focusMinutes(id, 25)).total, 25); assert.equal(used, 1); assert.equal((await td.focusMinutes('nope', 5)).ok, false);
  const idx = JSON.parse(src('firestore.indexes.json')).indexes.filter((i) => i.collectionGroup === 'tasks').map((i) => i.fields.map((f) => f.fieldPath + ':' + f.order).join(','));
  assert.ok(idx.filter((x) => x === 'deleted:ASCENDING,completedOn:ASCENDING').length >= 1);
  h.stop();
});
