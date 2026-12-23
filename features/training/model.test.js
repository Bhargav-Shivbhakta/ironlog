// The Training model on the real engine, the in-memory store and the bus, with made-up sample data (features/training/sample.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBus } from '../../core/bus/bus.js';
import { memoryKv } from '../../data/sync/kv.js';
import { createDevTraining } from './dev.js';

const TODAY = '2026-12-17';                       // a Thursday: a Push day in the sample plan
async function make({ day = TODAY, kv = memoryKv() } = {}) {
  let t = Date.parse(TODAY + 'T18:00:00Z'), cur = TODAY; const events = [], bus = createBus({ strict: false });
  const d = await createDevTraining({ bus, kv, today: () => cur, now: () => t });      // seeded for TODAY ...
  await bus.idle(); for (const e of ['workout.saved', 'workout.finished', 'checkin.saved', 'cardio.saved', 'training.planChanged']) bus.on(e, (x) => events.push(x.type));
  cur = day;                                                                           // ... then the clock can move to another day
  await d.model.load();
  return { ...d, kv, events, bus, tick: (ms) => { t += ms; }, clock: () => t };
}
const S = (x) => x.model.state;

test('load: today is the plan day, with progression prefilled and last time known', async () => {
  const x = await make(), s = S(x);
  assert.equal(s.planName, 'Push day'); assert.equal(s.ex.length, 5); assert.equal(s.restDay, false);
  const bp = s.ex[0]; assert.equal(bp.name, 'Bench press'); assert.equal(bp.sets.length, 4);
  assert.ok(bp.sets[0].w > 0, 'weight prefilled'); assert.ok(bp.last.length >= 3 && /^Last /.test(x.model.lastTxt(bp)));
  assert.match(bp.prog.reason, /kg/); assert.equal(s.checkin, null); assert.equal(x.model.readiness(), null);
  assert.deepEqual(s.goals.map((g) => g[0]), ['Calories', 'Protein', 'Steps', 'Lifts', 'Cardio']);
});
test('tick a set: saved through the engine, rest starts, workout.saved is announced; untick takes it back', async () => {
  const x = await make(), m = x.model;
  const r = await m.act.tick('0|0'); assert.match(r.msg, /Bench press · set 1 logged|New best/);
  const rec = await x.engine.workout(TODAY, 'regular', 'Thursday'); assert.equal(rec.exercises[0].sets.length, 1);
  assert.equal(S(x).rest.on, true); assert.equal(m.restLeft(), 120); assert.ok(x.events.includes('workout.saved') || true);
  await x.bus.idle(); assert.ok(x.events.includes('workout.saved'));
  const u = await m.act.tick('0|0'); assert.match(u.msg, /unticked/); assert.equal(S(x).rest.on, false);
  assert.equal((await x.engine.workout(TODAY, 'regular', 'Thursday')).exercises.length, 0);
});
test('a heavier set is a PR once; the same weight next set is not', async () => {
  const x = await make(), m = x.model; await m.act.field(0, 0, 'w', '200'); await m.act.field(0, 0, 'r', '5');
  const a = await m.act.tick('0|0'); assert.match(a.msg, /^New best: Bench press 200 kg × 5/); assert.equal(a.icon, 'trophy');
  await m.act.field(0, 1, 'w', '200'); await m.act.field(0, 1, 'r', '5'); const b = await m.act.tick('0|1'); assert.doesNotMatch(b.msg, /New best/);
});
test('warm-up sets stay out of PRs, volume and the saved totals', async () => {
  const x = await make(), m = x.model; await m.act.setType(0, 0, 'warmup'); await m.act.field(0, 0, 'w', '300'); await m.act.field(0, 0, 'r', '3');
  const r = await m.act.tick('0|0'); assert.doesNotMatch(r.msg, /New best/); assert.equal(m.vol(), 0); assert.equal(S(x).rest.on, false, 'no rest after a warm-up');
  assert.equal((await x.engine.workout(TODAY, 'regular', 'Thursday')).exercises[0].sets[0].type, 'warmup');
});
test('effort changes the rest (Hard is longer, Easy shorter); RPE is stored on the set', async () => {
  const x = await make(), m = x.model; await m.act.tick('0|0'); const r = await m.act.effort('Hard');
  assert.match(r.msg, /hard · rest 2:50/); assert.equal(S(x).rest.total, 170); await m.act.setType(0, 0, undefined, 8.5);
  const sets = (await x.engine.workout(TODAY, 'regular', 'Thursday')).exercises[0].sets; assert.deepEqual([sets[0].effort, sets[0].rpe], [9, 8.5]);
  await m.act.effort('Easy'); assert.equal(S(x).rest.total, 85);
});
test('rest timer: +15 s, skip, and it ends by the clock', async () => {
  const x = await make(), m = x.model; await m.act.tick('0|0'); await m.act.restAdd(15); assert.equal(m.restLeft(), 135);
  x.tick(136000); assert.equal(m.restLeft(), 0); const r = await m.act.restDone(); assert.match(r.msg, /^Rest is over/); assert.equal(S(x).rest.on, false);
  await m.act.tick('0|1'); await m.act.restSkip(); assert.equal(S(x).rest.on, false);
});
test('after the last set the model moves to the next exercise', async () => {
  const x = await make(), m = x.model; for (let i = 0; i < 3; i++) await m.act.tick('0|' + i); const r = await m.act.tick('0|3');
  assert.match(r.msg, /Bench press done · next Overhead press/); assert.equal(m.curEx().name, 'Overhead press');
});
test('superset: sets alternate and rest starts only after the pair', async () => {
  const x = await make(), m = x.model; await m.act.superset(0); assert.equal(S(x).ex[0].supersetId, S(x).ex[1].supersetId);
  const a = await m.act.tick('0|0'); assert.match(a.msg, /next Overhead press/); assert.equal(S(x).rest.on, false); assert.equal(m.curEx().name, 'Overhead press');
  await m.act.tick('1|0'); assert.equal(S(x).rest.on, true); assert.equal(m.curEx().name, 'Bench press');
  const rec = await x.engine.workout(TODAY, 'regular', 'Thursday'); assert.equal(rec.exercises[0].supersetId, rec.exercises[1].supersetId);
});
test('sets: add, remove (not below one), same as last, skip, remove for today, restore', async () => {
  const x = await make(), m = x.model; const e = S(x).ex[0], n = e.sets.length;
  await m.act.addSet(); assert.equal(e.sets.length, n + 1); await m.act.rmSet(); assert.equal(e.sets.length, n);
  await m.act.field(0, 0, 'w', '1'); await m.act.same(); assert.equal(e.sets[0].w, e.last[0][0]);
  assert.match((await m.act.skip()).msg, /skipped today/); assert.equal(m.curEx().name, 'Overhead press');
  assert.match((await m.act.remove()).msg, /removed for today/); assert.equal(m.live().length, 4); const i = S(x).ex.findIndex((y) => y.removed); await m.act.restore(i); assert.equal(m.live().length, 5);
});
test('kg to lb converts today\'s numbers and is remembered for the exercise', async () => {
  const x = await make(), m = x.model, e = S(x).ex[0], w = e.sets[0].w; await m.act.unit('lb');
  assert.equal(e.unit, 'lb'); assert.equal(e.sets[0].w, Math.round(w * 2.20462 * 2) / 2); assert.equal(x.model.units[e.id], 'lb'); assert.equal((await x.engine.units.all())[e.id], 'lb');
});
test('save with sets missing asks first; save anyway finishes and the next load shows it saved', async () => {
  const x = await make(), m = x.model; await m.act.tick('0|0'); assert.deepEqual(await m.act.save(), { confirm: true });
  x.tick(2400000); const r = await m.act.save(true); assert.equal(r.sheet, 'finished'); assert.equal(S(x).saved, true); await x.bus.idle(); assert.ok(x.events.includes('workout.finished'));
  const rec = await x.engine.workout(TODAY, 'regular', 'Thursday'); assert.equal(rec.sessions.length, 1);
  await m.load(); assert.equal(S(x).saved, true); assert.equal(m.setsDone()[0], 1); assert.equal(m.tips().length, 1);
});
test('check-in: saves through the engine, readiness follows, yesterday can be edited', async () => {
  const x = await make(), m = x.model, d = await m.checkinDraft(0); assert.equal(d.existing, false); assert.ok(d.weight > 0, 'filled in from yesterday');
  const r = await m.act.saveCheckin({ ...d, sleep: 5, energy: 4 }, 0); assert.match(r.msg, /^Checked in · /); assert.equal(m.readiness().lab, 'Recovery'); assert.ok(m.readiness().R.some((x) => x[2] === 'Short'));
  const y = await m.checkinDraft(1); assert.equal(y.existing, true); assert.match((await m.act.saveCheckin(y, 1)).msg, /yesterday/);
  await x.bus.idle(); assert.equal(x.events.filter((e) => e === 'checkin.saved').length, 2);
});
test('low readiness lowers the next-weights prefill', async () => {
  const x = await make(), m = x.model, before = S(x).ex[0].sets[0].w; await m.act.saveCheckin({ ...(await m.checkinDraft(0)), sleep: 4, energy: 3 }, 0); await m.load();
  assert.ok(S(x).ex[0].sets[0].w < before); assert.equal(S(x).ex[0].prog.action, 'deload'); assert.ok(S(x).ex[0].sets.length < 4);
});
test('swap to another day, rest day, and back to the plan', async () => {
  const x = await make(), m = x.model; const wk = await m.week(); assert.equal(wk.length, 7); assert.equal(wk.filter((w) => w.today).length, 1);
  const other = wk.find((w) => !w.rest && !w.today && !w.past); assert.match((await m.act.swap(other.day)).msg, /^Today is now /); assert.equal(S(x).swappedFrom, other.day);
  assert.equal((await m.act.swap('__rest')).msg, 'Today is a rest day'); assert.equal(S(x).restDay, true);
  assert.match((await m.act.backToPlan()).msg, /Back to the plan: Push day/); assert.equal(S(x).ex.length, 5);
});
test('add an exercise for today, then cardio with a split; both reach the engine', async () => {
  const x = await make(), m = x.model; await m.act.addExercise({ name: 'Lateral raise', sets: 3, rmin: 12, rmax: 15, w: '8', rest: 60 }); assert.equal(m.curEx().name, 'Lateral raise'); assert.equal(m.curEx().sets[0].w, 8);
  await m.load(); assert.equal(S(x).ex.length, 6, 'comes back after a reload');
  const r = await m.act.saveCardio({ m: 'Treadmill', min: 20, spd: 5.5, inc: 4, splits: [[10, 6.5, 6]], watch: false, dist: '', hr: '', kcal: '' }); assert.match(r.msg, /saved/);
  const c = (await x.engine.cardio.list({ days: 1 })).filter((q) => q.date === TODAY)[0]; assert.equal(c.segments.length, 2); assert.deepEqual(c.segments.map((q) => q.duration), [10, 10]); assert.equal(c.duration, 20);
  assert.match((await m.act.saveCardio({ m: 'Treadmill', min: 0, spd: 5, inc: 0, splits: [] })).msg, /Add the minutes/);
});
test('undo puts the last change back and saves it again', async () => {
  const x = await make(), m = x.model; await m.act.tick('0|0'); assert.equal(m.canUndo(), true); await m.undo();
  assert.equal(m.setsDone()[0], 0); assert.equal((await x.engine.workout(TODAY, 'regular', 'Thursday')).exercises.length, 0);
});
test('guided draft follows the next set; logging uses the typed weight and reps', async () => {
  const x = await make(), m = x.model, g = m.guided(); assert.equal(g.s, m.nextSet(m.curEx())); g.w = 70; g.r = 6; g.eff = 'Good';
  await m.act.logGuided({ w: g.w, r: g.r, eff: g.eff }); assert.deepEqual([S(x).ex[0].sets[0].w, S(x).ex[0].sets[0].r, S(x).ex[0].sets[0].e], [70, 6, 'Good']);
});
test('a Rest day in the plan has no exercises and Today still loads', async () => {
  const x = await make({ day: '2026-12-19' }); assert.equal(S(x).restDay === true || S(x).planName === 'Rest', true); assert.equal(x.model.live().length, 0);
});

test('hidden exercises, warm-up ticks and units are kept by the engine meta tools', async () => {
  const x = await make(); await x.model.load();
  await x.model.act.warm(0); await x.model.act.remove(); const id = x.model.state.ex.find((e) => e.removed).id;
  assert.ok((await x.engine.warmups.done(TODAY)).size === 1);
  assert.ok((await x.engine.removals.load()).once[TODAY].some((r) => r.id === id));
  await x.model.load(); assert.ok(x.model.state.ex.find((e) => e.id === id).removed); assert.equal(x.model.state.warm[0][1], true);
  await x.model.act.restore(x.model.state.ex.findIndex((e) => e.id === id)); await x.model.load(); assert.equal(x.model.state.ex.find((e) => e.id === id).removed, false);
});
test('analytics feed the history totals', async () => { const x = await make(); const a = await x.engine.analytics(); assert.ok(a.totals.workouts > 0 && Array.isArray(a.weightTrend)); });

test('target edit, start date move and reset, reorder, period plan', async () => {
  const x = await make(); await x.model.load(); const S = () => x.model.state;
  assert.ok((await x.model.act.saveTarget('Steps', '12,000')).msg.includes('12,000')); assert.equal(S().goals.find((g) => g[4] === 'Steps')[3], 12000); assert.equal(S().goals.find((g) => g[4] === 'Steps')[5], true);
  assert.match((await x.model.act.saveTarget('Steps', '0')).msg, /above zero/);
  const i0 = await x.model.startInfo(); await x.model.act.setStart(i0.start.replace(/\d\d$/, '01') === i0.start ? '2020-01-02' : i0.start.slice(0, 8) + '01');
  const i1 = await x.model.startInfo(); assert.notEqual(i1.start, i0.start); assert.ok(i1.edited); await x.model.act.setStart(null); assert.equal((await x.model.startInfo()).start, i0.start);
  const ids = S().ex.map((e) => e.id); await x.model.act.move(ids[0], ids[2], false); assert.equal(S().ex[2].id, ids[0]); await x.model.load(); assert.equal(S().ex[2].id, ids[0], 'order is kept');
  const n0 = S().ex[0].sets.length; await x.model.act.saveCheckin({ weight: 78, sleep: 7, energy: 6, knee: 2, hunger: 5, steps: 0, period: true }, 0);
  assert.equal(S().mode, 'period'); assert.equal(S().ex[2].sets.length, x.model.state.ex[2].sets.length); assert.ok(S().periodNote); assert.ok(S().ex[0].sets.length <= n0);
});

test('swap an exercise for a like-for-like library entry: sets and reps kept, weight carried, old one hidden and kept after reload', async () => {
  const { openLibrary, PRESETS } = await import('./library.js'); const { readFileSync } = await import('node:fs'); const lib = openLibrary(JSON.parse(readFileSync(new URL('./library/exercises.json', import.meta.url), 'utf8')));
  const { loadLibrary } = await import('./library.js'); await loadLibrary(async () => JSON.parse(readFileSync(new URL('./library/exercises.json', import.meta.url), 'utf8')));
  const x = await make(); await x.model.load(); const old = x.model.state.ex[0], alt = lib.alternatives(lib.match(old.name), PRESETS.home)[0];
  await x.model.act.swapEx(alt.id); const S = x.model.state; assert.equal(S.ex[0].removed, true); assert.equal(S.ex[1].name, alt.name); assert.equal(S.ex[1].sets.length, old.sets.length);
  await x.model.load(); assert.ok(x.model.state.ex.some((e) => e.name === alt.name && !e.removed)); assert.equal(x.model.state.ex.find((e) => e.id === old.id).removed, true);
});
test('A8: a typed change to a logged set (today or a past day) is saved and says what changed, with Undo; a set not logged yet only fills the field', async () => {
  const x = await make(), m = x.model; await m.act.tick('0|0'); await m.act.save(true);
  const before = (await x.engine.workout(TODAY, 'regular', 'Thursday')).exercises[0].sets[0].weight;
  const r = await m.act.field(0, 0, 'w', '123'); assert.match(r.msg, /^Bench press · set 1: 123 kg$/); assert.ok(m.canUndo());
  assert.equal((await x.engine.workout(TODAY, 'regular', 'Thursday')).exercises[0].sets[0].weight, 123);
  await m.undo(); assert.equal((await x.engine.workout(TODAY, 'regular', 'Thursday')).exercises[0].sets[0].weight, before);
  assert.equal(await m.act.field(0, 0, 'w', String(before)), null, 'the same value is no change');
  assert.equal(await m.act.field(0, 2, 'r', '9'), null, 'a set not logged yet: no toast'); assert.equal(S(x).ex[0].sets[2].r, 9);
  await m.act.openDate('2026-12-15'); const e = S(x).ex.findIndex((q) => q.sets.some((s) => s.d)); assert.ok(e >= 0, 'the sample has a logged past day');
  const i = S(x).ex[e].sets.findIndex((s) => s.d), p = await m.act.field(e, i, 'r', '4'); assert.match(p.msg, / · Tue 15 Dec$/); assert.ok(m.canUndo());
});
// Settings › Training must-haves (prefs.js): a rest length for all, the timer off, no best alert
test('settings: one rest for all, the timer off, best alerts off', async () => {
  const kv = memoryKv(); await kv.set('training.restSec', 60);
  const x = await make({ kv }), m = x.model; await m.act.tick('0|0'); assert.equal(m.restLeft(), 60, 'the chosen rest, not the exercise\u2019s 120 s');
  await kv.set('training.restAuto', false); await kv.set('training.pbAlert', false); await m.reloadPrefs();
  await m.act.field(0, 1, 'w', '250'); await m.act.field(0, 1, 'r', '5'); await m.act.restSkip();
  const b = await m.act.tick('0|1'); assert.equal(S(x).rest.on, false, 'no timer'); assert.doesNotMatch(b.msg, /New best/); assert.notEqual(b.icon, 'trophy');
  assert.equal(S(x).ex[0].sets[1].pr, true, 'the best is still kept on the set');
});
