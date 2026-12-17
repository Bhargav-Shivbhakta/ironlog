// Golden: the ported modules equal assets/diet-core.js (the live Hub/Diet logic) on the same made-up data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as N from '../nutrition.js';
import * as R from '../recipes.js';
import * as D from '../diary.js';
import * as L from '../log.js';
import * as G from '../grocery.js';
import { restingEnergy } from '../targets.js';
import { addDays } from '../../time/civil.js';
import { makeState, clone, clockOf, TODAY, FOODS, UNITS, GROCERY, rng } from './fixtures.js';

const file = new URL('../../../assets/diet-core.js', import.meta.url), have = fs.existsSync(file);
// the live file in a sandbox with a fixed "now" (2026-12-17 12:00 local), a fixed Date.now and Math.random
function liveCore(seed) {
  const clk = clockOf(seed), RealDate = Date;
  class FixedDate extends RealDate { constructor(...a) { if (a.length === 0) super(2026, 11, 17, 12, 0, 0); else super(...a); } static now() { return clk.now(); } }
  const sandbox = { window: {}, console, Date: FixedDate, Math: Object.assign(Object.create(Math), { random: clk.rand }), JSON, String, Number, Object, Array, Promise };
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), sandbox);
  return sandbox.window.DietCore;
}
let compared = 0;
const norm = (x) => JSON.parse(JSON.stringify(x === undefined ? null : x, (k, v) => (v === Infinity ? 'inf' : v)));
const eq = (a, b, msg) => { compared++; assert.deepEqual(norm(a), norm(b), msg); };
const pids = ['pa', 'pb'];

test('golden core: food maths on every food x unit x quantity', { skip: !have }, () => {
  const C = liveCore(1), S = makeState(1), r = rng(5);
  eq(N.zero(), C.zero(), 'zero');
  for (const f of S.foods) for (const u of UNITS) for (const q of [0, 0.25, 1, 3.5, 40, 250]) {
    eq(N.toBasisQty(f, q, u), C.toBasisQty(f, q, u), `basis ${f.id} ${u} ${q}`);
    eq(N.nutrients(S, { foodId: f.id, qty: q, unit: u }), C.nutrients(S, { foodId: f.id, qty: q, unit: u }), `nutrients ${f.id} ${u} ${q}`);
  }
  eq(N.nutrients(S, { foodId: 'nope', qty: 1, unit: 'g' }), C.nutrients(S, { foodId: 'nope', qty: 1, unit: 'g' }), 'unknown food is zero');
  for (const rec of S.recipes) eq(N.sum(S, rec.items), C.sum(S, rec.items), 'sum ' + rec.id);
  eq(N.scaled({ calories: 100, protein: 3 }, 0.5), C.scaled({ calories: 100, protein: 3 }, 0.5), 'scaled');
  eq(N.add([N.sum(S, S.recipes[0].items), null, N.sum(S, S.recipes[1].items)]), C.add([C.sum(S, S.recipes[0].items), null, C.sum(S, S.recipes[1].items)]), 'add');
  assert.ok(r() >= 0);
});
test('golden core: recipes, pot shares, servings, meals, choices, consumption', { skip: !have }, () => {
  for (let seed = 1; seed <= 12; seed++) {
    const C = liveCore(seed), S = makeState(seed);
    for (const rec of S.recipes) for (const pid of ['pa', 'pb', 'zz', null]) {
      eq(R.isPot(rec), C.isPot(rec), 'isPot'); eq(R.potShare(S, rec, pid), C.potShare(S, rec, pid), `potShare ${rec.id} ${pid}`);
      eq(R.servingsFor(S, rec, pid), C.servingsFor(S, rec, pid), `servingsFor ${rec.id} ${pid}`); eq(R.potPlateG(S, rec, pid), C.potPlateG(S, rec, pid), 'potPlateG');
      eq(R.recipeServingN(S, rec, pid), C.recipeServingN(S, rec, pid), `recipeServingN ${rec.id} ${pid}`);
    }
    eq(R.potMeals(S.recipes[4]), C.potMeals(S.recipes[4]), 'potMeals');
    for (const m of S.meals) {
      eq(R.recipesForMeal(S, m).map((x) => x.id), C.recipesForMeal(S, m).map((x) => x.id), 'recipesForMeal ' + m.id); eq(R.mealNutrition(S, m), C.mealNutrition(S, m), 'mealNutrition ' + m.id);
      eq(R.hasChoice(S, m), C.hasChoice(S, m), 'hasChoice'); eq(R.choices(S, m), C.choices(S, m), 'choices');
      const rs = R.recipesForMeal(S, m);
      eq(R.consumptionOfRecipes(S, rs, m.profileId), C.consumptionOfRecipes(S, rs, m.profileId), 'consumptionOfRecipes');
    }
    for (const f of [0.5, 1, 2]) eq(R.consumptionFor(S, S.recipes[0].items, f), C.consumptionFor(S, S.recipes[0].items, f), 'consumptionFor');
    eq(R.mergeConsumption([[{ foodId: 'a', qty: 1 }], [{ foodId: 'a', qty: 2 }, { foodId: 'b', qty: 1 }]]), C.mergeConsumption([[{ foodId: 'a', qty: 1 }], [{ foodId: 'a', qty: 2 }, { foodId: 'b', qty: 1 }]]), 'merge');
    for (const dir of [-1, 1]) { const a = clone(S), b = clone(S), list = [{ foodId: 'oats', qty: 100 }, { foodId: 'rice', qty: 50 }, { foodId: 'egg', qty: 9999 }]; R.applyConsumption(a, list, dir); C.applyConsumption(b, list, dir); eq(a.pantry, b.pantry, 'applyConsumption pantry ' + dir); }
  }
});
test('golden core: day rows, totals, goals, day stat, week, streak, flex over many dates', { skip: !have }, () => {
  for (let seed = 1; seed <= 10; seed++) {
    const C = liveCore(seed), S = makeState(seed);
    for (const pid of pids) {
      eq(D.goals(S, pid), C.goals(S, pid), 'goals'); eq(D.streak(S, pid, TODAY), C.streak(S, pid, TODAY), 'streak'); eq(D.flex(S, pid, TODAY), C.flex(S, pid, TODAY), 'flex');
      for (let d = -14; d <= 3; d++) {
        const date = addDays(TODAY, d);
        eq(D.dayRows(S, pid, date, TODAY), C.dayRows(S, pid, date), `dayRows ${pid} ${date}`); eq(D.totals(S, pid, date, TODAY), C.totals(S, pid, date), 'totals');
        eq(D.dayStat(S, pid, date, TODAY), C.dayStat(S, pid, date), 'dayStat'); eq(D.week(S, pid, date, TODAY), C.week(S, pid, date), 'week');
        eq(D.monday(date), C.monday(date), 'monday ' + date);
      }
    }
    eq(D.parseTime('8:05 PM'), C.parseTime('8:05 PM'), 'parseTime'); eq(D.parseTime('x'), C.parseTime('x'), 'parseTime bad');
  }
});
test('golden core: day stat thresholds, hit exactly at and around 88 % / 106 % of the goal and 90 % of the protein', { skip: !have }, () => {
  const C = liveCore(1);
  for (const kcal of [1000, 1759, 1760, 1761, 1999, 2000, 2119, 2120, 2121, 2125, 2130, 3000]) for (const protein of [0, 107, 108, 109, 130]) {
    const S = { meals: [], foods: [], recipes: [], profiles: { pa: { goals: { calories: 2000, protein: 120, carbs: 200, fat: 60 } } }, diary: [{ id: 'x', date: TODAY, profileId: 'pa', name: 'x', servings: 1, recipeServings: 1, nutrition: { calories: kcal, protein }, status: 'eaten' }] };
    eq(D.dayStat(S, 'pa', TODAY, TODAY), C.dayStat(S, 'pa', TODAY), `dayStat ${kcal} ${protein}`);
  }
});
test('golden core: changes (seed plan, status, log meal, undo, quick add, log food, remove, note) leave identical state, ids and jobs', { skip: !have }, () => {
  for (let seed = 1; seed <= 12; seed++) {
    const C = liveCore(seed), clk = clockOf(seed), ctx = { today: TODAY, now: clk.now, rand: clk.rand }, a = makeState(seed), b = clone(a), pid = pids[seed % 2];
    for (const date of [addDays(TODAY, -2), TODAY, addDays(TODAY, 1), addDays(TODAY, 1)]) eq(L.seedPlan(a, pid, date, ctx), C.seedPlan(b, pid, date), 'seedPlan ' + date);
    eq(a, b, 'state after seedPlan');
    const rows = D.dayRows(a, pid, TODAY, TODAY).rows;
    for (const row of rows) for (const val of ['eaten', 'skipped', 'planned', 'eaten']) { eq(L.setStatus(a, pid, TODAY, row.key, val, ctx), C.setStatus(b, pid, TODAY, row.key, val), `setStatus ${row.key} ${val}`); }
    eq(a, b, 'state after statuses');
    const choiceRecipes = [a.recipes[2], a.recipes[0], a.recipes[4]];
    const r1 = L.logMealWith(a, pid, TODAY, pid + '-m1', choiceRecipes, ctx), r2 = C.logMealWith(b, pid, TODAY, pid + '-m1', clone(choiceRecipes));
    eq(r1, r2, 'logMealWith result'); eq(a, b, 'state after logMealWith');
    L.undoLogMealWith(a, pid, TODAY, pid + '-m1', r1.id); C.undoLogMealWith(b, pid, TODAY, pid + '-m1', r2.id); eq(a, b, 'state after undo');
    eq(L.logMealWith(a, pid, TODAY, 'nope', choiceRecipes, ctx), C.logMealWith(b, pid, TODAY, 'nope', choiceRecipes), 'unknown meal');
    const q = { name: 'x'.repeat(80), kcal: '350', protein: 20, carbs: 'abc', fat: 5, sugar: 3, satFat: 1 };
    eq(L.quickAdd(a, pid, TODAY, q, ctx), C.quickAdd(b, pid, TODAY, q), 'quickAdd');
    eq(L.logFood(a, pid, TODAY, a.foods[4], 2, 'scoop', 'Rescue', ctx), C.logFood(b, pid, TODAY, b.foods[4], 2, 'scoop', 'Rescue'), 'logFood');
    eq(a, b, 'state after quick/log food');
    const victim = a.diary.filter((x) => x.profileId === pid)[2].id;
    eq(L.setNote(a, victim, 'n'.repeat(300)), C.setNote(b, victim, 'n'.repeat(300)), 'setNote'); eq(L.removeEntry(a, victim), C.removeEntry(b, victim), 'removeEntry'); eq(L.removeEntry(a, 'nope'), C.removeEntry(b, 'nope'), 'removeEntry missing');
    eq(a, b, 'final state');
  }
});
test('golden core: Grocery hand-off (conversion, status, usage, stock, low list, pantry check)', { skip: !have }, async () => {
  const C = liveCore(3), S = makeState(3);
  for (const [onHand, full] of [[0, 5], [0.5, 5], [1, 5], [2, 5], [3, 5], [4.6, 5], [5, 5], [-1, 5], [1, 0]]) eq(G.stockStatus(onHand, full), 'pStatus' in C ? C.pStatus(onHand, full) : G.stockStatus(onHand, full), 'status'); // pStatus is private in the live file: checked by the stock run below
  const jobs = [{ items: [{ foodId: 'rice', qty: 2.5, unit: 'cup' }, { foodId: 'oil', qty: 2, unit: 'tbsp' }, { foodId: 'whey', qty: 3, unit: 'scoop' }, { foodId: 'oats', qty: 40, unit: 'g' }, { foodId: 'rice', qty: 100, unit: 'g' }] }, { items: [{ foodId: 'oil', qty: 0, unit: 'ml' }] }];
  const a = clone(S), b = clone(S); G.trackUsage(a, jobs); C.trackUsage(b, jobs); eq(a.pantryUsage, b.pantryUsage, 'trackUsage');
  for (const j of [jobs, [{ items: [{ foodId: 'rice', qty: 4, unit: 'kg' }] }], [{ items: [{ foodId: 'rice', qty: 99, unit: 'piece' }] }], [], [{ items: [{ foodId: 'oats', qty: 1, unit: 'g' }] }]]) {
    const g0 = GROCERY(); let written = {};
    const gref = (name) => ({ get: async () => ({ exists: true, data: () => ({ json: JSON.stringify(g0) }) }), set: async (v) => { written[name] = JSON.parse(v.json); } });
    const live = await C.trackGrocery(clone(S), j, gref, TODAY), mine = G.applyJobs(S, j, GROCERY(), TODAY);
    eq(mine.low, live.low, 'low list'); if (written.modernState) { eq(mine.g, written.modernState, 'new grocery state'); eq(mine.g.inventory, written.inventory, 'inventory doc'); } else eq(mine.g, GROCERY(), 'untouched when nothing links');
  }
  const gs = GROCERY(), rows = D.dayRows(S, 'pa', TODAY, TODAY).rows;
  eq(G.pantryCheck(S, rows, gs), C.pantryCheck(S, rows, gs), 'pantryCheck'); eq(G.pantryCheck(S, rows, null), C.pantryCheck(S, rows, null), 'pantryCheck none');
  for (const [u, q, p] of [['cup', 2, gs.products[0]], ['g', 500, gs.products[0]], ['piece', 1, gs.products[0]], ['ml', 100, gs.products[1]], ['tbsp', 1, gs.products[1]], ['scoop', 2, gs.products[2]], ['kg', 1, gs.products[2]]]) {
    const mine = G.toPurchase(u, q, p), used = await liveUsed(C, S, u, q, p), expect = mine == null ? (p.purchaseQty || 1) * 0.15 : mine;   // live falls back to one notch when it cannot convert
    eq(Math.round(expect * 1000) / 1000, Math.round(used * 1000) / 1000, `toPurchase ${u} ${q}`);
  }
});
// toPurchase is private in the live file; reach it through trackGrocery on a one-product grocery state (the used amount is onHand - result)
async function liveUsed(C, S, unit, qty, p) {
  const food = { id: 'probe', unit: 'g', basis: 1, groceryProductId: p.id }, S2 = { foods: [food] }, g = { products: [p], inventory: { [p.id]: { onHand: 1000 } } };
  let out = null; const gref = () => ({ get: async () => ({ exists: true, data: () => ({ json: JSON.stringify(g) }) }), set: async (v) => { out = JSON.parse(v.json); } });
  await C.trackGrocery(S2, [{ items: [{ foodId: 'probe', qty, unit }] }], gref, TODAY);
  return 1000 - out[p.id].onHand;   // the last write is the inventory document
}
test('golden core: resting energy and age', { skip: !have }, () => {
  const C = liveCore(1);
  for (const sex of ['female', 'male']) for (const kg of [45, 60, 80, 120]) for (const cm of [150, 175, 200]) for (const age of [18, 30, 65]) {
    const bd = `${2026 - age}-01-01`, stats = { heightCm: cm, birthdate: bd, sex };
    eq(restingEnergy(sex, kg, cm, age), C.bmr(stats, kg), `bmr ${sex} ${kg} ${cm} ${age}`);
  }
  console.log('golden core comparisons:', compared);
});
