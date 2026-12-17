import test from 'node:test';
import assert from 'node:assert/strict';
import { liftsOf, e1rmInput, muscleInput, legsInput, planInput, sleepInput, weighInsInput, proteinInput, waterInput, energyInput, goalInput, sessionsInput } from '../adapters/body.js';
import { createStandard } from '../index.js';

const TODAY = '2026-12-17';
const W = (date, ex) => ({ id: date, date, deleted: false, exercises: ex });
const sq = (w, r = 5, extra = {}) => ({ name: 'Back Squat', unit: 'kg', sets: [{ weight: 40, reps: 10, type: 'warmup' }, { weight: w, reps: r, ...extra }] });
const workouts = [W('2026-11-30', { a: sq(100), b: { name: 'Bench Press', unit: 'kg', sets: [{ weight: 60, reps: 8 }] } }), W('2026-12-07', { a: sq(105) }), W('2026-12-14', { a: sq(110) }), W('2026-12-16', { l: { name: 'Leg Press', unit: 'kg', sets: [{ weight: 200, reps: 10 }] } })];

test('liftsOf turns the record map into the Training engine shape', () => { const l = liftsOf(workouts); assert.equal(l[0].exercises[0].id, 'a'); assert.equal(l.length, 4); });
test('e1rm: picks the squat, leaves warm-ups out, one best value per week, uses the Training engine formula', () => {
  const e = e1rmInput(liftsOf(workouts), TODAY); assert.equal(e.lift, 'back squat'); assert.equal(e.sessions, 3); assert.equal(e.weekly.length, 3);
  assert.ok(e.weekly[0].value < e.weekly[2].value); assert.equal(e1rmInput([], TODAY), null);
});
test('muscles and legs: groups come from the Training engine; the six main groups are always there', () => {
  const m = muscleInput(liftsOf(workouts), TODAY); assert.deepEqual(Object.keys(m.days).sort(), ['arms', 'back', 'chest', 'core', 'legs', 'shoulders']); assert.ok(m.list.some((x) => x.muscle === 'Legs' && x.week > 0));
  const l = legsInput(liftsOf(workouts), TODAY); assert.equal(l.last48, 2000); assert.ok(l.usual > 0);
});
test('plan: planned days from the plan record, done from workouts, today is still to come', () => {
  const plan = { week: { Monday: { status: 'Train' }, Wednesday: { status: 'Train' }, Thursday: { status: 'Train' }, Tuesday: { status: 'Rest' } } };
  const p = planInput(plan, workouts, TODAY, 4).weeks, cur = p[p.length - 1];
  assert.equal(cur.label, 'This week'); assert.equal(cur.due, 2); assert.equal(cur.toCome, 1); assert.equal(cur.done, 2); assert.equal(planInput(null, workouts, TODAY), null);
});
test('sleep, weigh-ins, sessions and protein come from checkins and diary records', () => {
  assert.deepEqual(sleepInput([{ date: '2026-12-16', sleep: 7 }, { date: '2026-12-15' }]).nights, [{ date: '2026-12-16', hours: 7 }]);
  assert.deepEqual(weighInsInput([{ date: '2026-12-16', weightKg: 70.5 }, { date: '2026-12-15', weight: 70.7 }]).map((w) => w.weight), [70.7, 70.5]);
  assert.equal(sessionsInput(liftsOf(workouts))[0].volume, 500 + 480);   // 100 x 5 squat plus 60 x 8 bench; the warm-up set is left out
  const diary = [11, 12, 13, 14, 15].map((d) => ({ date: '2026-12-' + d, status: 'eaten', nutrition: { calories: 500, protein: 40 } })).concat([{ date: '2026-12-12', status: 'skipped', nutrition: { protein: 99 } }]);
  const p = proteinInput(diary, [{ id: 'targets', protein: 120 }], TODAY); assert.equal(p.target, 120); assert.equal(p.days.length, 5); assert.equal(p.days[2].g, 40);
});
test('water: totals the sips of finished days; energy and goal pass through', () => {
  const w = waterInput([{ date: '2026-12-16', goalMl: 2500, sips: [{ ml: 1000 }, { ml: 1600 }] }, { date: TODAY, sips: [{ ml: 100 }] }], TODAY); assert.deepEqual(w.days, [{ date: '2026-12-16', ml: 2600, goalMl: 2500 }]);
  const e = energyInput({ used: 2000, eaten: 1500 }, [{ date: TODAY, status: 'eaten', nutrition: { calories: 700 } }, { date: TODAY, nutrition: { calories: 800 } }], TODAY, { nextMeal: 'dinner' }); assert.equal(e.meals, 2); assert.equal(e.nextMeal, 'dinner');
  assert.deepEqual(goalInput([{ id: 'setup', goalWeightKg: 68 }], [{ date: 'x', weight: 71.4 }]), { goalKg: 68, startKg: 71.4 });
});
test('end to end: records in, a Training card out', () => {
  const lifts = liftsOf(workouts), data = { e1rm: e1rmInput(lifts, TODAY) }; data.e1rm.sessions = 4; data.e1rm.weekly.push({ key: '2026-12-07', value: 1 }); data.e1rm.weekly = data.e1rm.weekly.slice(0, 3);
  const c = createStandard().run(data, { today: TODAY }).find((r) => r.id === 'T1'); assert.ok(c.needs || c.headline);
});
