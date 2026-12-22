// A8: the Undo of a delayed file delete, of an import with locked notes, of locking, and of sharing
import test from 'node:test';
import assert from 'node:assert/strict';
import { device } from './helpers.js';
const idOf = (r, n) => r.ids.find((x) => n.headOf(x));
const flush = () => new Promise((ok) => setImmediate(ok));

async function withFiles() {
  const removed = [];
  const d = await device({ extra: { call: async (name) => { if (name === 'adapters.storage.remove') removed.push(name); return { path: 'files/1' }; } } });
  await d.notes.setService('storage', true);
  const id = idOf(await d.notes.newList({ title: 'Trip' }), d.notes);
  assert.equal((await d.notes.attach(id, { name: 'a.jpg', type: 'image/jpeg', size: 10 })).ok, true);
  return { n: d.notes, id, aid: d.notes.headOf(id).attachments[0].id, removed };
}
const settle = async () => { for (let i = 0; i < 20; i++) await flush(); };

test('a removed file: Undo inside 30 s keeps it; without Undo it is deleted after 30 s, not before', async (t) => {
  const a = await withFiles(), b = await withFiles();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const r = await a.n.removeAttachment(a.id, a.aid); await b.n.removeAttachment(b.id, b.aid);
  t.mock.timers.tick(29000); await settle(); assert.equal(a.removed.length + b.removed.length, 0);
  await r.undo(); assert.equal(a.n.headOf(a.id).attachments.length, 1);
  t.mock.timers.tick(1000); await settle();
  assert.equal(a.removed.length, 0, 'undone: the file stays'); assert.equal(b.removed.length, 1, 'gone after 30 s');
});

const vault = async (n) => { const s = await n.lockSetup('correct horse 42'); assert.ok(await n.confirmRecovery(s.recoveryKey)); };
const texts = (n, id) => n.itemsOf(id).map((i) => i.t);

test('locking a list has a real Undo, and so has taking the lock off', async () => {
  const { notes: n } = await device(); await vault(n);
  const id = idOf(await n.newList({ title: 'Secret', items: ['one', 'two'] }), n);
  const r = await n.lockNote(id); assert.ok(r, n.lastWhy()); assert.equal(n.headOf(id).locked, true);
  await r.undo(); assert.equal(n.headOf(id).locked, false); assert.equal(n.headOf(id).title, 'Secret'); assert.deepEqual(texts(n, id), ['one', 'two']);
  await n.lockNote(id); const u = await n.unlockNote(id); assert.ok(u, n.lastWhy()); assert.equal(n.headOf(id).locked, false);
  await u.undo(); assert.equal(n.headOf(id).locked, true); assert.equal(n.headOf(id).title, null); assert.equal((await n.view(id)).title, 'Secret'); assert.deepEqual((await n.view(id)).items.map((i) => i.t), ['one', 'two']);
});

test('the one Undo of an import also takes away the locked notes it brought back', async () => {
  const { notes: n } = await device(); await vault(n);
  const r = await n.importApply({ notes: [{ kind: 'note', title: 'Locked', locked: true, enc: { v: 1 }, raw: { type: 'note' }, items: [] }, { kind: 'note', title: 'B', html: 'b' }] });
  assert.equal(n.heads().length, 2); await r.undo(); assert.equal(n.heads().length, 0);
});

test('sharing and unsharing a list have Undo', async () => {
  const { notes: n } = await device();
  const id = idOf(await n.newList({ title: 'Shop', items: ['milk'] }), n);
  const r = await n.share(id, 'household'); assert.equal(n.headOf(id).space, 'household'); await r.undo(); assert.equal(n.headOf(id).space, 'me'); assert.deepEqual(texts(n, id), ['milk']);
  await n.share(id, 'household'); const back = await n.share(id, 'me'); await back.undo(); assert.equal(n.headOf(id).space, 'household'); assert.deepEqual(texts(n, id), ['milk']);
});
