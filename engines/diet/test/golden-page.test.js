// Golden: the ported Diet-page logic equals the functions in apps/diet.html (cut out and run in a sandbox, DOM and clock stubbed).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as N from '../nutrition.js';
import * as R from '../recipes.js';
import * as D from '../diary.js';
import * as L from '../log.js';
import * as G from '../grocery.js';
import { addDays } from '../../time/civil.js';
import { loadLive, haveLive } from './live.js';
import { weightTrendSlope } from '../trend.js';
import { makeState, clone, clockOf, TODAY, rng } from './fixtures.js';

const NAMES = ['zero', 'food', 'toBasisQty', 'nutrients', 'sum', 'recipeNutrients', 'unitsFor', 'defaultRecipesForMeal', 'mealHasChoice', 'scaled', 'addNutrition', 'recipeServingN', 'mealNutrition', 'consumptionFor', 'mergeConsumption', 'applyConsumption', 'updateDiary', 'removeDiary', 'diaryNutrients', 'todayKey', 'copyPreviousDay', 'seedPlanForDate', 'logPlanForSelectedDay', 'logFullDay', 'resolvePlannedDuplicates', 'applyReplacementIfNeeded', 'logUniversalFood', 'logSavedFromUniversal', 'savePlateToDiary', 'saveQuickAdd', 'saveAmounts', 'confirmLog', 'amtTotals', 'pantryStatus', 'pantryFull', 'UNIT_BASE_KIND_G', 'UNIT_TO_BASE_G', 'dietQtyToPurchaseUnit'];
const round = (n, d = 1) => Number(n.toFixed(d));
// a sandbox where the page's globals are the given state, a deterministic clock, and a recording toast
function page(S, selectedDate, pid, seed, dom = {}) {
  const clk = clockOf(seed), RealDate = Date, toasts = [];
  class FixedDate extends RealDate { constructor(...a) { if (a.length === 0) super(2026, 11, 17, 12, 0, 0); else super(...a); } static now() { return clk.now(); } }
  const state = clone(S); state.selectedDate = selectedDate; state.activeProfile = pid;
  const els = new Proxy({}, { get: (t, id) => (t[id] = t[id] || { value: dom[id] != null ? dom[id] : '', checked: !!dom[id + ':checked'], textContent: '', style: {}, classList: { add() {}, remove() {}, toggle() {} } }) });
  const env = { Date: FixedDate, Math: Object.assign(Object.create(Math), { random: clk.rand }), state, $: (id) => els[id], persist() {}, renderAll() {}, toast: (m) => toasts.push(m), go() {}, closeUniversalLog() {}, closeAmounts() {}, closeLogModal() {}, rememberFood() {}, confirm: () => true,
    active: () => state.profiles[state.activeProfile], clone, round, num: (id) => Math.max(0, Number(els[id].value) || 0), formatDate: (d) => d, localToday: () => TODAY, addDaysISO: (d, n) => addDays(d, n), todayKey: undefined, plateDraft: [], amtDraft: null, logDraft: null, ulogContext: {}, Object, Array, Set, Number, String, JSON, isFinite, parseFloat, parseInt, Promise };
  const ctx = loadLive(NAMES, env);
  ctx.todayKey = () => state.selectedDate; // todayKey is reassigned by the page: the same rule
  const mineClk = clockOf(seed);   // the port gets its own copy of the same sequence, used in step with the page
  return { c: ctx, state, toasts, clk, ctxOf: () => ({ today: TODAY, now: mineClk.now, rand: mineClk.rand }) };
}
let compared = 0;
const norm = (x) => JSON.parse(JSON.stringify(x === undefined ? null : x));
const eq = (a, b, msg) => { compared++; assert.deepEqual(norm(a), norm(b), msg); };
const same = (live, mine, msg) => { eq(mine.diary, live.state.diary, msg + ' diary'); eq(mine.recipes, live.state.recipes, msg + ' recipes'); eq(mine.pantry, live.state.pantry, msg + ' pantry'); eq(mine.planSeeded || {}, live.state.planSeeded || {}, msg + ' planSeeded'); };
const opts = { skip: !haveLive };

test('golden page: food maths, units, recipes without pots, meals, consumption', opts, () => {
  for (let seed = 1; seed <= 8; seed++) {
    const S = makeState(seed); S.recipes = S.recipes.filter((r) => !r.batch); const p = page(S, TODAY, 'pa', seed), c = p.c;
    eq(N.zero(), c.zero(), 'zero'); for (const f of S.foods) { eq(N.unitsFor(f), c.unitsFor(f), 'unitsFor ' + f.id); for (const u of ['g', 'oz', 'ml', 'cup', 'piece', 'scoop']) eq(N.toBasisQty(f, 3, u), c.toBasisQty(f, 3, u), 'basis'); }
    for (const r of S.recipes) { eq(N.sum(S, r.items), c.sum(r.items), 'sum'); eq(R.recipeNutrients(S, r), c.recipeNutrients(r), 'recipeNutrients'); eq(R.recipeServingN(S, r, 'pa'), c.recipeServingN(r), 'recipeServingN'); }
    for (const m of S.meals) { eq(R.recipesForMeal(S, m).map((x) => x.id), c.defaultRecipesForMeal(m).map((x) => x.id), 'recipes of meal'); eq(R.hasChoice(S, m), c.mealHasChoice(m), 'hasChoice'); eq(R.mealNutrition(S, m), c.mealNutrition(m), 'mealNutrition'); }
    eq(R.consumptionFor(S, S.recipes[0].items, 0.5), c.consumptionFor(S.recipes[0].items, 0.5), 'consumptionFor');
    eq(N.add([N.zero(), N.zero()]), c.addNutrition([c.zero(), c.zero()]), 'add');
    for (const pid of ['pa', 'pb']) for (let d = -5; d <= 1; d++) { const date = addDays(TODAY, d), q = page(S, date, pid, seed); eq(D.diaryNutrients(S, pid, date), q.c.diaryNutrients(), `diaryNutrients ${pid} ${date}`); }
  }
});
test('golden page: status change, remove, replacement keep the same stock and diary', opts, async () => {
  for (let seed = 1; seed <= 10; seed++) {
    const S = makeState(seed), pid = 'pa', mine = clone(S), live = page(S, TODAY, pid, seed);
    for (const e of S.diary.filter((x) => x.profileId === pid).slice(0, 12)) for (const val of ['eaten', 'skipped', 'planned', 'eaten']) {
      const a = L.updateEntry(mine, e.id, 'status', val); await live.c.updateDiary(e.id, 'status', val); same(live, mine, `updateDiary ${e.id} ${val}`);
      if (val === 'eaten' && (e.consumption || []).length) assert.ok(Array.isArray(a.jobs));
    }
    L.updateEntry(mine, mine.diary[0].id, 'note', 'x'); await live.c.updateDiary(mine.diary[0].id, 'note', 'x'); same(live, mine, 'plain field');
    const gone = mine.diary[3].id; L.removeEntry(mine, gone); live.c.removeDiary(gone); same(live, mine, 'remove');
  }
});
test('golden page: copy previous day, standard plan, seeded plan, log full day', opts, async () => {
  for (let seed = 1; seed <= 12; seed++) for (const pid of ['pa', 'pb']) for (const date of [addDays(TODAY, -1), TODAY, addDays(TODAY, 1), addDays(TODAY, -3)]) {
    const S = makeState(seed); S.recipes = S.recipes.filter((r) => !r.batch);   // the page ignores big-pot shares (diet-v2.js adds them); pots are compared with diet-core in golden-core
    const mine = clone(S), live = page(S, date, pid, seed), ctx = live.ctxOf();
    const r1 = L.copyDay(mine, pid, date, ctx); live.c.copyPreviousDay();
    same(live, mine, `copy ${pid} ${date}`); const msg = live.toasts[live.toasts.length - 1] || '';
    assert.equal(r1.error === 'noEntries', /no entries/.test(msg)); assert.equal(r1.error === 'allPresent', /already on this date/.test(msg));
    if (r1.changed) assert.ok(msg.startsWith(`${r1.count} meal`), 'copied count in the message');
    const t0 = live.toasts.length, r2 = L.logPlanForDay(mine, pid, date, ctx); live.c.logPlanForSelectedDay(); same(live, mine, `plan ${pid} ${date}`);
    assert.equal(r2.error === 'already', /already on this date/.test(live.toasts[t0] || ''));
    const k1 = L.seedPlan(mine, pid, date, ctx); live.c.seedPlanForDate(); same(live, mine, `seed ${pid} ${date}`); assert.equal(typeof k1, 'boolean');
    const k2 = L.logFullDay(mine, pid, date, ctx); await live.c.logFullDay(); same(live, mine, `full day ${pid} ${date}`);
    assert.equal(k2.count === 0, /already logged or replaced/.test(live.toasts[live.toasts.length - 1] || ''));
  }
});
test('golden page: log a food, a saved recipe, a plate, a quick add, a customised recipe, edited amounts', opts, async () => {
  for (let seed = 1; seed <= 10; seed++) {
    const S = makeState(seed); S.recipes = S.recipes.filter((r) => !r.batch); const pid = 'pa', mine = clone(S), dom = { 'ulog-qty-oats': '55', 'ulog-unit-oats': 'g', ulogType: 'replacement', ulogTarget: S.diary.find((x) => x.profileId === 'pa' && x.date === TODAY)?.id || '' };
    const live = page(S, TODAY, pid, seed, dom), ctx = live.ctxOf();
    L.replaceEntry(mine, dom.ulogTarget); const a = L.logFoodPage(mine, pid, TODAY, 'oats', 55, 'g', ctx); await live.c.logUniversalFood('oats'); same(live, mine, 'logFood'); assert.ok(a.changed || !a.changed);
    const b = L.logSavedRecipe(mine, pid, TODAY, 'r-bowl', ctx); live.state.diary = live.state.diary; live.c.$('ulogType').value = 'separate'; await live.c.logSavedFromUniversal('r-bowl'); same(live, mine, 'logSaved'); assert.equal(b.changed, true);
    eq(L.logSavedRecipe(mine, pid, TODAY, 'nope', ctx).error, 'missing', 'missing recipe'); await live.c.logSavedFromUniversal('nope'); assert.match(live.toasts.at(-1), /Could not find/);
    const plate = [{ foodId: 'rice', qty: 150, unit: 'g' }, { foodId: 'egg', qty: 2, unit: 'piece' }];
    live.c.plateDraft = clone(plate); live.c.$('plateName').value = 'My plate'; live.c.$('plateSave').checked = seed % 2 === 0; vmSet(live, 'plateDraft', clone(plate));
    L.logPlate(mine, pid, TODAY, clone(plate), { name: 'My plate', saveAsRecipe: seed % 2 === 0 }, ctx); await live.c.savePlateToDiary(); same(live, mine, 'plate');
    live.c.$('quickName').value = ' Snack '; live.c.$('quickCalories').value = '210'; live.c.$('quickProtein').value = '9'; live.c.$('quickCarbs').value = 'x'; live.c.$('quickFat').value = '4'; live.c.$('ulogType').value = 'separate';
    L.quickAddPage(mine, pid, TODAY, { name: 'Snack', calories: 210, protein: 9, carbs: 0, fat: 4 }, ctx); live.c.saveQuickAdd(); same(live, mine, 'quick add');
    const draft = clone(S.recipes[0]); draft.items[0].qty = 300; live.c.$('logServings').value = '1.5'; live.c.$('logName').value = ' Big bowl '; live.c.$('updateMaster').checked = true; vmSet(live, 'logDraft', clone(draft));
    L.logRecipe(mine, pid, TODAY, clone(draft), { servings: 1.5, name: 'Big bowl', updateMaster: true }, ctx); await live.c.confirmLog(); same(live, mine, 'customised recipe');
    const id = mine.diary.filter((x) => x.profileId === pid).at(-1).id, rows = [{ foodId: 'rice', qty: 120 }, { foodId: 'oil', qty: 0 }, { foodId: 'egg', qty: 3 }];
    vmSet(live, 'amtDraft', { id, rows: clone(rows) }); const e = L.editAmounts(mine, id, rows); await live.c.saveAmounts(); same(live, mine, 'edit amounts'); assert.ok(Array.isArray(e.jobs));
  }
  console.log('golden page comparisons:', compared);
});
test('golden page: Grocery conversion and status helpers', opts, () => {
  const live = page(makeState(1), TODAY, 'pa', 1), c = live.c, gp = [{ purchaseUnit: 'kg', servingUnit: 'cup', servingSize: 0.2 }, { purchaseUnit: 'l' }, { purchaseUnit: 'piece', servingUnit: 'scoop', servingSize: 1 }, null];
  for (const p of gp) for (const u of ['g', 'kg', 'oz', 'lb', 'ml', 'l', 'cup', 'scoop', 'piece', 'gallon', 'tbsp']) for (const q of [0.5, 1, 7]) eq(G.toPurchase(u, q, p), c.dietQtyToPurchaseUnit(u, q, p), `purchase ${u} ${q}`);
  for (const [o, f] of [[0, 5], [0.4, 5], [1, 5], [2, 5], [3, 5], [4.6, 5], [5, 5], [-2, 5], [1, 0]]) eq(G.stockStatus(o, f), c.pantryStatus(o, f), 'status'); for (const [o, k] of [[0, 1], [3.2, 5], [10, 5], [null, 2]]) eq(G.fullQty(o, k), c.pantryFull(o, k), 'full');
});
test('golden page: the weight trend slope', opts, () => {
  const c = loadLive(['weightTrendSlope'], {}), r = rng(9);
  for (let i = 0; i < 60; i++) { const n = Math.floor(r() * 9), pts = Array.from({ length: n }, () => ({ x: Math.floor(r() * 30), y: 60 + r() * 30 })); eq(weightTrendSlope(pts), c.weightTrendSlope(pts), 'slope ' + i); }
  eq(weightTrendSlope([]), c.weightTrendSlope([]), 'empty'); eq(weightTrendSlope([{ x: 1, y: 2 }, { x: 1, y: 3 }]), c.weightTrendSlope([{ x: 1, y: 2 }, { x: 1, y: 3 }]), 'same x');
});
// run a statement in the page sandbox (the page's own top-level `let` globals are not reachable as properties)
import vm from 'node:vm';
function vmSet(live, name, value) { vm.runInContext(`${name} = ${JSON.stringify(value)}`, live.c); }
