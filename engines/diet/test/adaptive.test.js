// Weekly check, trend, faster-pace life cycle and the Energy card: hand-computed numbers (made-up people).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weeklyCheck } from '../adaptive.js';
import { weightTrendSlope, trendOf, daysToGoal } from '../trend.js';
import { confirmFaster, returnToRecommended, answerWeekly, cardShown, fasterToday, emptyPace } from '../pace-state.js';
import { energyCard } from '../energy-card.js';
import { paceLimits } from '../limits.js';
import { addDays } from '../../time/civil.js';

const T = '2026-12-17', days = (n) => Array.from({ length: n }, (_, i) => addDays(T, -(n - 1 - i)));
const flat = (kg) => days(14).filter((_, i) => i % 3 === 0 || i === 13).map((date) => ({ date, kg }));                     // 6 weigh-ins, no change
const sloped = (perDay, kg0 = 80) => days(14).map((date, i) => ({ date, kg: kg0 + perDay * i }));                           // a weigh-in every day
const eats = (kcal, n = 14, from = 0) => days(14).map((date, i) => ({ date, kcal: i >= from && i < from + n ? kcal : 0 }));
const base = { today: T, goal: 'lose', pace: 0.5, kcal: 2000, floor: 1500, kgToGo: 6 };

test('trend: least-squares slope per day, the page rule (last 30 days, 3 or more), projected days to goal', () => {
  assert.equal(weightTrendSlope([{ x: 0, y: 80 }]), null); assert.equal(weightTrendSlope([{ x: 1, y: 80 }, { x: 1, y: 79 }]), 0);
  assert.ok(Math.abs(weightTrendSlope([{ x: 0, y: 80 }, { x: 1, y: 79.9 }, { x: 2, y: 79.8 }]) + 0.1) < 1e-12);
  assert.equal(trendOf([{ date: '2026-12-01', weight: 80 }, { date: '2026-12-02', weight: 79 }]), null);
  const t = trendOf([{ date: '2026-10-01', weight: 90 }, { date: '2026-12-01', weight: 80 }, { date: '2026-12-08', weight: 79 }, { date: '2026-12-15', weight: 78 }]);   // the October weigh-in is older than 30 days
  assert.equal(t.used, 3); assert.ok(Math.abs(t.weekly + 1) < 1e-9);
  assert.deepEqual(daysToGoal(-0.1, 78, 74, 80), { state: 'toward', days: 40 }); assert.equal(daysToGoal(-0.001, 78, 74, 80).state, 'flat'); assert.equal(daysToGoal(0.05, 78, 74, 80).state, 'away');
});
test('not enough data yet: needs 3 weigh-ins and 5 logged days in the week; says what is missing', () => {
  assert.deepEqual(weeklyCheck({ ...base, weights: flat(80).slice(0, 2), intake: eats(1900) }), { status: 'notEnough', need: { weighIns: 1, loggedDays: 0 } });
  assert.deepEqual(weeklyCheck({ ...base, weights: flat(80), intake: eats(1900, 4, 10) }).need, { weighIns: 0, loggedDays: 1 });
});
test('the worked example: eats 1,900, trend -0.2 kg in 14 days -> real burn 2,010 -> the formula would go under the floor -> no cut, a later date instead', () => {
  const r = weeklyCheck({ ...base, kcal: 1855, weights: sloped(-0.2 / 14), intake: eats(1900) });
  assert.deepEqual([r.avgEaten, r.trendKgPer14d, r.realBurn], [1900, -0.2, 2010]);   // 1900 + 0.2 x 7700 / 14 = 2010
  assert.equal(r.status, 'belowFloor'); assert.equal(r.proposed, 1855); assert.deepEqual(r.options, ['keep', 'moveDate', 'addActivity']);   // 2010 - 550 = 1460 < 1500
  assert.deepEqual([r.laterRange.from, r.laterRange.to], [addDays(T, 72), addDays(T, 122)]);   // fastest possible (2010 - 1500) / 1100 = 0.4636 kg/wk: 6 / 0.4636 = 12.94 weeks; x5.6 = 72 days, x9.45 = 122 days
});
test('a small step toward the real burn, never more than 150 kcal a week, in both directions', () => {
  const down = weeklyCheck({ ...base, kcal: 2100, weights: flat(80), intake: eats(2400) });   // real burn 2400 - 550 = 1850 wanted; -250 is cut to -150
  assert.deepEqual([down.status, down.proposed, down.options], ['propose', 1950, ['accept', 'keep']]);
  assert.equal(weeklyCheck({ ...base, kcal: 2000, weights: flat(80), intake: eats(2400) }).proposed, 1850);   // exactly -150
  const up = weeklyCheck({ ...base, kcal: 1700, weights: flat(80), intake: eats(2600) });   // wants 2050: +350 is cut to +150
  assert.deepEqual([up.status, up.proposed], ['propose', 1850]);
  assert.equal(weeklyCheck({ ...base, kcal: 1860, weights: flat(80), intake: eats(2400) }).status, 'keep');   // 1850 wanted: 10 away, under the 25 kcal noise line
  const gain = weeklyCheck({ ...base, goal: 'gain', pace: 0.25, kcal: 2500, weights: flat(70), intake: eats(2400) });   // 2400 + 275 = 2675 wanted: +175 cut to +150
  assert.equal(gain.proposed, 2650);
});
test('never below the floor, whatever the maths says (keep goal)', () => {
  const r = weeklyCheck({ ...base, goal: 'keep', pace: 0, kcal: 1560, floor: 1500, weights: flat(80), intake: eats(1400) });   // wants 1400, -150 allowed (1410), the floor holds it at 1500
  assert.deepEqual([r.status, r.proposed], ['propose', 1500]);
  assert.equal(weeklyCheck({ ...base, goal: 'keep', pace: 0, kcal: 1500, floor: 1500, weights: flat(80), intake: eats(1400) }).status, 'keep');
});
test('safety: loss faster than planned two weeks in a row stops any lowering and shows the gentle check once a week', () => {
  const fall = sloped(-1 / 7), r = weeklyCheck({ ...base, kcal: 2000, weights: fall, intake: eats(1500), capKgWeek: 0.8 });   // 1 kg a week, both weeks
  assert.ok(r.flags.includes('tooFast') && r.flags.includes('overCap')); assert.equal(r.w7, true); assert.ok(r.proposed >= 2000, 'no lowering');
  assert.equal(weeklyCheck({ ...base, kcal: 2000, weights: fall, intake: eats(1500), lastW7: addDays(T, -3) }).w7, false);   // shown less than a week ago
  assert.equal(weeklyCheck({ ...base, kcal: 2000, weights: fall, intake: eats(1500), lastW7: addDays(T, -7) }).w7, true);
  const slow = weeklyCheck({ ...base, weights: sloped(-0.3 / 7), intake: eats(2200) }); assert.ok(!slow.flags.includes('tooFast'));   // 0.3 kg a week is under the 0.5 plan
  const one = days(14).filter((_, i) => i < 7 || i === 13).map((date, i) => ({ date, kg: 80 - i })); assert.ok(!weeklyCheck({ ...base, weights: one, intake: eats(1500) }).flags.includes('tooFast'), 'a week with one weigh-in cannot be judged');
});
test('very low logging: 4 or more days under 80% of the floor in the last 7 shows the gentle check and stops lowering', () => {
  const intake = days(14).map((date, i) => ({ date, kcal: i >= 10 ? 1100 : 2000 }));   // 4 days at 1,100 (< 1,200)
  const r = weeklyCheck({ ...base, kcal: 2000, weights: flat(80), intake }); assert.ok(r.flags.includes('lowLogging')); assert.equal(r.w7, true); assert.ok(r.proposed >= 2000);
  assert.ok(!weeklyCheck({ ...base, weights: flat(80), intake: days(14).map((date, i) => ({ date, kcal: i >= 11 ? 1100 : 2000 })) }).flags.includes('lowLogging'));   // only 3 days
});
test('confidence says how sure the card is', () => {
  assert.equal(weeklyCheck({ ...base, weights: flat(80), intake: eats(2000) }).confidence, 'high');   // 7 logged days, 6 weigh-ins
  assert.equal(weeklyCheck({ ...base, weights: flat(80).slice(0, 3), intake: eats(2000, 5, 9) }).confidence, 'low');
});

const lim = (over = {}) => ({ ...paceLimits({ weightKg: 100, heightCm: 170 }), ...over });   // BMI 34.6: faster 0.75 to 1.0 offered
const ok = (s = emptyPace(), pace = 0.9, today = T) => confirmFaster(s, { pace, today, limits: lim(), appVersion: '1.0', textVersion: 'd1' });
test('faster pace: only inside the zone, only when offered, audit line kept, answers never kept', () => {
  assert.equal(ok(emptyPace(), 0.7).reason, 'outOfZone'); assert.equal(ok(emptyPace(), 1.1).reason, 'outOfZone');   // 100 kg: recommended up to 0.75, faster up to 1.0
  assert.equal(confirmFaster(emptyPace(), { pace: 0.9, today: T, limits: lim({ fasterOffered: false, fasterReason: 'flags' }) }).reason, 'flags');
  const c = ok(); assert.equal(c.ok, true); assert.deepEqual([c.state.pace, c.state.startedOn, c.state.expiresOn], [0.9, T, addDays(T, 28)]); assert.deepEqual(c.state.audit, { confirmedOn: T, appVersion: '1.0', textVersion: 'd1' });
  assert.deepEqual(Object.keys(answerWeekly(c.state, { yes: false, today: T })).sort(), Object.keys(c.state).sort(), 'no field holds an answer');
});
test('faster pace: the daily card, the one-line state, the weekly check and one tap back', () => {
  const s = ok().state, t0 = fasterToday(s, { today: T, limits: lim(), floor: 1749 });
  assert.deepEqual([t0.active, t0.dailyCardDue, t0.weeklyCheckDue, t0.celebrate], [true, true, false, false]); assert.deepEqual(t0.surfaces, { inApp: true, lockScreen: false, push: false });
  assert.equal(t0.line, 'Faster pace on. Eat at least 1,749 calories.'); assert.match(t0.banner, /Not medical advice/); assert.equal(t0.canConfirmAgain, true);
  assert.equal(fasterToday(cardShown(s, T), { today: T, limits: lim() }).dailyCardDue, false); assert.equal(fasterToday(cardShown(s, T), { today: addDays(T, 1), limits: lim() }).dailyCardDue, true);
  assert.equal(fasterToday(s, { today: addDays(T, 7), limits: lim() }).weeklyCheckDue, true); assert.equal(fasterToday(answerWeekly(s, { yes: false, today: addDays(T, 7) }), { today: addDays(T, 8), limits: lim() }).weeklyCheckDue, false);
  const back = answerWeekly(s, { yes: true, today: addDays(T, 7) }); assert.equal(back.pace, null); assert.equal(fasterToday(back, { today: addDays(T, 7), limits: lim() }).active, false);
  assert.equal(returnToRecommended(s, { today: T }).pace, null);
  assert.equal(fasterToday(emptyPace(), { today: T, limits: lim() }).line, null);
});
test('faster pace: expires after 4 weeks, ends at 12 weeks in a row with a 2-week rest, and returns itself when no longer allowed', () => {
  const s = ok().state, ex = fasterToday(s, { today: addDays(T, 28), limits: lim() });
  assert.deepEqual([ex.active, ex.forcedReturn, ex.expiryNotice, ex.changed, ex.canConfirmAgain], [false, 'expired', true, true, true]);
  assert.equal(fasterToday(s, { today: addDays(T, 27), limits: lim() }).active, true);
  let st = s; for (const w of [4, 8]) { st = fasterToday(st, { today: addDays(T, w * 7 - 1), limits: lim() }).state; st = ok(st, 0.9, addDays(T, w * 7 - 1)).state; }   // re-confirmed each time, the run keeps counting from the start
  assert.equal(st.startedOn, T);
  const end = fasterToday(st, { today: addDays(T, 84), limits: lim() }); assert.deepEqual([end.active, end.forcedReturn, end.canConfirmAgain, end.state.restUntil], [false, 'maxWeeks', false, addDays(T, 98)]);
  assert.equal(ok(end.state, 0.9, addDays(T, 90)).reason, 'rest'); const again = ok(end.state, 0.9, addDays(T, 98)); assert.equal(again.ok, true); assert.equal(again.state.startedOn, addDays(T, 98), 'a new run starts after the 2-week rest');
  const brief = ok(returnToRecommended(s, { today: addDays(T, 10) }), 0.9, addDays(T, 12)); assert.equal(brief.state.startedOn, T, 'a short break does not reset the 12 weeks');
  assert.equal(fasterToday(s, { today: addDays(T, 3), limits: lim({ fasterOffered: false, fasterReason: 'bmiUnder25' }) }).forcedReturn, 'notEligible');   // BMI fell under 25
  assert.equal(fasterToday(s, { today: addDays(T, 3), limits: lim({ fasterMax: 0.8 }) }).forcedReturn, 'aboveCap');                                      // weight fell, so the cap fell
  assert.equal(fasterToday(s, { today: addDays(T, 3), limits: lim(), overCap: true }).forcedReturn, 'overCap');
});

test('Energy card: the worked example, 711 kcal under today; three parts of energy used against food eaten', () => {
  const r = energyCard({ bmr: 1749, weightKg: 80, activityFactor: 1.55, steps: 10000, cardioSteps: 0, workouts: { liftKcal: 320, cardioKcal: 100 }, eaten: 1838, target: { kcal: 1900, floor: 1749 } });
  assert.deepEqual([r.atRest, r.moving, r.workouts, r.used], [1749, 380, 420, 2549]);   // 10,000 x 80 x 0.000475 = 380; 4 x 80 kg x 1 h = 320 lift
  assert.deepEqual([r.kind, r.big, r.headline], ['deficit', 711, '711 kcal under today']);   // 2549 - 1838
  assert.deepEqual([r.vsGoal, r.statusLabel, r.remaining, r.movingSource], ['ok', 'On track', 62, 'steps']);   // 1838 / 1900 = 0.967; remaining 1900 - 1838, workouts NOT added
  assert.equal(r.sum, '1749 + 380 + 420 = 2549 used, 1838 eaten'); assert.deepEqual(r.rows.map((x) => x.label), ['Body at rest', 'Moving around', 'Workouts', 'Food eaten']);
  assert.equal(r.praise, false); assert.equal(r.note, 'All numbers are estimates.'); assert.ok(Math.abs(r.bars.used.atRest + r.bars.used.moving + r.bars.used.workouts - 1) < 1e-9); assert.ok(Math.abs(r.bars.gap - 711 / 2549) < 1e-9);
});
test('Energy card: no steps falls back to the chosen activity; treadmill steps are not counted twice; surplus; below the floor stays neutral; no body stats', () => {
  assert.equal(energyCard({ bmr: 1749, weightKg: 80, activityFactor: 1.55, steps: null, eaten: 0 }).moving, 962);   // 1749 x 0.55 = 961.95
  assert.equal(energyCard({ bmr: 1749, weightKg: 80, activityFactor: 1.55, steps: 10000, cardioSteps: 4000, eaten: 0 }).moving, 228);   // 6,000 x 80 x 0.000475
  const s = energyCard({ bmr: 1500, weightKg: 70, activityFactor: 1.2, steps: 0, workouts: {}, eaten: 2500, target: { kcal: 2000, floor: 1500 } }); assert.deepEqual([s.kind, s.headline, s.vsGoal, s.statusLabel], ['surplus', '700 kcal over today', 'over', 'Over your target']);   // 1500 + 300 = 1800 used; 2500 - 1800
  const low = energyCard({ bmr: 1749, weightKg: 80, activityFactor: 1.55, steps: null, eaten: 1500, target: { kcal: 1900, floor: 1749 }, dayOver: true }); assert.equal(low.belowFloor, true); assert.equal(low.statusLabel, 'We keep your target at 1,749 calories a day or more.'); assert.equal(low.praise, false);
  assert.equal(energyCard({ bmr: 1749, weightKg: 80, steps: null, eaten: 0, target: { kcal: 1900, floor: 1749 }, dayOver: false }).statusLabel, 'Nothing logged yet');
  assert.deepEqual(energyCard({ bmr: null }), { empty: true, label: 'Add body stats' }); assert.equal(energyCard({ bmr: 1000, weightKg: 70, steps: null, workouts: {}, eaten: 1500, activityFactor: 1 }).kind, 'surplus');
  assert.equal(energyCard({ bmr: 1000, weightKg: 70, activityFactor: 1, steps: null, eaten: 1000 }).headline, 'Even today');
});
