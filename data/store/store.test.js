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

test('plug works once; no session plug means no data call', async () => {
  const { store } = setup();
  assert.throws(() => store.plug({ session: () => null }), /once/);
  const bare = setup({ noPlug: true });
  await assert.rejects(bare.store.create('cardio', { date: '2026-12-01' }), /session/);
});

test('create stamps the five fields, lands in the personal path, and emits <kind>.changed (local)', async () => {
  const { store, server, events, bus } = setup();
  const ref = await store.create('cardio', { date: '2026-12-01', durationMin: 30 });
  assert.equal(ref.path, 'users/alice/cardio/id1');
  await settle();
  const d = server.read('users/alice/cardio/id1');
  assert.deepEqual([d.owner, d.createdBy, d.updatedBy, d.deleted, d.v], ['alice', 'alice', 'alice', false, 1]);
  assert.equal(typeof d.createdAt, 'number'); assert.equal(typeof d.updatedAt, 'number');
  assert.equal(d.durationMin, 30);
  const seen = []; bus.on('cardio.changed', (e) => seen.push(e));
  await store.create('cardio', { date: '2026-12-02' }); await bus.idle();
  assert.equal(seen[0].data.source, 'local'); assert.equal(seen[0].data.refs[0].id, 'id2');
});

test('household kinds go to the household path with owner null', async () => {
  const { store, server } = setup();
  await store.create('chores', { name: 'Bins' }); await settle();
  const d = server.read('households/h1/chores/id1');
  assert.equal(d.owner, null); assert.equal(d.createdBy, 'alice');
});

test('UH kinds: personal by default, household when owner is null', async () => {
  const { store } = setup();
  assert.equal((await store.create('tasks', { title: 'a' })).path, 'users/alice/tasks/id1');
  assert.equal((await store.create('tasks', { title: 'b' }, { owner: null })).path, 'households/h1/tasks/id2');
});

test('caller may not set reserved fields; undefined values and huge records are refused', async () => {
  const { store } = setup();
  await assert.rejects(store.create('cardio', { owner: 'bob' }), /reserved/);
  await assert.rejects(store.create('cardio', { updatedAt: 1 }), /reserved/);
  await assert.rejects(store.create('cardio', { a: undefined }), /undefined/);
  await assert.rejects(store.create('cardio', { blob: 'x'.repeat(950_000) }), /too large/);
  await assert.rejects(store.create('nonsense', {}), /unknown kind/);
});

test('fixed-id kinds need an id and are always written with merge (never a whole overwrite)', async () => {
  const { store, server } = setup();
  await assert.rejects(store.create('water', { sips: [] }), /needs an id/);
  const sent = []; const orig = store._backend.commit.bind(store._backend);
  store._backend.commit = (ops) => { sent.push(...ops); return orig(ops); };
  await store.create('water', { date: '2026-12-01', sips: [{ id: 'a', ml: 250 }] }, { id: '2026-12-01' });
  await store.update({ kind: 'water', id: '2026-12-01' }, { sips: store.fv.arrayUnion({ id: 'b', ml: 100 }) });
  await settle();
  assert.ok(sent.every((o) => o.op === 'update' || o.merge === true));
  assert.equal(server.read('users/alice/water/2026-12-01').sips.length, 2);
});

test('two devices create the same day offline: both writes survive (merge)', async () => {
  const server = createMemoryServer({ clock: () => 1000 });
  const A = setup({ server }); const B = setup({ server });
  await A.backend.setOnline(false); await B.backend.setOnline(false);
  await A.store.create('blockDone', { date: 'd', ticks: { b1: true } }, { id: 'd_x' });
  await B.store.create('blockDone', { date: 'd', ticks: { b2: true } }, { id: 'd_x' });
  await A.backend.setOnline(true); await B.backend.setOnline(true); await settle();
  assert.deepEqual(server.read('users/alice/blockDone/d_x').ticks, { b1: true, b2: true });
});

test('update stamps updatedBy/updatedAt; softDelete keeps the record; increment is atomic', async () => {
  const { store, server } = setup();
  const ref = await store.create('cardio', { date: 'd', n: 1 }); await settle();
  await store.update(ref, { notes: 'hi' }); await store.increment(ref, 'n', 4); await settle();
  assert.equal(server.read(ref.path).notes, 'hi'); assert.equal(server.read(ref.path).n, 5);
  await store.softDelete(ref); await settle();
  assert.equal(server.read(ref.path).deleted, true);
  assert.deepEqual(await store.query('cardio', []), []);
  assert.equal((await store.query('cardio', [], { includeDeleted: true })).length, 1);
  assert.equal((await store.get(ref)).deleted, true);
});

test('hard delete: only your own records', async () => {
  const { store, server } = setup({ permit: () => true, historyEntry: () => ({}) });
  const ref = await store.create('cardio', { date: 'd' }); await settle();
  await store.hardDelete(ref); await settle();
  assert.equal(server.read(ref.path), undefined);
  await assert.rejects(store.hardDelete({ kind: 'cardio', id: 'x', owner: 'bob' }), /own records/);
});

test('reads are cache first and ordered/limited', async () => {
  const { store } = setup();
  for (const d of ['2026-12-03', '2026-12-01', '2026-12-02']) await store.create('cardio', { date: d });
  const r = await store.query('cardio', [], { orderBy: [['date', 'desc']], limit: 2 });
  assert.deepEqual(r.map((x) => x.date), ['2026-12-03', '2026-12-02']);
  assert.equal(r[0].id.startsWith('id'), true);
});

// ---- partner space -------------------------------------------------------------------------------------------
const partnerSetup = (extra = {}) => {
  const server = createMemoryServer({ clock: () => 1000 });
  const entries = [];
  const me = setup({ server, uid: 'bob', permit: (a, k, o) => (o === 'alice' && extra.level !== 'none') && (a === 'read' || extra.level === 'edit'),
    historyEntry: (op) => { entries.push(op); return { kind: op.kind, docId: op.docId, op: op.op, before: op.before }; }, ...extra.plug });
  return { ...me, entries, server };
};

test('partner write: allowed by permit, written with its history entry in one batch, owner stays the partner', async () => {
  const { store, server, entries, backend } = partnerSetup({ level: 'edit' });
  const sent = []; const orig = backend.commit.bind(backend); backend.commit = (ops) => { sent.push(ops); return orig(ops); };
  const ref = await store.create('cardio', { date: 'd', n: 1 }, { owner: 'alice' }); await settle();
  assert.equal(ref.path, 'users/alice/cardio/id1');
  assert.equal(sent.length, 1); assert.equal(sent[0].length, 2, 'record + history entry travel together');
  const rec = server.read('users/alice/cardio/id1');
  assert.deepEqual([rec.owner, rec.createdBy, rec.updatedBy], ['alice', 'bob', 'bob']);
  assert.ok(rec.lastChangeId); const ch = server.read(`users/alice/changes/${rec.lastChangeId}`);
  assert.deepEqual([ch.kind, ch.docId, ch.op, ch.createdBy], ['cardio', 'id1', 'create', 'bob']);
  await store.update(ref, { n: 2, 'x.y': 1 }); await settle();
  assert.equal(entries.at(-1).op, 'update'); assert.deepEqual(entries.at(-1).before, { n: 1, 'x.y': null });
});

test('partner write refused when the level is view, when permit is missing, for never-kinds, or without a history plug', async () => {
  const view = partnerSetup({ level: 'view' });
  await assert.rejects(view.store.create('cardio', { date: 'd' }, { owner: 'alice' }), /permission-denied|not allowed/);
  const none = setup({ uid: 'bob' });
  await assert.rejects(none.store.create('cardio', { date: 'd' }, { owner: 'alice' }), /permission/);
  await assert.rejects(none.store.query('cardio', [], { owner: 'alice' }), /permission/);
  const edit = partnerSetup({ level: 'edit' });
  await assert.rejects(edit.store.create('photos', { path: 'p' }, { owner: 'alice' }), /never shared|permission/);
  await assert.rejects(edit.store.query('inbox', [], { owner: 'alice' }), /permission/);
  const nohist = setup({ uid: 'bob', permit: () => true });
  await assert.rejects(nohist.store.create('cardio', { date: 'd' }, { owner: 'alice' }), /history/);
});

test('partner read: needs permit(read); partner softDelete only (no hard delete)', async () => {
  const { store, server } = partnerSetup({ level: 'edit' });
  server.docs.set('users/alice/cardio/c1', { date: 'd', deleted: false, owner: 'alice' });
  const rows = await store.query('cardio', [], { owner: 'alice', source: 'server' });
  assert.equal(rows.length, 1);
  await store.softDelete({ kind: 'cardio', id: 'c1', owner: 'alice' }); await settle();
  assert.equal(server.read('users/alice/cardio/c1').deleted, true);
  await assert.rejects(store.hardDelete({ kind: 'cardio', id: 'c1', owner: 'alice' }), /own records/);
});

// ---- batches ------------------------------------------------------------------------------------------------
test('batch splits by the caps, keeps order, and a partner pair travels alone', async () => {
  const { store, backend } = partnerSetup({ level: 'edit' });
  const sizes = []; const orig = backend.commit.bind(backend); backend.commit = (ops) => { sizes.push(ops.length); return orig(ops); };
  const ops = [
    ...Array.from({ length: 130 }, (_, i) => ({ op: 'create', kind: 'cardio', data: { date: 'd' + i }, id: 'c' + i })),
    ...Array.from({ length: 25 }, (_, i) => ({ op: 'create', kind: 'chores', data: { name: 'n' + i }, id: 'h' + i })),
    { op: 'create', kind: 'cardio', data: { date: 'p' }, id: 'p1', owner: 'alice' },
  ];
  const refs = await store.batch(ops); await settle();
  assert.equal(refs.length, 156);
  assert.deepEqual(sizes, [100, 50, 5, 2]); // 100 own | 30 own + 20 household | 5 household | partner record + entry
});

// ---- watching, sync between devices, offline ------------------------------------------------------------------
test('watch shares one listener per kind and query; fans out; closes when the last user leaves', async () => {
  const { store, backend } = setup(); let opened = 0; const orig = backend.watch.bind(backend);
  backend.watch = (...a) => { opened++; return orig(...a); };
  const a = [], b = [];
  const off1 = store.watch('cardio', [], (s) => a.push(s)); const off2 = store.watch('cardio', [], (s) => b.push(s));
  assert.equal(opened, 1); assert.equal(store.stats().listeners, 1);
  await store.create('cardio', { date: 'd' }); await settle();
  assert.ok(a.at(-1).records.length === 1 && b.at(-1).records.length === 1);
  off1(); assert.equal(store.stats().listeners, 1); off2(); assert.equal(store.stats().listeners, 0);
});

test('hard cap of 20 listeners: the 21st is refused and reported', async () => {
  const { store } = setup(); const offs = [];
  for (let i = 0; i < 20; i++) offs.push(store.watch('cardio', [['date', '==', 'd' + i]], () => {}));
  assert.throws(() => store.watch('cardio', [['date', '==', 'x']], () => {}), /20 listeners/);
});

test('changes from another device arrive as <kind>.changed with source remote; own acks do not', async () => {
  const server = createMemoryServer({ clock: () => 1000 });
  const A = setup({ server }); const B = setup({ server }); const got = [];
  A.bus.on('cardio.changed', (e) => got.push([e.data.source, e.source]));
  A.store.watch('cardio', [], () => {}); await settle();
  await A.store.create('cardio', { date: 'mine' }); await settle(); await A.bus.idle();
  assert.deepEqual(got, [['local', 'local']]);
  await B.store.create('cardio', { date: 'theirs' }); await settle(); await A.bus.idle();
  assert.deepEqual(got.at(-1), ['remote', 'remote']); assert.equal(got.length, 2);
});

test('offline: writes show at once, status counts them, they reach the server when back online', async () => {
  const { store, backend, server } = setup(); await backend.setOnline(false);
  const ref = await store.create('cardio', { date: 'd' });
  assert.equal((await store.get(ref)).date, 'd'); assert.equal(store.stats().pending, 1); assert.equal(server.read(ref.path), undefined);
  await backend.setOnline(true); await settle();
  assert.equal(store.stats().pending, 0); assert.equal(server.read(ref.path).date, 'd');
});

test('a refused write is handed to the onDenied plug; without the plug it is reported, never dropped silently', async () => {
  const denied = []; const server = createMemoryServer({ clock: () => 1000 }); server.deny = () => 'permission-denied';
  const A = setup({ server, onDenied: (w, e) => denied.push([w.kind, e.code]) });
  await A.store.create('cardio', { date: 'd' }); await settle();
  assert.deepEqual(denied, [['cardio', 'permission-denied']]);
  const reports = []; const server2 = createMemoryServer({ clock: () => 1000 }); server2.deny = () => 'permission-denied';
  const B = setup({ server: server2 }); B.store.onFailure((r) => reports.push(r));
  await B.store.create('cardio', { date: 'd' }); await settle();
  assert.equal(reports.length, 1); assert.equal(reports[0].code, 'permission-denied');
});

test('screen budget reports reads and listeners; flags a screen over its budget', async () => {
  const { store } = setup(); for (let i = 0; i < 3; i++) await store.create('cardio', { date: 'd' + i });
  const h = store.budget.begin('diet landing', { reads: 1, listeners: 1 });
  store.watch('cardio', [], () => {}); store.watch('workouts', [], () => {}); await settle();
  const r = h.end(); assert.equal(r.listeners, 2); assert.equal(r.over, true);
});

test('sign-out (session.changed to another uid or null) closes listeners and clears the device cache', async () => {
  const { store, bus, backend } = setup(); let cleared = 0; backend.clearCache = async () => { cleared++; };
  store.watch('cardio', [], () => {}); assert.equal(store.stats().listeners, 1);
  bus.emit('session.changed', { uid: null }); await bus.idle(); await settle();
  assert.equal(store.stats().listeners, 0); assert.equal(cleared, 1);
});

test('share.changed to none closes that partner kind listeners quietly', async () => {
  const { store, bus } = partnerSetup({ level: 'edit' });
  const ended = []; store.watch('cardio', [], (s) => { if (s.ended) ended.push(s.reason); }, { owner: 'alice' });
  assert.equal(store.stats().listeners, 1);
  bus.emit('share.changed', { owner: 'alice', kind: 'cardio', level: 'none' }); await bus.idle();
  assert.equal(store.stats().listeners, 0); assert.deepEqual(ended, ['share-removed']);
});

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
