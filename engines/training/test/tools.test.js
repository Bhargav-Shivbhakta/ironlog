// The tools on the real store: progress, energy, history delete/undo/trash/restore, edits, CSV round trip and imports, backup round trip, drafts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { memoryKv } from '../../../data/sync/kv.js';
import { createTraining } from '../engine.js';
import { parseCsv, importWorkouts, detectFormat, toCsv, csvCell } from '../csv.js';

const tick = () => new Promise((r) => setTimeout(r, 0));
const settle = async () => { for (let i = 0; i < 5; i++) await tick(); };
function setup({ today = '2026-06-15', clock = { t: Date.parse('2026-06-15T12:00:00Z') } } = {}) {
  const server = createMemoryServer({ clock: () => clock.t }), bus = createBus({ now: () => 1 }), backend = createMemoryBackend({ server, clock: () => clock.t });
  let n = 0; const store = createStore({ backend, bus, ids: () => `r${++n}` }); store.plug({ session: () => ({ uid: 'ann', hid: 'h' }) });
  const events = []; for (const t of ['backup.exported', 'backup.imported', 'body.statsChanged', 'training.planChanged']) bus.on(t, (e) => events.push([e.type, e.data]));
  const kv = memoryKv(), t = createTraining({ store, bus, today: () => today, now: () => clock.t, kv, profileId: 'me', startWeight: 80 });
  return { t, store, bus, events, kv, clock, server };
}
const save = (t, date, sets = [{ weight: 100, reps: 5 }], name = 'Back Squat', day = 'Monday') => t.saveWorkout({ date, day, exercises: [{ id: 'sq', name, sets }] });

test('progress: medals, one-time new tier, heatmap, session chart', async () => {
  const { t, kv } = setup();
  for (let i = 0; i < 10; i++) await save(t, `2026-06-${String(i + 1).padStart(2, '0')}`);
  await t.finishWorkout({ date: '2026-06-01', day: 'Monday', mode: 'regular', startedAt: Date.parse('2026-06-15T11:00:00Z') });
  const p = await t.progress();
  assert.equal(p.medals.cats.find((c) => c.key === 'workouts').tier, 'bronze');
  assert.equal(p.shelf.items.find((i) => i.key === 'workouts').isNew, true);
  assert.equal((await t.progress()).shelf.items.find((i) => i.key === 'workouts').isNew, false);   // flagged once
  assert.equal(p.heatmap.activeDays, 10); assert.equal(p.sessions.chip, 'Avg 60 min · 1 session');
  assert.deepEqual(await kv.get('ironlog-gym-medals-seen-v1'), (await t.progress()).shelf.seenNow);
});
test('energy ring and steps from stored body stats, check-in, cardio and session time', async () => {
  const { t, events, bus } = setup();
  assert.equal((await t.energy()).label, 'Add body stats');
  await t.saveBodyStats({ heightCm: 180, birthdate: '1990-01-01', sex: 'male', activityLevel: 'desk' }); await bus.idle();
  assert.deepEqual(events.at(-1), ['body.statsChanged', {}]);
  await t.saveCheckin('2026-06-15', { weight: '80', steps: '9000' }, { habits: [], waterTarget: 2 });
  await t.cardio.save({ date: '2026-06-15', machine: 'Treadmill walk', duration: 30, speed: 4.5 });
  const e = await t.energy({ intake: 2000 });
  // age 36, BMR = 800 + 1125 - 180 + 5 = 1750, baseline 1750 x 1.2 = 2100, cardio walking 4.5 = 6 METs: 5 x 80 x 0.5 x .95 = 190 active
  assert.deepEqual([e.bmr, e.neat, e.exerciseActive, e.burned, e.net, e.steps], [1750, 2100, 190, 2290, -290, 9000]);
  const s = await t.steps('2026-06-15', 9000); assert.equal(s.cardioSteps, 4752); assert.equal(s.remaining, 4248);
});
test('history delete with undo, week delete, recently deleted, restore, purge', async () => {
  const { t, clock } = setup();
  await save(t, '2026-06-10'); await save(t, '2026-06-11'); await t.saveCheckin('2026-06-10', { weight: '80' }, { habits: [], waterTarget: 2 });
  await t.cardio.save({ date: '2026-06-10', machine: 'Bike', duration: 20 }); await t.cardio.save({ date: '2026-06-10', machine: 'Row', duration: 10 });
  const del = await t.history.deleteRows('lift', ['2026-06-10:regular:Monday']);
  assert.match(del.msg, /Delete the Monday workout on 2026-06-10\? \(1 exercise, 1 set\)/); assert.equal(del.toast, 'Workout deleted');
  assert.equal((await t.history.rows('lift')).length, 1);
  assert.equal(await t.history.undo(), true); assert.equal((await t.history.rows('lift')).length, 2); assert.equal(await t.history.undo(), false);
  // one session of a day with two
  const rows = await t.history.rows('cardio'); assert.equal(rows.length, 2);
  await t.history.deleteRows('cardio', [rows[0].rowId]); assert.deepEqual((await t.history.rows('cardio')).map((r) => r.e.machine), ['Bike']);
  await t.history.undo(); assert.equal((await t.history.rows('cardio')).length, 2);
  clock.t += 8000; assert.equal(await t.history.undo(), false);
  // the undo window is 7 s
  await t.history.deleteRows('daily', ['2026-06-10']); clock.t += 8000; assert.equal(await t.history.undo(), false);
  // bin
  let bin = await t.history.trash(); assert.equal(bin.length, 1); assert.equal(bin[0].label, 'Daily log · 2026-06-10'); assert.equal(bin[0].ago, 'just now');
  await t.history.restore(bin[0].item.id); assert.equal((await t.history.rows('daily')).length, 1); assert.equal((await t.history.trash()).length, 0);
  const wk = await t.history.deleteWeek('2026-06-08'); assert.match(wk.toast, /Week of 2026-06-08 deleted \(4 records\)/);
  assert.equal((await t.history.rows('lift')).length, 0); bin = await t.history.trash(); assert.equal(bin.length, 5);
  await t.history.purge(bin[0].item.id); assert.equal((await t.history.trash()).length, 4); await t.history.purgeAll(); assert.equal((await t.history.trash()).length, 0);
  clock.t += 31 * 86400000; assert.equal((await t.history.rows('lift')).length, 0);
});
test('bin keeps 30 days and the newest 50', async () => {
  const { t, clock } = setup();
  for (let i = 0; i < 3; i++) await save(t, `2026-06-0${i + 1}`);
  await t.history.deleteRows('lift', ['2026-06-01:regular:Monday']); clock.t += 29 * 86400000;
  await t.history.deleteRows('lift', ['2026-06-02:regular:Monday']);
  assert.equal((await t.history.trash()).length, 2); clock.t += 2 * 86400000;
  assert.deepEqual((await t.history.trash()).map((b) => b.label.split(' · ')[1]), ['2026-06-02']);
});
test('edits: workout set changed, blank row dropped, half row refused; daily and cardio edit', async () => {
  const { t } = setup();
  await save(t, '2026-06-10', [{ weight: 100, reps: 5 }, { weight: 90, reps: 6 }]); await t.saveCheckin('2026-06-10', { weight: '80', water: '1' }, { habits: [{ key: 'workout' }], waterTarget: 2 });
  assert.equal((await t.history.editLift('2026-06-10:regular:Monday', [[{ set: 0, w: '102.5', r: '5' }, { set: 1, w: '', r: '' }]])).toast, 'Workout updated');
  assert.deepEqual((await t.workout('2026-06-10', 'regular', 'Monday')).exercises[0].sets.map((s) => [s.weight, s.reps]), [[102.5, 5]]);
  assert.match(await t.history.editLift('2026-06-10:regular:Monday', [[{ set: 0, w: '100', r: '' }]]), /needs both weight and reps/);
  assert.match(await t.history.editLift('2026-06-10:regular:Monday', [[{ set: 0, w: '', r: '' }]]), /no sets/);
  await t.history.editDaily('2026-06-10', { weight: '79', waist: '', steps: '', sleep: '', water: '2.5', notes: 'x' }, { habits: [{ key: 'workout' }], waterTarget: 2 });
  const d = await t.checkin('2026-06-10'); assert.deepEqual([d.weight, d.water, d.notes, d.adherence], [79, 2.5, 'x', 50]);
  await t.cardio.save({ date: '2026-06-10', machine: 'Bike', duration: 20 });
  const row = (await t.history.rows('cardio'))[0];
  assert.match(await t.history.editCardio(row.rowId, { machine: '  ' }), /Machine name is required/);
  await t.history.editCardio(row.rowId, { machine: 'Spin', duration: '25', speed: '', incline: '', notes: '' });
  assert.deepEqual((await t.history.rows('cardio')).map((r) => [r.e.machine, r.e.duration]), [['Spin', 25]]);
});
test('CSV: export then import round trip; Strong and Hevy files; hostile cells', async () => {
  const { t, events, bus } = setup();
  await save(t, '2026-06-10', [{ weight: 100, reps: 5, effort: 6 }, { weight: 90, reps: 6 }]);
  const out = await t.history.exportCsv('lift'); assert.equal(out.filename, 'gym-me-workouts-2026-06-15.csv'); assert.equal(out.count, 2);
  assert.ok(out.csv.startsWith('﻿date,day,mode,exercise,set,weight,unit,reps,effort,session_min\r\n2026-06-10,Monday,regular,Back Squat,1,100,kg,5,6,'));
  const b = setup(); const r = await b.t.history.importCsv(out.csv, b.t.saveWorkout); assert.deepEqual(r, { format: 'own', workouts: 1 });
  assert.deepEqual((await b.t.workout('2026-06-10', 'regular', 'Monday')).exercises[0].sets.map((s) => [s.weight, s.reps, s.effort ?? null]), [[100, 5, 6], [90, 6, null]]);
  assert.equal(await t.history.exportCsv('cardio'), null);
  const strong = 'Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE\n2026-06-01 10:00:00,Legs,1h,Squat (Barbell),1,60,10,0,0,,,8\n2026-06-01 10:00:00,Legs,1h,Squat (Barbell),2,80,5,0,0,,,\n2026-06-01 10:00:00,Legs,1h,"Leg Press, Wide",1,120,12,0,0,,,';
  const s = importWorkouts(strong); assert.equal(s.format, 'strong'); assert.deepEqual(s.records[0].exercises.map((e) => [e.name, e.sets.length]), [['Squat (Barbell)', 2], ['Leg Press, Wide', 1]]); assert.equal(s.records[0].exercises[0].sets[0].rpe, 8);
  const hevy = 'title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_kg,reps,distance_km,duration_seconds,rpe\nPush,"2026-06-02T09:00:00Z",,,Bench Press,,,0,warmup,40,10,,,\nPush,"2026-06-02T09:00:00Z",,,Bench Press,,,1,normal,80,5,,,9';
  const h = importWorkouts(hevy); assert.equal(h.format, 'hevy'); assert.deepEqual(h.records[0].exercises[0].sets, [{ weight: 40, reps: 10, type: 'warmup' }, { weight: 80, reps: 5, rpe: 9 }]);
  assert.deepEqual(importWorkouts('a,b\n1,2'), { error: 'unknown format' }); assert.deepEqual(importWorkouts(''), { error: 'empty' });
  assert.deepEqual(parseCsv('a,"b ""q"", c"\r\n\'=1+1,x\r\n'), [['a', 'b "q", c'], ['=1+1', 'x']]);
  assert.equal(csvCell('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"'); assert.equal(detectFormat(['Foo']), null);
  await bus.idle(); assert.ok(events.some((e) => e[0] === 'backup.exported'));
});
test('backup: export then restore into a fresh person (old file format), bad files, cancel', async () => {
  const a = setup();
  await save(a.t, '2026-06-10'); await a.t.saveCheckin('2026-06-10', { weight: '80' }, { habits: [], waterTarget: 2 }); await a.t.cardio.save({ date: '2026-06-10', machine: 'Bike', duration: 20 });
  await a.t.customExercise.save('Monday', { id: 'c1', name: 'Face Pull' }); await a.t.swapDay('2026-06-20', 'Friday');
  const file = await a.t.exportBackup(); const payload = JSON.parse(file.text);
  assert.equal(payload.app, 'IronLog Gym'); assert.deepEqual(Object.keys(payload.profiles.me), ['dailyLogs', 'workoutLogs', 'cardioLogs', 'meta']); assert.equal(file.count, 5); assert.deepEqual(payload.profiles.me.meta, { customExercises: { byDay: { Monday: [{ id: 'c1', name: 'Face Pull' }] } }, workoutOverrides: { map: { '2026-06-20': 'Friday' } } }); assert.equal(file.filename, 'gym-backup-2026-06-15.json');
  assert.deepEqual(payload.profiles.me.cardioLogs['2026-06-10'].entries.map((e) => e.machine), ['Bike']);
  const b = setup(); let asked;
  assert.equal(await b.t.importBackup(file.text, (m) => { asked = m; return true; }), 5); assert.match(asked, /Restore 5 records \(me: 5\)/); assert.equal(await b.t.dayFor('2026-06-20'), 'Friday');
  assert.equal((await b.t.workout('2026-06-10', 'regular', 'Monday')).exercises[0].sets[0].weight, 100); assert.equal((await b.t.history.rows('cardio')).length, 1);
  assert.equal((await b.t.customExercise.list('Monday')).length, 1);
  const c = setup(); assert.equal(await c.t.importBackup(file.text, () => false), 0);
  await assert.rejects(c.t.importBackup('nope'), /invalid/); await assert.rejects(c.t.importBackup(JSON.stringify({ app: 'IronLog Gym', profiles: {} })), /empty/);
});
test('drafts, live session and rest timers are on the tools through the device store', async () => {
  const { t } = setup();
  await t.drafts.save('me', '2026-06-15', 'Monday', 'regular', [{ id: 'sq', sets: [{ weight: '60' }] }], 5);
  assert.equal((await t.drafts.load('me', '2026-06-15', 'Monday', 'regular')).exercises[0].sets[0].weight, '60');
  await t.live.write({ date: '2026-06-15' }); assert.deepEqual(await t.live.read(), { date: '2026-06-15' });
  await t.rests.save('sq', 9e15, 60); assert.deepEqual(Object.keys(await t.rests.restore(1)), ['sq']);
});
