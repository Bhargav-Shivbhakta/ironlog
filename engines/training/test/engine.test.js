// The Training engine on the real store (in-memory backend) and bus: records, events, derived reads, partner sharing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { createPermit } from '../../../data/sharing-levels.js';
import { createTraining, workoutId } from '../engine.js';
import { PLAN } from './fixtures.js';

const tick = () => new Promise((r) => setTimeout(r, 0));
const settle = async () => { for (let i = 0; i < 5; i++) await tick(); };
function setup({ uid = 'ann', permit, server = createMemoryServer({ clock: () => 1000 }), today = '2026-09-30' } = {}) {
  const bus = createBus({ now: () => 1 }), backend = createMemoryBackend({ server, clock: () => 900 });
  let n = 0; const store = createStore({ backend, bus, ids: () => `id${uid}${++n}` });
  store.plug({ session: () => ({ uid, hid: 'h1' }), permit });
  const events = []; for (const t of ['workout.saved', 'workout.finished', 'cardio.saved', 'checkin.saved', 'training.planChanged']) bus.on(t, (e) => events.push([e.type, e.data]));
  const t = createTraining({ store, bus, today: () => today, now: () => 5000, unit: 'kg' });
  return { t, store, bus, events, server };
}
const sq = { id: 'mon-sq', name: 'Back Squat' };

test('saveSet: one tap adds a set to the session record (fixed id), emits workout.saved', async () => {
  const { t, events, server, bus } = setup();
  await t.saveSet({ date: '2026-09-30', day: 'Wednesday', exercise: sq, set: { weight: '60', reps: '8', rir: 2 } });
  await t.saveSet({ date: '2026-09-30', day: 'Wednesday', exercise: sq, set: { weight: 60, reps: 7, type: 'failure' } });
  await t.saveSet({ date: '2026-09-30', day: 'Wednesday', exercise: sq, index: 0, set: { weight: 62.5, reps: 8, rpe: 8 } });   // edit set 1
  await settle(); await bus.idle();
  const doc = server.read('users/ann/workouts/' + workoutId('2026-09-30', 'regular', 'Wednesday'));
  assert.deepEqual(doc.exercises[0].sets, [{ weight: 62.5, reps: 8, type: 'working', rpe: 8 }, { weight: 60, reps: 7, type: 'failure' }]);
  assert.equal(doc.owner, 'ann'); assert.equal(doc.date, '2026-09-30');
  assert.deepEqual(events.filter((e) => e[0] === 'workout.saved').map((e) => e[1]), Array(3).fill({ date: '2026-09-30', dayKey: 'Wednesday' }));
  assert.equal(server.list('users/ann/workouts').length, 1, 'one record for the session');
});
test('finishWorkout appends a session, sums sessionDurationSec (as the old app) and emits workout.finished', async () => {
  const { t, events, server, bus } = setup();
  await t.saveSet({ date: '2026-09-30', day: 'Monday', exercise: sq, set: { weight: 50, reps: 5 } });
  await t.finishWorkout({ date: '2026-09-30', day: 'Monday', startedAt: 5000 - 2400000 }); await settle(); await bus.idle();
  const d = server.read('users/ann/workouts/2026-09-30:regular:Monday');
  assert.deepEqual([d.sessionDurationSec, d.sessions.length, d.sessions[0].durationSec], [2400, 1, 2400]);
  assert.deepEqual(events.at(-1), ['workout.finished', { date: '2026-09-30', durationSec: 2400 }]);
});
test('last time, PR, records, strength series and next session from stored history', async () => {
  const { t, bus } = setup();
  const day = (date, sets) => t.saveWorkout({ date, day: 'Monday', exercises: [{ id: 'mon-sq', name: 'Back Squat', sets }] });
  await day('2026-09-01', [{ weight: 100, reps: 8 }, { weight: 100, reps: 8, effort: 9 }]);
  await day('2026-09-08', [{ weight: 100, reps: 10 }, { weight: 100, reps: 10 }, { weight: 40, reps: 10, type: 'warmup' }]);
  await day('2026-09-15', [{ weight: 105, reps: 5 }]);
  await bus.idle();
  const lt = await t.lastTime({ id: 'other-id', name: 'back squat' }, '2026-09-16');   // another day's id, same name
  assert.equal(lt.date, '2026-09-15'); assert.equal(lt.sets[0].text, '105 × 5');
  assert.equal((await t.lastTime(sq, '2026-09-15')).sets[0].text, '100 × 10');
  assert.equal(await t.lastTime(sq, '2026-09-01'), null);
  assert.equal((await t.pr(sq, '2026-09-20', 107.5, 3)).type, 'weight');
  assert.equal((await t.pr(sq, '2026-09-20', 100, 11)).type, 'reps');
  assert.equal(await t.pr(sq, '2026-09-20', 100, 10), null);
  const rec = await t.records('Back Squat');
  assert.deepEqual(rec.heaviest, { weight: 105, reps: 5, date: '2026-09-15' });
  assert.deepEqual(rec.e1rm, { value: 133.3, date: '2026-09-08' }); // 100 x 10 -> 133.3 beats 105 x 5 -> 122.5 and 100 x 8 -> 126.7
  assert.equal(rec.bestRepsAtWeight[100], 10);
  assert.deepEqual(await t.strength('back squat'), [{ x: '2026-09-01', y: 100 }, { x: '2026-09-08', y: 100 }, { x: '2026-09-15', y: 105 }]);
  const next = await t.progression({ ...sq, sets: 2, repMin: 4, repMax: 5 }, '2026-09-22');
  assert.deepEqual([next.action, next.weight, next.reps], ['increase', 107.5, 4]);
});

test('check-in: saved as one record per date, readiness reads it, event emitted', async () => {
  const { t, events, server, bus } = setup();
  assert.equal((await t.readiness('2026-09-30')).label, 'Check in first');
  const prof = { habits: [{ key: 'workout' }], waterTarget: 3 };
  const rec = await t.saveCheckin('2026-09-30', { sleep: '5', energy: '4', knee: '', water: '3', habits: { workout: true } }, prof);
  await settle(); await bus.idle();
  assert.equal(rec.adherence, 100); assert.equal(server.read('users/ann/checkins/2026-09-30').sleep, 5);
  const r = await t.readiness('2026-09-30');
  assert.deepEqual([r.score, r.label], [37, 'Recovery focus']);      // 100 - 35 (sleep<6) - 28 (energy<5)
  assert.deepEqual(events.at(-1), ['checkin.saved', { date: '2026-09-30' }]);
  await t.saveCheckin('2026-09-30', { sleep: '8', energy: '8' }, prof);   // same date again: same record, not a second one
  assert.equal(server.list('users/ann/checkins').length, 1);
  assert.equal((await t.readiness('2026-09-30')).label, 'Ready');
});
test('cardio: random-id records, cardio.saved carries id and date', async () => {
  const { t, events, bus } = setup();
  const ref = await t.cardio.save({ date: '2026-09-29', entries: [{ machine: 'bike', minutes: 20 }] }); await bus.idle();
  assert.deepEqual(events.at(-1), ['cardio.saved', { id: ref.id, date: '2026-09-29' }]);
  assert.equal((await t.cardio.list()).length, 1);
});
test('plan from the stored plan record; swap a day and go back; custom exercises', async () => {
  const { t, store, events, bus } = setup();
  assert.equal(await t.plan('2026-02-10'), null);
  await store.create('trainingPlan', { json: JSON.stringify(PLAN), version: 1 }, { id: 'plan' });
  const p = await t.plan('2026-02-10');
  assert.equal(p.phase.n, 1); assert.equal(p.deload.label, 'Deload'); assert.equal(p.resolved.workouts.Monday[0].name, 'Back Squat');
  assert.equal((await t.plan('2026-03-02')).phase.n, 2);
  assert.equal(await t.dayFor('2026-09-30'), 'Wednesday');
  await t.swapDay('2026-09-30', 'Friday'); await t.swapDay('2026-10-01', '__rest');
  assert.equal(await t.dayFor('2026-09-30'), 'Friday'); assert.equal(await t.dayFor('2026-10-01'), '__rest');
  await t.swapDay('2026-09-30', null);
  assert.equal(await t.dayFor('2026-09-30'), 'Wednesday'); assert.equal(await t.dayFor('2026-10-01'), '__rest');
  await t.customExercise.save('Monday', { id: 'c1', name: 'Face Pull' }); await t.customExercise.save('Monday', { id: 'c2', name: 'Plank' });
  assert.deepEqual((await t.customExercise.list('Monday')).map((e) => e.id).sort(), ['c1', 'c2']);
  await t.customExercise.remove('Monday', 'c1');
  assert.deepEqual((await t.customExercise.list('Monday')).map((e) => e.id), ['c2']);
  await bus.idle(); assert.equal(events.filter((e) => e[0] === 'training.planChanged').length, 6);
});
test('recovery: weekly volume, back-to-back days, split and tonnage from stored sessions; overlap with planned moves', async () => {
  const { t, bus } = setup({ today: '2026-09-30' });
  const ses = (date, name, sets) => t.saveWorkout({ date, day: 'X', exercises: [{ id: name, name, sets }] });
  await ses('2026-09-29', 'Bench Press', [{ weight: 50, reps: 10 }]);
  await ses('2026-09-30', 'Bench Press', [{ weight: 50, reps: 10 }, { weight: 50, reps: 10 }]);
  await ses('2026-09-28', 'Leg Press', [{ weight: 100, reps: 10 }]);
  await bus.idle();
  const rc = await t.recovery();
  assert.deepEqual(rc.vol, { Chest: 1500, Legs: 1000 });
  assert.deepEqual(rc.backToBack, [{ from: '2026-09-29', to: '2026-09-30', groups: ['Chest'] }]);
  assert.deepEqual(rc.split, [{ group: 'Chest', sets: 3 }, { group: 'Legs', sets: 1 }]);
  assert.deepEqual(rc.tonnage, [{ week: '2026-09-27', kg: 2500 }]);
  assert.deepEqual(await t.overlap('2026-10-01', [{ id: 'a', name: 'Chest Fly' }, { id: 'b', name: 'Plank' }]), ['Chest']);   // chest was trained on 09-30
  assert.deepEqual(await t.overlap('2026-10-01', [{ id: 'b', name: 'Plank' }]), []);
});
test('streak from check-ins and sessions', async () => {
  const { t } = setup({ today: '2026-09-30' });
  for (const d of ['2026-09-28', '2026-09-29']) await t.saveWorkout({ date: d, day: 'X', exercises: [{ id: 'a', name: 'Squat', sets: [{ weight: 1, reps: 1 }] }] });
  assert.equal(await t.streak({ program: { startDate: '2026-01-01' } }), 2);       // today not done yet does not break it
  await t.saveWorkout({ date: '2026-09-30', day: 'X', exercises: [{ id: 'a', name: 'Squat', sets: [{ weight: 1, reps: 1 }] }] });
  assert.equal(await t.streak({ program: { startDate: '2026-01-01' } }), 3);
});
test('partner view: refused without a share, works with one, never writes', async () => {
  const server = createMemoryServer({ clock: () => 1000 });
  const bob = setup({ uid: 'bob', server });
  await bob.t.saveWorkout({ date: '2026-09-30', day: 'X', exercises: [{ id: 'a', name: 'Squat', sets: [{ weight: 80, reps: 5 }] }] });
  await settle();
  const none = setup({ uid: 'ann', server, permit: createPermit({ me: () => 'ann', partnerOf: () => 'bob', levelOf: () => 'none' }) });
  const prof = { program: { startDate: '2026-01-01' } };
  await assert.rejects(none.t.comparePartner({ partnerUid: 'bob', myProf: prof, partnerProf: prof }), /permission-denied|no read access/);
  const view = setup({ uid: 'ann', server, permit: createPermit({ me: () => 'ann', partnerOf: () => 'bob', levelOf: () => 'view' }) });
  await view.t.saveWorkout({ date: '2026-09-30', day: 'X', exercises: [{ id: 'a', name: 'Squat', sets: [{ weight: 100, reps: 5 }] }] });
  await view.t.saveWorkout({ date: '2026-09-30', day: 'X', exercises: [{ id: 'a', name: 'Squat', sets: [{ weight: 100, reps: 5 }] }] }); await settle();
  const c = await view.t.comparePartner({ partnerUid: 'bob', myProf: prof, partnerProf: prof, myName: 'A', partnerName: 'B' });
  assert.deepEqual([c.me.kgThisWeek, c.partner.kgThisWeek, c.bothTrainedToday, c.partner.name], [500, 400, true, 'B']);
  await assert.rejects(view.store.create('workouts', { date: 'x' }, { id: 'zz', owner: 'bob' }), /permission-denied|no write access/);   // view level cannot write
});
