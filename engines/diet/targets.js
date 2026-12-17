// Setup answers -> daily targets. NEW (not in the live app). Mifflin-St Jeor x activity, a goal offset from the pace, the hard limits of
// limits.js, protein from the chosen rule, fat a quarter of calories, carbs the rest, and a goal date range.
// Pure: the date comes in as `today`. The safety answers are used here and never returned: the result only says which mode applies.
import { RULES } from './config.js';
import { goalDateRange } from './goal-date.js';
import { bmiOf, calorieFloor, choosePace, lowestGoalKg, paceLimits, proteinGPerKg, proteinNeedsAck, sexKey } from './limits.js';

// Age from a full birthdate, or from the birth year the app stores (the year difference, as the mockup shows "30 years").
export function ageOf({ birthdate, birthYear }, today) {
  if (birthdate) {
    const b = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthdate), t = /^(\d{4})-(\d{2})-(\d{2})$/.exec(today); if (!b || !t) return null;
    let a = +t[1] - +b[1]; if (+t[2] - +b[2] < 0 || (+t[2] === +b[2] && +t[3] < +b[3])) a--; return a;
  }
  if (birthYear) return +today.slice(0, 4) - +birthYear;
  return null;
}
export function restingEnergy(sex, kg, cm, age) {
  const B = RULES.bmr; return Math.round(B.perKg * kg + B.perCm * cm - B.perYear * age + RULES.sexTerm[sexKey(sex)]);
}
export const activityFactor = (a) => (typeof a === 'number' ? a : RULES.activityFactor[a] || RULES.activityFactor[RULES.defaultActivity]);

// input: {birthdate|birthYear, heightCm, weightKg, sex, goal, goalWeightKg, paceKgWeek, fasterConfirmed, activity, proteinRule, proteinGPerKg, flags:{pregnant, condition, eatingDisorder}}
// Returns {mode: 'targets' | 'logOnly' | 'blocked' | 'needsInfo', ...}. In every mode but 'targets' there are NO numbers.
export function computeTargets(inp, today) {
  const age = ageOf(inp, today);
  if (age == null) return { mode: 'needsInfo', missing: ['age'] };
  if (age < RULES.minAge) return { mode: 'blocked', reason: 'under18' };
  const fl = inp.flags || {}, anyFlag = !!(fl.pregnant || fl.condition || fl.eatingDisorder);
  if (anyFlag) return { mode: 'logOnly', reason: 'flag', support: !!fl.eatingDisorder, showTotals: !fl.eatingDisorder };
  const missing = ['heightCm', 'weightKg'].filter((k) => !(inp[k] > 0)); if (!inp.sex) missing.push('sex');
  if (missing.length) return { mode: 'needsInfo', missing };
  const kg = +inp.weightKg, cm = +inp.heightCm, notes = [];
  const bmi = bmiOf(kg, cm); let goal = inp.goal || 'keep';
  if (goal === 'lose' && bmi < RULES.bmi.underweight) { goal = 'keep'; notes.push('underweightNoLoss'); }   // C 2.3 "Already underweight"
  if (bmi < RULES.bmi.severeUnderweight) notes.push('support');                                              // C 2.3: also W5 and W6
  const bmr = restingEnergy(inp.sex, kg, cm, age), factor = activityFactor(inp.activity), burn = Math.round(bmr * factor), floor = calorieFloor(inp.sex, bmr);
  let goalKg = inp.goalWeightKg != null ? +inp.goalWeightKg : kg;
  if (goal === 'lose') { const lo = lowestGoalKg(cm); if (goalKg < lo) { goalKg = lo; notes.push('goalTooLow'); } }
  const limits = paceLimits({ weightKg: kg, heightCm: cm, flags: false, goalWeightKg: goal === 'lose' ? goalKg : null });
  const toGo = goal === 'lose' ? kg - goalKg : goal === 'gain' ? goalKg - kg : 0;
  if (goal !== 'keep' && !(toGo > 0)) { notes.push('atGoal'); goal = 'keep'; }
  const ch = choosePace({ goal, requested: inp.paceKgWeek, limits, fasterConfirmed: !!inp.fasterConfirmed });
  const perDay = RULES.kcalPerKg / 7, offset = Math.round(ch.pace * perDay);
  const raw = goal === 'lose' ? burn - offset : goal === 'gain' ? burn + offset : burn;
  const kcal = Math.max(raw, floor), floorApplied = kcal > raw, realPace = goal === 'lose' ? (floorApplied ? (burn - kcal) / perDay : ch.pace) : ch.pace;
  if (floorApplied) notes.push('floorApplied');
  const rule = RULES.protein[inp.proteinRule] ? inp.proteinRule : RULES.protein.defaultRule, g = proteinGPerKg(rule, inp.proteinGPerKg);
  const protein = Math.round(g * kg), fat = Math.round(RULES.fatShare * kcal / RULES.kcalPerG.fat);
  const carbs = Math.max(0, Math.round((kcal - RULES.kcalPerG.protein * protein - RULES.kcalPerG.fat * fat) / RULES.kcalPerG.carbs));
  const needs = []; if (ch.needsConfirm) needs.push('fasterPace'); if (proteinNeedsAck(g)) needs.push('highProtein');
  return {
    mode: 'targets', goal, age, bmi, bmr, factor, burn, floor, floorApplied, kcal, offset: floorApplied ? burn - kcal : offset,
    pace: realPace, requestedPace: ch.pace, paceClamped: ch.clamped, fasterOn: goal === 'lose' && realPace > limits.recommendedMax + 1e-9, limits,
    protein, proteinRule: rule, proteinGPerKg: g, fat, carbs, goalWeightKg: goalKg, kgToGo: Math.max(0, toGo),
    dateRange: goal === 'keep' ? null : goalDateRange(toGo, realPace, today), notes, needs,
  };
}
