// Setup answers -> targets. Every expected number below is worked out by hand in the comment next to it (made-up people).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeTargets, ageOf, restingEnergy, activityFactor } from '../targets.js';
import { bmiOf, calorieFloor, lowestGoalKg, paceLimits, choosePace, proteinGPerKg, proteinNeedsAck } from '../limits.js';
import { goalDateRange, rangeLabel } from '../goal-date.js';
import { RULES } from '../config.js';

const T = '2026-12-17', A = { birthYear: 1996, heightCm: 175, weightKg: 80, sex: 'male', goal: 'lose', goalWeightKg: 74, paceKgWeek: 0.5, activity: 'active', proteinRule: 'active' };

test('resting energy: Mifflin-St Jeor, three sex terms, rounded', () => {
  assert.equal(restingEnergy('male', 80, 175, 30), 1749);       // 800 + 1093.75 - 150 + 5 = 1748.75
  assert.equal(restingEnergy('female', 60, 165, 40), 1270);     // 600 + 1031.25 - 200 - 161 = 1270.25
  assert.equal(restingEnergy('other', 70, 170, 35), 1510);      // 700 + 1062.5 - 175 - 78 = 1509.5, rounds up
  assert.equal(restingEnergy('whatever', 70, 170, 35), 1510);   // anything else is "prefer not to say"
});
test('age: from the birth year (the app keeps only the year) or a full birthdate; the activity factors', () => {
  assert.equal(ageOf({ birthYear: 1996 }, T), 30); assert.equal(ageOf({ birthdate: '1996-12-18' }, T), 29); assert.equal(ageOf({ birthdate: '1996-12-17' }, T), 30); assert.equal(ageOf({}, T), null);
  assert.deepEqual(['sitting', 'feet', 'active', 'veryActive'].map(activityFactor), [1.2, 1.375, 1.55, 1.725]); assert.equal(activityFactor('nope'), 1.375); assert.equal(activityFactor(1.3), 1.3);
});
test('the approved mockup, recommended pace: 2,711 burn, 550 off, 2,161 kcal, 112 g protein, 60 g fat, 293 g carbs, late Feb to early Apr', () => {
  const r = computeTargets(A, T);
  assert.equal(r.mode, 'targets');
  assert.deepEqual([r.bmr, r.factor, r.burn, r.offset, r.kcal, r.floor], [1749, 1.55, 2711, 550, 2161, 1749]);   // burn 1749 x 1.55 = 2710.95; 0.5 x 1100 = 550
  assert.deepEqual([r.protein, r.fat, r.carbs], [112, 60, 293]);   // 1.4 x 80; 2161 x .25 / 9 = 60.03; (2161 - 448 - 540) / 4 = 293.25
  assert.deepEqual(r.dateRange, { atGoal: false, weeks: 12, from: '2027-02-22', to: '2027-04-09' });   // 6 kg / 0.5 = 12 weeks; 12 x .8 x 7 = 67 days; 12 x 1.35 x 7 = 113 days
  assert.equal(rangeLabel(r.dateRange), 'Around late February to early April 2027');
  assert.deepEqual([r.limits.recommendedMax, r.limits.fasterMax, r.limits.fasterOffered], [0.6, 0.8, true]);   // 0.75% and 1% of 80 kg
  assert.deepEqual(r.needs, []); assert.equal(r.fasterOn, false);
});
test('the approved mockup, faster pace confirmed: 1,831 kcal, 51 g fat, 231 g carbs; unconfirmed it stays at the recommended 0.6', () => {
  const f = computeTargets({ ...A, paceKgWeek: 0.8, fasterConfirmed: true }, T);
  assert.deepEqual([f.offset, f.kcal, f.fat, f.carbs, f.fasterOn], [880, 1831, 51, 231, true]);   // 0.8 x 1100 = 880; 2711 - 880; 1831 x .25 / 9 = 50.9; (1831 - 448 - 459) / 4 = 231
  assert.equal(rangeLabel(f.dateRange), 'Around late January to late February 2027');             // 7.5 weeks: 42 and 71 days
  const u = computeTargets({ ...A, paceKgWeek: 0.8 }, T);
  assert.deepEqual([u.pace, u.offset, u.kcal, u.needs, u.fasterOn], [0.6, 660, 2051, ['fasterPace'], false]);   // 0.6 x 1100 = 660
  const over = computeTargets({ ...A, paceKgWeek: 1.4, fasterConfirmed: true }, T); assert.equal(over.pace, 0.8); assert.equal(over.paceClamped, true);
});
test('the floor wins: a light, small, sedentary woman cannot be planned under her resting energy; the real (lower) pace is reported', () => {
  const r = computeTargets({ birthYear: 1986, heightCm: 165, weightKg: 60, sex: 'female', goal: 'lose', goalWeightKg: 55, paceKgWeek: 0.45, activity: 'sitting' }, T);
  assert.deepEqual([r.bmr, r.burn, r.floor, r.kcal, r.floorApplied], [1270, 1524, 1270, 1270, true]);   // 1524 - 495 = 1029, raised to max(1200, 1270)
  assert.ok(Math.abs(r.pace - 254 / 1100) < 1e-9); assert.ok(r.notes.includes('floorApplied')); assert.equal(r.limits.fasterOffered, false); assert.equal(r.limits.fasterReason, 'bmiUnder25');   // BMI 22.0
});
test('floors by sex and never under resting energy', () => {
  assert.deepEqual([calorieFloor('female', 1000), calorieFloor('male', 1000), calorieFloor('other', 1000), calorieFloor(undefined, 1000)], [1200, 1500, 1350, 1350]);
  assert.deepEqual([calorieFloor('female', 1700), calorieFloor('male', 1255)], [1700, 1500]);
});
test('keep and gain: keep eats the burn; gain is capped at 0.5 kg a week', () => {
  const base = { birthYear: 1966, heightCm: 160, weightKg: 55, sex: 'male', activity: 'feet', proteinRule: 'baseline' };   // bmr 550 + 1000 - 300 + 5 = 1255
  const k = computeTargets({ ...base, goal: 'keep' }, T); assert.deepEqual([k.bmr, k.burn, k.kcal, k.floor, k.dateRange, k.protein], [1255, 1726, 1726, 1500, null, 44]);   // 1255 x 1.375 = 1725.6; 0.8 x 55 = 44
  const g = computeTargets({ ...base, goal: 'gain', goalWeightKg: 58, paceKgWeek: 0.8 }, T); assert.deepEqual([g.pace, g.paceClamped, g.offset, g.kcal], [0.5, true, 550, 2276]);   // 1726 + 550
});
test('goal weight: the lowest we plan is BMI 18.5 at the height (57 kg at 175 cm); at or above the weight there is nothing to lose', () => {
  assert.equal(lowestGoalKg(175), 57); assert.equal(Math.round(bmiOf(80, 175) * 100) / 100, 26.12);   // 18.5 x 3.0625 = 56.66
  const r = computeTargets({ ...A, goalWeightKg: 50 }, T); assert.equal(r.goalWeightKg, 57); assert.ok(r.notes.includes('goalTooLow')); assert.equal(r.kgToGo, 23);
  const same = computeTargets({ ...A, goalWeightKg: 80 }, T); assert.equal(same.goal, 'keep'); assert.ok(same.notes.includes('atGoal'));
});
test('already underweight: no loss goal (kept at keep); under BMI 17 the support note is added', () => {
  const r = computeTargets({ ...A, weightKg: 55, goalWeightKg: 50 }, T);   // BMI 17.96
  assert.equal(r.goal, 'keep'); assert.ok(r.notes.includes('underweightNoLoss')); assert.ok(!r.notes.includes('support'));
  const s = computeTargets({ ...A, weightKg: 50, goalWeightKg: 45 }, T);   // BMI 16.3
  assert.ok(s.notes.includes('support'));
});
test('under 18 and health flags: no numbers at all (log only, or blocked)', () => {
  assert.deepEqual(computeTargets({ ...A, birthYear: 2010 }, T), { mode: 'blocked', reason: 'under18' });
  assert.equal(computeTargets({ ...A, birthdate: '2008-12-18', birthYear: undefined }, T).mode, 'blocked');   // 17 by one day
  assert.equal(computeTargets({ ...A, birthdate: '2008-12-17', birthYear: undefined }, T).mode, 'targets');   // 18 today
  for (const f of ['pregnant', 'condition', 'eatingDisorder']) { const r = computeTargets({ ...A, flags: { [f]: true } }, T); assert.equal(r.mode, 'logOnly'); assert.equal(r.kcal, undefined); assert.equal(r.protein, undefined); assert.equal(r.dateRange, undefined); }
  const ed = computeTargets({ ...A, flags: { eatingDisorder: true } }, T); assert.deepEqual([ed.support, ed.showTotals], [true, false]);
  assert.deepEqual(computeTargets({ ...A, flags: { pregnant: true } }, T), { mode: 'logOnly', reason: 'flag', support: false, showTotals: true });
});
test('missing answers are asked for, nothing is guessed', () => {
  assert.deepEqual(computeTargets({}, T), { mode: 'needsInfo', missing: ['age'] });
  assert.deepEqual(computeTargets({ birthYear: 1990 }, T), { mode: 'needsInfo', missing: ['heightCm', 'weightKg', 'sex'] });
});
test('pace limits scale with body weight: recommended 0.75 %, faster 1 % but never above 1.0 kg; BMI 25+ only; not near the goal; not with a flag', () => {
  const at = (kg, cm = 150) => paceLimits({ weightKg: kg, heightCm: cm });   // 150 cm keeps BMI over 25 from 57 kg up
  assert.deepEqual([at(60).recommendedMax, at(60).fasterMax], [0.45, 0.6]); assert.deepEqual([at(80).recommendedMax, at(80).fasterMax], [0.6, 0.8]);
  assert.deepEqual([at(100).recommendedMax, at(100).fasterMax], [0.75, 1]); assert.deepEqual([at(120).recommendedMax, at(120).fasterMax], [0.9, 1]);   // 1.2 capped at 1.0
  assert.equal(paceLimits({ weightKg: 70, heightCm: 175 }).fasterReason, 'bmiUnder25'); assert.equal(paceLimits({ weightKg: 90, heightCm: 175, goalWeightKg: 88 }).fasterReason, 'nearGoal');
  assert.equal(paceLimits({ weightKg: 90, heightCm: 175, goalWeightKg: 87 }).fasterReason, 'nearGoal'); assert.equal(paceLimits({ weightKg: 90, heightCm: 175, goalWeightKg: 86 }).fasterOffered, true);   // 3 kg or less to go: not offered
  assert.equal(paceLimits({ weightKg: 90, heightCm: 175, flags: true }).fasterReason, 'flags');
  const lim = at(80); assert.deepEqual(choosePace({ goal: 'lose', requested: 0.7, limits: lim, fasterConfirmed: false }), { pace: 0.6, needsConfirm: true, clamped: false });
  assert.deepEqual(choosePace({ goal: 'lose', requested: 0.7, limits: lim, fasterConfirmed: true }), { pace: 0.7, needsConfirm: false, clamped: false });
  assert.deepEqual(choosePace({ goal: 'lose', requested: 0.7, limits: { ...lim, fasterOffered: false } }), { pace: 0.6, needsConfirm: false, clamped: true });
  assert.equal(choosePace({ goal: 'lose', requested: 0, limits: lim }).pace, RULES.pace.minKgPerWeek); assert.equal(choosePace({ goal: 'keep', requested: 0.5, limits: lim }).pace, 0);
});
test('protein rules: ranges, defaults, the 2.2 cap, and when the higher-protein confirm is needed', () => {
  assert.deepEqual([proteinGPerKg('baseline', 5), proteinGPerKg('active', 1.0), proteinGPerKg('active', 2), proteinGPerKg('active'), proteinGPerKg('muscle'), proteinGPerKg('muscle', 1.2)], [0.8, 1.2, 1.6, 1.4, 1.9, 1.6]);
  assert.deepEqual([proteinGPerKg('custom', 2.5), proteinGPerKg('custom', 0.5), proteinGPerKg('custom', 1.1), proteinGPerKg('custom'), proteinGPerKg('unknown')], [2.2, 0.8, 1.1, 2, 1.4]);
  assert.deepEqual([proteinNeedsAck(1.6), proteinNeedsAck(1.9), proteinNeedsAck(0.8)], [false, true, false]);
  const m = computeTargets({ ...A, proteinRule: 'muscle' }, T); assert.deepEqual([m.protein, m.proteinGPerKg, m.needs], [152, 1.9, ['highProtein']]);   // 1.9 x 80
  const c = computeTargets({ ...A, proteinRule: 'custom', proteinGPerKg: 9 }, T); assert.equal(c.protein, 176);   // 2.2 x 80
});
test('goal date is a range, never one date; at goal there is none', () => {
  assert.deepEqual(goalDateRange(0, 0.5, T), { atGoal: true, from: T, to: T, weeks: 0 }); assert.equal(goalDateRange(5, 0, T), null); assert.equal(rangeLabel(goalDateRange(0, 1, T)), 'You are at your goal');
  const r = goalDateRange(10, 0.5, '2026-12-17'); assert.deepEqual([r.weeks, r.from, r.to], [20, '2027-04-08', '2027-06-24']);   // 20 x .8 x 7 = 112 days (14 left in Dec + 31 + 28 + 31 + 8); 20 x 1.35 x 7 = 189 days
  assert.equal(rangeLabel(r), 'Around early April to late June 2027');
  const y = goalDateRange(20, 0.4, '2026-12-17'); assert.deepEqual([y.weeks, y.from, y.to], [50, '2027-09-23', '2028-04-03']);   // 280 days; 472.5 rounds to 473 days (2028 is a leap year)
  assert.equal(rangeLabel(y), 'Around late September 2027 to early April 2028');   // the year shows on the first date when the two differ
});
