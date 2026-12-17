import test from 'node:test';
import assert from 'node:assert/strict';
import { createDevTraining } from './dev.js';
import { createBus } from '../../core/bus/bus.js';
import { createStore } from '../../data/store/store.js';
import { createMemoryBackend } from '../../data/store/memory-backend.js';
import { circleViews, assignWorkout, assignedFor } from './circle.js';

const TODAY = '2026-12-16', NOW = Date.parse(TODAY + 'T18:00:00Z');
const make = async (extra = {}) => createDevTraining({ bus: createBus({ strict: false }), today: () => TODAY, now: () => NOW, permit: (a, k, owner) => owner !== 'lee', ...extra });
async function seedOther(x, uid) { let n = 0; const st = createStore({ backend: createMemoryBackend({ server: x.server, clock: () => NOW }), bus: createBus({ strict: false }), ids: () => uid + ++n }); st.plug({ session: () => ({ uid, hid: 'home' }), permit: () => false }); for (const [date, day] of [['2026-12-14', 'Push day'], ['2026-12-15', 'Legs'], ['2026-12-16', 'Pull day']]) await st.create('workouts', { date, day, mode: 'regular', exercises: [{ id: 'a', name: 'Bench', sets: [{ weight: 100, reps: 5 }, { weight: 100, reps: 5 }] }] }, { id: `${date}:regular:${day}`, owner: uid });
  await st.create('cardio', { date: '2026-12-15', machine: 'Treadmill', duration: 20 }, { owner: uid }); await st.create('cardio', { date: '2026-12-15', machine: 'Run', duration: 50, src: 'strava' }, { owner: uid }); }
test('views by role: buddy sees sessions and streak, a group only streak and the week count, a coach sees sets; no grant is "not shared"; imported cardio is left out', async () => {
  const x = await make(); await seedOther(x, 'sam'); await seedOther(x, 'kim'); await seedOther(x, 'gru');
  const v = await circleViews({ engine: x.engine, today: TODAY, people: [{ uid: 'sam', name: 'Sam', role: 'buddy' }, { uid: 'gru', name: 'Gruppe', role: 'group' }, { uid: 'kim', name: 'Kim', role: 'client' }, { uid: 'lee', name: 'Lee', role: 'buddy' }] });
  const [b, g, c, n] = v; assert.equal(b.state, 'ok'); assert.equal(b.week, 3); assert.ok(b.streak >= 3); assert.equal(b.cardioWeek, 1, 'the Strava run is not counted'); assert.equal(b.last.date, '2026-12-16');
  assert.equal(g.last, undefined); assert.equal(g.cardioWeek, undefined); assert.equal(c.sets, 6); assert.deepEqual(c.lastNames, ['Bench']); assert.equal(n.state, 'none');
  assert.doesNotMatch(JSON.stringify(g), /Bench|weight|100/);
});
test('the streak list takes any number of people from Sharing', async () => {
  const people = ['a', 'b', 'c', 'd', 'e'].map((u) => ({ uid: u, name: u.toUpperCase() + 'ina', role: u < 'c' ? 'buddy' : 'group' })), x = await make({ sharing: { people: async () => people } });
  for (const u of ['a', 'b', 'c', 'd', 'e']) await seedOther(x, u); await x.model.load(); assert.equal(x.model.state.streaks.length, 5); assert.equal(x.model.state.streaks[0].name, 'Aina');
});
test('a coach assigns a workout; it shows on the client\'s Today as from the coach, and the client can go back to their own plan', async () => {
  const x = await make(); await x.model.load(); const mine = x.model.state.ex.map((e) => e.name);
  assert.deepEqual(await assignWorkout({ store: x.store, toUid: 'alex', date: TODAY, by: 'Coach Pat', name: 'Pat\'s legs', exercises: [{ name: 'Front squat', sets: 4, a: 5, b: 6 }, { name: 'Lunge', sets: 3, a: 10, b: 12 }] }), { ok: true });
  await x.model.load(); const S = x.model.state; assert.deepEqual(S.ex.map((e) => e.name), ['Front squat', 'Lunge']); assert.equal(S.planName, 'Pat\'s legs'); assert.equal(S.assigned.by, 'Coach Pat'); assert.equal(S.ex[0].sets.length, 4);
  await x.model.act.useAssigned(false); assert.deepEqual(x.model.state.ex.map((e) => e.name), mine); assert.equal(x.model.state.assigned.on, false);
  await x.model.act.useAssigned(true); assert.equal(x.model.state.ex[0].name, 'Front squat');
  assert.equal((await assignWorkout({ store: x.store, toUid: 'alex', date: 'bad', by: 'x', name: 'n', exercises: [] })).ok, false); assert.equal(await assignedFor(x.store, '2030-01-01'), null);
});
