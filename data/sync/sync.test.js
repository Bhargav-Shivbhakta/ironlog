import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSync } from './sync.js';
import { memoryKv } from './kv.js';
import { createStore } from '../store/store.js';
import { createMemoryServer, createMemoryBackend } from '../store/memory-backend.js';
import { createBus } from '../../core/bus/bus.js';

const tick = () => new Promise((r) => setTimeout(r, 0));
const settle = async () => { for (let i = 0; i < 5; i++) await tick(); };

function setup({ server = createMemoryServer({ clock: () => 1000 }), kv = memoryKv(), uid = 'alice', inbox, permit } = {}) {
  const backend = createMemoryBackend({ server, clock: () => 900 });
  const bus = createBus({ now: () => 1 }); const timers = [];
  const scheduler = { set: (fn, ms) => { timers.push({ fn, ms }); return timers.length - 1; }, clear: (h) => { if (timers[h]) timers[h].cleared = true; } };
  let n = 0; const store = createStore({ backend, bus, ids: () => `i${++n}` });
  const sync = createSync({ store, bus, kv, scheduler, inbox, retryDelays: [1, 2, 4] });
  store.plug({ session: () => ({ uid, hid: 'h1' }), permit, historyEntry: (op) => ({ ...op }), onDenied: sync.onDenied });
  const statuses = []; bus.on('sync.status', (e) => statuses.push(e.data));
  const failed = []; bus.on('sync.failed', (e) => failed.push(e.data));
  return { server, backend, bus, store, sync, kv, timers, statuses, failed };
}

test('status reports online and pending count, and emits sync.status on change', async () => {
  const { sync, store, backend, bus, statuses } = setup();
  assert.deepEqual(sync.status(), { online: true, pendingCount: 0 });
  await backend.setOnline(false); await bus.idle();
  await store.create('cardio', { date: 'd' }); await bus.idle();
  assert.deepEqual(sync.status(), { online: false, pendingCount: 1 });
  await backend.setOnline(true); await settle(); await bus.idle();
  assert.deepEqual(statuses.at(-1), { online: true, pendingCount: 0 });
  assert.ok(statuses.some((s) => !s.online && s.pendingCount === 1));
});

test('runAction runs steps in order with ids made once; the pending list is persisted until done', async () => {
  const { sync, server, kv } = setup();
  const action = { id: 'a1', steps: [
    { id: 's1', ops: [{ op: 'create', kind: 'diary', id: 'e1', data: { date: 'd', name: 'rice' } }] },
    { id: 's2', ops: [{ op: 'create', kind: 'pantryMoves', id: 'e1_p1', data: { delta: -1 } }] },
  ] };
  const p = sync.runAction(action);
  assert.equal(sync.pending().length, 1);
  await p; await settle();
  assert.equal(sync.pending().length, 0); assert.deepEqual(await kv.keys('action:'), []);
  assert.equal(server.read('users/alice/diary/e1').name, 'rice'); assert.equal(server.read('households/h1/pantryMoves/e1_p1').delta, -1);
});

test('an action interrupted by a restart resumes from the first unfinished step; re-sent steps are harmless', async () => {
  const kv = memoryKv(); const server = createMemoryServer({ clock: () => 1000 });
  const steps = [
    { id: 's1', ops: [{ op: 'create', kind: 'diary', id: 'e1', data: { date: 'd', name: 'rice' } }] },
    { id: 's2', ops: [{ op: 'create', kind: 'diary', id: 'e2', data: { date: 'd', name: 'beans' } }] },
  ];
  await kv.set('action:a1', { id: 'a1', steps, done: ['s1'], state: 'running' });
  const { sync } = setup({ kv, server });
  await sync.resume(); await settle();
  assert.equal(server.read('users/alice/diary/e1'), undefined, 'step 1 was already done, not repeated');
  assert.equal(server.read('users/alice/diary/e2').name, 'beans'); assert.equal(sync.pending().length, 0);
});

test('temporary errors are retried with back-off, three times, then the action stays pending and sync.failed is emitted', async () => {
  const { sync, store, bus, timers, failed } = setup();
  let calls = 0; const orig = store.batch.bind(store);
  store.batch = async (ops) => { calls++; throw Object.assign(new Error('unavailable: x'), { code: 'unavailable' }); };
  const p = sync.runAction({ id: 'a2', steps: [{ id: 's1', ops: [{ op: 'create', kind: 'cardio', id: 'c1', data: { date: 'd' } }] }] });
  for (let i = 0; i < 6; i++) { await tick(); const t = timers.filter((x) => !x.done && !x.cleared)[0]; if (t) { t.done = true; t.fn(); } }
  await p.catch(() => {}); await bus.idle();
  assert.equal(calls, 4, 'first try + 3 retries');
  assert.deepEqual(timers.map((t) => t.ms).slice(0, 3), [1, 2, 4]);
  assert.equal(sync.pending()[0].state, 'failed'); assert.equal(failed[0].actionId, 'a2'); assert.equal(failed[0].step, 's1');
  store.batch = orig;
  await sync.retry('a2'); await settle();
  assert.equal(sync.pending().length, 0);
});

test('drop removes a pending action', async () => {
  const { sync, kv } = setup();
  await kv.set('action:z', { id: 'z', steps: [], done: [], state: 'failed' }); await sync.resume();
  await sync.drop('z'); assert.equal(sync.pending().length, 0); assert.equal(await kv.get('action:z'), undefined);
});

test('denied write that is already there (written by me) counts as done; no failure is shown', async () => {
  const { sync, server, store, failed, bus } = setup();
  server.docs.set('users/alice/cardio/c1', { date: 'd', updatedBy: 'alice', deleted: false, owner: 'alice' });
  await sync.onDenied({ code: 'permission-denied', kind: 'cardio', refs: [{ kind: 'cardio', id: 'c1', owner: 'alice' }], ops: [] }, { code: 'permission-denied' });
  await bus.idle(); assert.equal(failed.length, 0);
});

test('a real refusal of a partner write falls back to the inbox and tells the person', async () => {
  const sent = []; const { sync, failed, bus } = setup({ inbox: { send: async (to, type, payload) => sent.push([to, type, payload.kind]) } });
  await sync.onDenied({ code: 'permission-denied', kind: 'cardio', refs: [{ kind: 'cardio', id: 'c9', owner: 'bob' }], ops: [{ op: 'set', path: 'users/bob/cardio/c9', data: {} }] }, { code: 'permission-denied' });
  await bus.idle();
  assert.deepEqual(sent, [['bob', 'edit-request', 'cardio']]); assert.equal(failed[0].reason, 'refused');
});

test('a refusal of my own write stays in the pending list as failed, with Retry', async () => {
  const server = createMemoryServer({ clock: () => 1000 }); let allow = false; server.deny = () => (allow ? null : 'permission-denied');
  const { sync, store, bus, failed } = setup({ server });
  await store.create('cardio', { date: 'd' }, { id: 'c1' }); await settle(); await bus.idle();
  assert.equal(failed.length, 1); assert.equal(sync.pending()[0].state, 'failed');
  allow = true; await sync.retry(sync.pending()[0].id); await settle();
  assert.equal(server.read('users/alice/cardio/c1').date, 'd'); assert.equal(sync.pending().length, 0);
});

test('delta sync: listens for updatedAt > mark, saves the new mark, emits sync.caughtUp once', async () => {
  const server = createMemoryServer({ clock: () => 1000 }); const kv = memoryKv();
  server.docs.set('users/alice/cardio/old', { date: 'o', updatedAt: 500, deleted: false });
  const { sync, bus } = setup({ server, kv, uid: 'alice' });
  const caught = []; bus.on('sync.caughtUp', (e) => caught.push(e.data.kind));
  const changed = []; const off = sync.watchDelta('cardio', { onChange: (s) => changed.push(s.records.length) });
  await settle(); await bus.idle();
  assert.deepEqual(caught, ['cardio']); assert.equal(await kv.get('mark:cardio:alice'), 500);
  server.docs.set('users/alice/cardio/new', { date: 'n', updatedAt: 700, deleted: false });
  server.commit([{ op: 'update', path: 'users/alice/cardio/new', data: { x: 1 } }]); await settle(); await bus.idle();
  assert.equal(caught.length, 1); assert.ok((await kv.get('mark:cardio:alice')) >= 700);
  off();
});

test('delta sync with a saved mark only asks for what changed since', async () => {
  const server = createMemoryServer({ clock: () => 2000 }); const kv = memoryKv({ 'mark:cardio:alice': 600 });
  server.docs.set('users/alice/cardio/old', { date: 'o', updatedAt: 500, deleted: false });
  server.docs.set('users/alice/cardio/new', { date: 'n', updatedAt: 700, deleted: false });
  const { sync, backend } = setup({ server, kv });
  const before = backend.stats().reads; const seen = [];
  sync.watchDelta('cardio', { onChange: (s) => seen.push(...s.records.map((r) => r.id)) }); await settle();
  assert.deepEqual([...new Set(seen)], ['new']); assert.equal(backend.stats().reads - before, 1);
});

test('listeners close 60 s after the app is hidden and reopen with a fresh mark on return', async () => {
  const { sync, bus, store, timers } = setup();
  sync.watchDelta('cardio', {}); await settle(); assert.equal(store.stats().listeners, 1);
  bus.emit('app.hidden', {}); await bus.idle();
  const t = timers.find((x) => x.ms === 60000); assert.ok(t); t.fn(); assert.equal(store.stats().listeners, 0);
  bus.emit('app.visible', {}); await bus.idle(); await settle(); assert.equal(store.stats().listeners, 1);
  bus.emit('app.hidden', {}); await bus.idle(); bus.emit('app.visible', {}); await bus.idle();
  const t2 = timers.filter((x) => x.ms === 60000).at(-1); assert.ok(t2.cleared, 'coming back in time cancels the close');
});

test('coverage records how far back the device copy reaches', async () => {
  const { sync } = setup();
  assert.equal(await sync.coverage('diary'), null);
  await sync.setCoverage('diary', '2026-12-03'); assert.equal(await sync.coverage('diary'), '2026-12-03');
  await sync.setCoverage('diary', '2026-12-10'); assert.equal(await sync.coverage('diary'), '2026-12-03', 'only moves further back');
  await sync.setCoverage('diary', '2026-12-05', { evicted: true }); assert.equal(await sync.coverage('diary'), '2026-12-05', 'moves forward when the cache evicted older records');
});
