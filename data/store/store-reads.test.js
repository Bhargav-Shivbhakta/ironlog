// The store, part 2 of 2 (core/structure.test.js: at most 300 lines a file): restore, and cache-first reads on a new device and offline.
// Part 1 is store.test.js; the setup below is the same as there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from './store.js';
import { createMemoryServer, createMemoryBackend } from './memory-backend.js';
import { createBus } from '../../core/bus/bus.js';

const tick = () => new Promise((r) => setTimeout(r, 0));
const settle = async () => { for (let i = 0; i < 4; i++) await tick(); };

function setup({ uid = 'alice', hid = 'h1', permit, historyEntry, onDenied, server = createMemoryServer({ clock: () => 1000 }), noPlug = false } = {}) {
  const backend = createMemoryBackend({ server, clock: () => 900 });
  const bus = createBus({ now: () => 1 });
  let n = 0; const ids = () => `id${++n}`;
  const store = createStore({ backend, bus, ids });
  const events = []; bus.on('workouts.changed', (e) => events.push(e)); bus.on('tasks.changed', (e) => events.push(e)); bus.on('diary.changed', (e) => events.push(e));
  if (!noPlug) store.plug({ session: () => ({ uid, hid }), permit, historyEntry, onDenied });
  return { store, backend, server, bus, events };
}


const partnerSetup = (extra = {}) => {
  const server = createMemoryServer({ clock: () => 1000 });
  const entries = [];
  const me = setup({ server, uid: 'bob', permit: (a, k, o) => (o === 'alice' && extra.level !== 'none') && (a === 'read' || extra.level === 'edit'),
    historyEntry: (op) => { entries.push(op); return { kind: op.kind, docId: op.docId, op: op.op, before: op.before }; }, ...extra.plug });
  return { ...me, entries, server };
};

test('restore: clears deleted, keeps createdAt/createdBy/v and the fields, bumps updatedAt, comes back in queries', async () => {
  let t = 1000; const server = createMemoryServer({ clock: () => t }), { store } = setup({ server });
  const ref = await store.create('cardio', { date: 'd', machine: 'bike' }); await settle();
  const made = server.read(ref.path); t = 5000; await store.softDelete(ref); await settle();
  assert.equal((await store.query('cardio', [])).length, 0);
  t = 9000; await store.restore(ref); await settle();
  const d = server.read(ref.path);
  assert.deepEqual([d.deleted, d.createdAt, d.createdBy, d.v, d.machine, d.owner], [false, made.createdAt, 'alice', 1, 'bike', 'alice']);
  assert.ok(d.updatedAt > made.updatedAt && d.updatedAt >= 9000);
  assert.equal((await store.query('cardio', [])).length, 1);
  await store.restore(ref); await settle(); assert.equal(server.read(ref.path).deleted, false);        // restoring a live record is harmless
  await assert.rejects(store.restore({ kind: 'cardio', id: 'nope' }), /./);
});
test('restore: a partner restore needs permit(write) and writes a "restored" history entry in the same batch', async () => {
  const edit = partnerSetup({ level: 'edit' });
  const ref = await edit.store.create('cardio', { date: 'd' }, { owner: 'alice' }); await settle();
  await edit.store.softDelete(ref); await settle();
  edit.entries.length = 0; await edit.store.restore(ref); await settle();
  assert.deepEqual([edit.entries[0].op, edit.entries[0].before], ['restored', { deleted: true }]);
  assert.equal(edit.server.read(ref.path).deleted, false); assert.equal(edit.server.read(ref.path).createdBy, 'bob');
  const view = partnerSetup({ level: 'view' });
  await assert.rejects(view.store.restore({ kind: 'cardio', id: 'c1', owner: 'alice' }), /permission/);
  const nohist = partnerSetup({ level: 'edit', plug: { historyEntry: undefined } });
  await assert.rejects(nohist.store.restore({ kind: 'cardio', id: 'c1', owner: 'alice' }), /history/);
});

test('a new device sees copied records: each query asks the server once per page visit, then the cache', async () => {
  const server = createMemoryServer({ clock: () => 1000 });
  const old = setup({ server }); await old.store.create('chores', { name: 'Bins' }); await settle();
  const fresh = setup({ server });
  assert.deepEqual((await fresh.store.query('chores')).map((r) => r.name), ['Bins']);
  const reads = fresh.backend.stats().reads;
  await fresh.store.query('chores'); assert.equal(fresh.backend.stats().reads, reads, 'second time is from the cache');
  await old.store.create('chores', { name: 'Dishes' }); await settle();
  assert.equal((await fresh.store.query('chores')).length, 1);
  fresh.bus.emit('app.visible', {}); await fresh.bus.idle();
  assert.equal((await fresh.store.query('chores')).length, 2, 'asked again after the page comes back');
});

test('offline, or when the server cannot answer, a query still answers from the cache', async () => {
  const a = setup(); await a.store.create('chores', { name: 'Bins' }); await settle();
  await a.backend.setOnline(false);
  assert.equal((await a.store.query('chores')).length, 1);
  await a.backend.setOnline(true);
  const real = a.backend.query; a.backend.query = async (c, q, o) => { if (o.source === 'server') throw Object.assign(new Error('down'), { code: 'unavailable' }); return real(c, q, o); };
  assert.equal((await a.store.query('chores')).length, 1);
});

test('one record: the server on the first read of a visit, then the cache; offline or a failing server, the cache', async () => {
  const server = createMemoryServer({ clock: () => 1000 }), old = setup({ server }), fresh = setup({ server }), r = { kind: 'settings', id: 'appearance' };
  const ref = await old.store.create('settings', { mode: 'light' }, { id: r.id }); await settle();
  const asked = [], real = fresh.backend.get; let down = false; fresh.backend.get = async (p, o) => { asked.push(o.source); if (down && o.source === 'server') throw Object.assign(new Error('down'), { code: 'unavailable' }); return real(p, o); };
  const mode = async () => (await fresh.store.get(r)).mode, back = async () => { fresh.bus.emit('app.visible', {}); await fresh.bus.idle(); };
  assert.equal(await mode(), 'light'); await mode(); await old.store.update(ref, { mode: 'dark' }); await settle(); await back();
  assert.equal(await mode(), 'dark'); assert.deepEqual(asked, ['server', 'cache', 'server'], 'asked again only after the page comes back');
  down = true; await back(); assert.equal(await mode(), 'dark', 'a server that cannot answer leaves the cache'); await fresh.backend.setOnline(false); assert.equal(await mode(), 'dark');
});

test('first reads of the same record at the same moment ask the server once; each caller gets its own copy; a write ends the sharing', async () => {
  const { store, backend } = setup(); const asked = []; const get = backend.get.bind(backend), query = backend.query.bind(backend);
  let release; const held = new Promise((r) => { release = r; });
  backend.get = async (p, o) => { if (o?.source === 'server') { asked.push(p); await held; } return get(p, o); };
  backend.query = async (c, q, o) => { if (o?.source === 'server') asked.push(c); return query(c, q, o); };
  await store.create('cardio', { date: '2026-12-01', tags: ['a'] });
  const [a, b] = await Promise.all([store.query('cardio'), store.query('cardio')]);
  assert.equal(asked.length, 1); assert.deepEqual(a, b); a[0].tags.push('x'); assert.deepEqual(b[0].tags, ['a']);
  const ref = await store.create('cardio', { date: '2026-12-02' });
  const one = store.get({ kind: 'cardio', id: ref.id }), two = store.get({ kind: 'cardio', id: ref.id });
  await store.create('cardio', { date: '2026-12-03' });
  const three = store.get({ kind: 'cardio', id: ref.id });
  release(); await Promise.all([one, two, three]);
  assert.equal(asked.filter((p) => p.endsWith(ref.id)).length, 2);
});

test('a record the server says does not exist is asked for once, until a write or the page comes back', async () => {
  const { store, backend, bus } = setup(); const asked = [], get = backend.get.bind(backend); backend.get = async (p, o) => { asked.push(o.source); return get(p, o); };
  const r = { kind: 'settings', id: 'schedule' };
  const many = await Promise.all([store.get(r, { source: 'cache' }), store.get(r, { source: 'cache' }), store.get(r), store.get(r)]); assert.deepEqual(many, [null, null, null, null]);
  assert.equal(asked.length, 2, 'one cache read and one server read for four callers'); await store.get(r); await store.get(r, { source: 'cache' }); assert.equal(asked.length, 2);
  await store.create('settings', { activeSet: 'b' }, { id: r.id }); assert.equal((await store.get(r)).activeSet, 'b');
  asked.length = 0; bus.emit('app.visible', {}); await bus.idle(); await store.get(r); assert.deepEqual(asked, ['server']);
});
// strict server reads (verifier 2026-12-26): "not on the server" only when the server said so; offline is an error, never an empty answer
test('a strict server read throws offline instead of reading the empty cache as "none"', async () => {
  const { store, backend } = setup(); await store.create('settings', { a: 1 }, { id: 'budget' }); await settle();
  assert.equal((await store.get({ kind: 'settings', id: 'budget' }, { source: 'server', strict: true })).a, 1);
  assert.equal(await store.get({ kind: 'settings', id: 'nothere' }, { source: 'server', strict: true }), null, 'online: the server says it is not there');
  const fresh = createStore({ backend: createMemoryBackend({ server: backend.server || createMemoryServer({ clock: () => 1000 }), clock: () => 900, online: false }), ids: () => 'z' });
  fresh.plug({ session: () => ({ uid: 'alice', hid: 'h1' }) });
  await assert.rejects(fresh.get({ kind: 'settings', id: 'budget' }, { source: 'server', strict: true }), /offline/);
  await assert.rejects(fresh.query('budgetCategories', [], { source: 'server', strict: true }), /offline/);
  assert.equal(await fresh.get({ kind: 'settings', id: 'budget' }, { source: 'server' }), null, 'without strict the old answer stays (the cache)');
});
