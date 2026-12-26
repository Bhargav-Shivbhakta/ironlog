// Launch check 2026-12-26 (first-time user): Training's setup answer "Where do you train?" builds a real first workout (today has exercises),
// never replaces a programme the person has, may replace its own starter, and its Undo takes the starter away again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SETTINGS } from './settings.js';
import { dateKey, weekday } from '../../engines/time/civil.js';

const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
function fakeHub(plan = null) {
  const recs = new Map(plan ? [['trainingPlan/plan', { json: JSON.stringify(plan) }]] : []), kv = new Map();
  return { recs, kv: { get: async (k) => kv.get(k) ?? null, set: async (k, v) => { kv.set(k, v); } },
    store: { get: async ({ kind, id }) => recs.get(kind + '/' + id) || null, create: async (kind, data, { id }) => { recs.set(kind + '/' + id, { ...data }); }, softDelete: async ({ kind, id }) => { recs.set(kind + '/' + id, { ...(recs.get(kind + '/' + id) || {}), deleted: true }); } } };
}
const q = SETTINGS.setup[0], planOf = (hub) => { const r = hub.recs.get('trainingPlan/plan'); return r && !r.deleted ? JSON.parse(r.json) : null; };
const todayName = WD[weekday(dateKey(Date.now()))];

test('a new user who answers "At home" gets a workout for today, with home equipment', async () => {
  const hub = fakeHub(), s = { hub, training: { equipment: null } };
  const undo = await q.apply(s, 'home'); const p = planOf(hub);
  assert.ok(p, 'a programme is written'); assert.equal(p.starter, 'home'); assert.equal(p.week[todayName].status, 'Train');
  assert.ok(p.workouts[1][todayName].length >= 4, 'today has exercises');
  await undo(); assert.equal(planOf(hub), null, 'Undo takes the starter away'); assert.equal(hub.kv.get ? await hub.kv.get('training.equipment') : null, null);
});
test('a programme the person has is never replaced; the setup\'s own starter is', async () => {
  const mine = { name: 'Mine', week: {}, workouts: {} }, hub = fakeHub(mine);
  await q.apply({ hub, training: {} }, 'gym'); assert.deepEqual(planOf(hub), mine);
  const hub2 = fakeHub(); await q.apply({ hub: hub2, training: {} }, 'gym'); assert.equal(planOf(hub2).starter, 'gym');
  await q.apply({ hub: hub2, training: {} }, 'none'); assert.equal(planOf(hub2).starter, 'none');
});
// verifier 2026-12-26 (verify-ff offline-newdevice.mjs): only the server may say "no programme"; a cache miss or a failed read writes nothing
test('offline on a new device, or a failed read: the programme on the server is never replaced', async () => {
  const { createStore } = await import('../../data/store/store.js'), { createMemoryServer, createMemoryBackend } = await import('../../data/store/memory-backend.js');
  const server = createMemoryServer({ clock: () => 1000 }), dev = (online) => { const backend = createMemoryBackend({ server, clock: () => 900, online }); let n = 0; const store = createStore({ backend, ids: () => 'x' + ++n }); store.plug({ session: () => ({ uid: 'ann', hid: 'h1' }), permit: () => false }); return { store, backend }; };
  const one = dev(true); await one.store.create('trainingPlan', { json: JSON.stringify({ name: 'My own plan', week: {}, workouts: {} }) }, { id: 'plan' });
  const phone = dev(false), kv = { get: async () => null, set: async () => {} };
  const undo = await q.apply({ hub: { store: phone.store, kv }, training: {} }, 'gym');
  assert.equal(undo.added, undefined, 'nothing was added, so no Undo toast');
  await phone.backend.setOnline(true); await new Promise((r) => setTimeout(r, 100));
  const plan = await dev(true).store.get({ kind: 'trainingPlan', id: 'plan' }, { source: 'server' }); assert.equal(JSON.parse(plan.json).name, 'My own plan');
  const hub = fakeHub(); hub.store.get = async () => { throw Object.assign(new Error('unavailable'), { code: 'unavailable' }); };
  await q.apply({ hub, training: {} }, 'gym'); assert.equal(planOf(hub), null, 'a failed read writes nothing');
});
test('the starter comes back with its own Undo note for the setup\'s end', async () => {
  const hub = fakeHub(), undo = await q.apply({ hub, training: {} }, 'gym');
  assert.match(undo.added.msg, /starter/i); await undo.added.undo(); assert.equal(planOf(hub), null);
});
