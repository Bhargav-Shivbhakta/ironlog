// Changing the diary. Port of assets/diet-core.js (seedPlan, setStatus, logMealWith, undoLogMealWith, quickAdd, logFood, removeEntry, setNote)
// and apps/diet.html (copyPreviousDay, logPlanForSelectedDay, logFullDay, updateDiary, confirmLog, logSavedFromUniversal,
// logUniversalFood, savePlateToDiary, saveQuickAdd, saveAmounts).
// Every function changes the Diet state S it is given (a copy loaded from the store) and returns {changed, jobs, ...}:
// `jobs` are what the Grocery hand-off has to take from stock (see grocery.js). The engine writes the difference back.
// ctx = {today: 'YYYY-MM-DD', now: () => ms, rand: () => [0,1)} so ids and dates are testable; the live code read the clock.
import { addDays } from '../time/civil.js';
import { add, findFood, round, sum, toBasisQty, zero } from './nutrition.js';
import { applyConsumption, consumptionFor, consumptionOfRecipes, isPot, mealNutrition, potPlateG, recipeNutrients, recipeServingN, recipesForMeal } from './recipes.js';
import { statusOf } from './diary.js';
import { planRows } from './plan-rows.js';

const r36 = (ctx, a, b) => ctx.rand().toString(36).slice(a, b);
// One id per entry, in the original's 'd-<ms>' form: if that id is already in the diary (two logs in the same millisecond), the next free millisecond is used, so neither overwrites the other.
const entryId = (S, ctx) => { const used = new Set((S.diary || []).map((x) => x.id)), mine = ctx.issued; let t = ctx.now(); while (used.has('d-' + t) || (mine && mine.has('d-' + t))) t++; if (mine) mine.add('d-' + t); return 'd-' + t; };
const clone = (x) => JSON.parse(JSON.stringify(x));
const mine = (S, pid, date) => (S.diary || []).filter((x) => x.date === date && x.profileId === pid);

// Plan of a day, once per person and date; deleting a planned row sticks. Only today and later; seeds older than 14 days are dropped.
export function seedPlan(S, pid, date, ctx) {
  if (!S.meals || !S.diary || !date || date < ctx.today) return false;
  S.planSeeded = S.planSeeded || {};
  const k = pid + '|' + date; if (S.planSeeded[k]) return false;
  S.planSeeded[k] = true;
  const old = addDays(ctx.today, -14); Object.keys(S.planSeeded).forEach((x) => { if (x.split('|')[1] < old) delete S.planSeeded[x]; });
  planRows(S, pid, date).forEach((p) => {
    S.diary.push({ id: 'd-plan-' + ctx.now() + '-' + p.i + '-' + r36(ctx, 2, 6), date, profileId: pid, mealId: p.m.id, name: p.name, detail: p.detail, icon: p.icon, servings: 1, recipeServings: 1, nutrition: p.nutrition, status: 'planned', note: '', consumption: consumptionOfRecipes(S, p.rs, pid), quick: true });
  });
  return true;
}
const findRow = (S, pid, date, rowKey) => rowKey.indexOf('v:') === 0
  ? (S.diary || []).find((x) => x.date === date && x.profileId === pid && x.mealId === rowKey.slice(2) && !x.replaced)
  : (S.diary || []).find((x) => x.id === rowKey);
// eaten <-> planned <-> skipped for one row (a planned row that does not exist yet is created first).
export function setStatus(S, pid, date, rowKey, val, ctx) {
  const out = { jobs: [], changed: false, id: null, was: null };
  seedPlan(S, pid, date, ctx);
  const e = findRow(S, pid, date, rowKey); if (!e) return out;
  const was = statusOf(e); out.id = e.id; out.was = was;
  if (was === val) return out;
  if (was === 'eaten' && val !== 'eaten') applyConsumption(S, e.consumption || [], 1);
  if (was !== 'eaten' && val === 'eaten') {
    applyConsumption(S, e.consumption || [], -1);
    if ((e.consumption || []).length) out.jobs.push({ items: e.consumption.map((c) => ({ foodId: c.foodId, qty: c.qty, unit: (findFood(S, c.foodId) || {}).unit || 'g' })) });
  }
  e.status = val; out.changed = true; return out;
}
// The page's own change of one field of one entry (apps/diet.html updateDiary): same stock rule when the status changes.
export function updateEntry(S, id, key, val) {
  const e = (S.diary || []).find((x) => x.id === id); if (!e) return { changed: false, jobs: [] };
  const was = e.status || 'eaten'; let jobs = [];
  if (key === 'status') {
    if (was === 'eaten' && val !== 'eaten') applyConsumption(S, e.consumption || [], 1);
    if (was !== 'eaten' && val === 'eaten') { applyConsumption(S, e.consumption || [], -1); if ((e.consumption || []).length) jobs = [{ items: e.consumption.map((c) => ({ foodId: c.foodId, qty: c.qty, unit: (findFood(S, c.foodId) || {}).unit || 'g' })) }]; }
  }
  e[key] = val; return { changed: true, jobs };
}
const replacePlanned = (S, pid, date, name) => mine(S, pid, date).filter((x) => x.name === name && x.status === 'planned' && !x.replaced).forEach((x) => { x.replaced = true; });
// A choice meal logged with what you actually had (replaces the planned row).
export function logMealWith(S, pid, date, mealId, recipes, ctx) {
  const m = (S.meals || []).find((x) => x.id === mealId); if (!m || !recipes.length) return { jobs: [], changed: false };
  seedPlan(S, pid, date, ctx);
  const n = add(recipes.map((r) => recipeServingN(S, r, pid))), c = consumptionOfRecipes(S, recipes, pid);
  applyConsumption(S, c, -1); replacePlanned(S, pid, date, m.name);
  const id = 'd-' + ctx.now() + '-' + r36(ctx, 2, 5);
  S.diary.push({ id, date, profileId: pid, mealId: m.id, name: m.name, detail: recipes.map((r) => (isPot(r) ? r.name + ' (' + Math.round(potPlateG(S, r, pid)) + ' g)' : r.name)).join(' + '), icon: m.icon, servings: 1, recipeServings: 1, nutrition: n, status: 'eaten', note: '', consumption: c });
  return { jobs: recipes.map((r) => ({ items: r.items })), changed: true, id };
}
export function undoLogMealWith(S, pid, date, mealId, id) {
  const e = (S.diary || []).find((x) => x.id === id); if (!e) return;
  applyConsumption(S, e.consumption || [], 1); S.diary = S.diary.filter((x) => x.id !== id);
  const m = (S.meals || []).find((x) => x.id === mealId);
  mine(S, pid, date).filter((x) => m && x.name === m.name && x.replaced).forEach((x) => { delete x.replaced; });
}
// Quick add: numbers only. `core` keeps the Hub's shape (sugar, satFat, icon); `page` is the Diet page's quick-add form.
export function quickAdd(S, pid, date, o, ctx) {
  const n = zero(); n.calories = +o.kcal || 0; n.protein = +o.protein || 0; n.carbs = +o.carbs || 0; n.fat = +o.fat || 0; n.sugar = +o.sugar || 0; n.satFat = +o.satFat || 0;
  const id = 'd-q-' + ctx.now() + '-' + r36(ctx, 2, 5);
  S.diary.push({ id, date, profileId: pid, name: String(o.name || 'Food').slice(0, 60), detail: 'Quick add', icon: o.icon || '➕', servings: 1, recipeServings: 1, nutrition: n, status: 'eaten', note: '', consumption: [] });
  return { id, jobs: [], changed: true };
}
export function quickAddPage(S, pid, date, o, ctx) {
  const n = Object.assign(zero(), { calories: +o.calories || 0, protein: +o.protein || 0, carbs: +o.carbs || 0, fat: +o.fat || 0 });
  const id = entryId(S, ctx);
  S.diary.push({ id, date, profileId: pid, name: o.name || 'Quick add', detail: 'Quick add · estimated', icon: '🍽️', servings: 1, recipeServings: 1, nutrition: n, status: 'eaten', note: '', consumption: [] });
  return { id, jobs: [], changed: true };
}
// "Replacement": call this first when the new entry replaces a planned one; the old one is marked, not deleted (apps/diet.html applyReplacementIfNeeded).
export function replaceEntry(S, id) { const o = (S.diary || []).find((x) => x.id === id); if (o) o.replaced = true; return !!o; }
export function logFood(S, pid, date, f, qty, unit, label, ctx) {
  const items = [{ foodId: f.id, qty, unit }], n = sum(S, items), c = consumptionFor(S, items, 1);
  applyConsumption(S, c, -1);
  const id = 'd-f-' + ctx.now() + '-' + r36(ctx, 2, 5);
  S.diary.push({ id, date, profileId: pid, name: label || f.name, detail: qty + ' ' + unit, icon: '🥤', servings: 1, recipeServings: 1, nutrition: n, status: 'eaten', note: '', consumption: c });
  return { id, jobs: [{ items }], changed: true, n };
}
// One food from the food list, the way the Diet page's search logs it.
export function logFoodPage(S, pid, date, foodId, qty, unit, ctx) {
  const f = findFood(S, foodId); if (!f || !(qty > 0)) return { jobs: [], changed: false };
  const item = { foodId, qty, unit }, c = consumptionFor(S, [item], 1); applyConsumption(S, c, -1);
  const id = entryId(S, ctx);
  S.diary.push({ id, date, profileId: pid, name: f.name, detail: `${round(toBasisQty(f, qty, unit), 1)} ${f.unit}`, icon: '🍽️', servings: 1, recipeServings: 1, nutrition: sum(S, [item]), status: 'eaten', note: '', consumption: c });
  return { id, jobs: [{ items: [item] }], changed: true };
}
export function logSavedRecipe(S, pid, date, recipeId, ctx) {
  const r = (S.recipes || []).find((x) => x.id === recipeId);
  if (!r) return { jobs: [], changed: false, error: 'missing' };
  if (!r.items || !r.items.length) return { jobs: [], changed: false, error: 'noItems' };
  const c = consumptionFor(S, r.items, 1 / (r.servings || 1)); applyConsumption(S, c, -1);
  const id = entryId(S, ctx);
  S.diary.push({ id, date, profileId: pid, recipeId: r.id, name: r.name, detail: 'Saved recipe', icon: '🍽️', servings: 1, recipeServings: r.servings, nutrition: recipeNutrients(S, r), status: 'eaten', note: '', consumption: c });
  return { id, jobs: [r], changed: true };
}
// A recipe logged with changed servings / amounts ("Review & log"). `draft` is the edited copy of the recipe.
export function logRecipe(S, pid, date, draft, { servings, name, updateMaster }, ctx) {
  if (!draft || !draft.items.length) return { jobs: [], changed: false, error: 'noItems' };
  servings = Math.max(0.25, +servings || 1); name = (name || '').trim() || draft.name;
  const factor = servings / (draft.servings || 1), c = consumptionFor(S, draft.items, factor); draft.name = name;
  if (updateMaster) S.recipes = S.recipes.map((r) => (r.id === draft.id ? clone(draft) : r));
  applyConsumption(S, c, -1);
  const id = entryId(S, ctx);
  S.diary.push({ id, date, profileId: pid, recipeId: draft.id, name, detail: 'Customized recipe', icon: '🍽️', servings, nutrition: recipeNutrients(S, draft), recipeServings: draft.servings, status: 'eaten', note: '', consumption: c });
  return { id, jobs: [draft], changed: true };
}
export function logPlate(S, pid, date, plate, { name, saveAsRecipe }, ctx) {
  if (!plate.length) return { jobs: [], changed: false, error: 'empty' };
  name = (name || '').trim() || 'Custom plate';
  const n = sum(S, plate), c = consumptionFor(S, plate, 1); applyConsumption(S, c, -1);
  if (saveAsRecipe) S.recipes.push({ id: 'r-' + ctx.now(), profileId: pid, name, servings: 1, method: '', items: clone(plate) });
  const id = entryId(S, ctx);
  S.diary.push({ id, date, profileId: pid, name, detail: 'Custom plate', icon: '🍽️', servings: 1, recipeServings: 1, nutrition: n, status: 'eaten', note: '', consumption: c });
  return { id, jobs: [{ items: plate }], changed: true };
}
// Everything on the plan that is not yet eaten or replaced, logged as eaten (page "Log full day").
export function logFullDay(S, pid, date, ctx) {
  const ms = (S.meals || []).filter((m) => m.profileId === pid && !mine(S, pid, date).some((x) => x.name === m.name && ((x.status || 'eaten') === 'eaten' || x.replaced)));
  if (!ms.length) return { jobs: [], changed: false, count: 0 };
  const jobs = [];
  ms.forEach((m, i) => {
    const rs = recipesForMeal(S, m), c = consumptionOfRecipes(S, rs, pid);   // pot-aware, as diet-v2.js makes the page; the same numbers for recipes that are not pots
    applyConsumption(S, c, -1); replacePlanned(S, pid, date, m.name);
    S.diary.push({ id: `d-${ctx.now()}-${i}`, date, profileId: pid, mealId: m.id, name: m.name, detail: rs.map((r) => r.name).join(' + '), icon: m.icon, servings: 1, recipeServings: 1, nutrition: mealNutrition(S, m), status: 'eaten', note: '', consumption: c });
    jobs.push(...rs);
  });
  return { jobs, changed: true, count: ms.length };
}
// Copy the previous day's entries onto `date` as planned (skips names already there).
export function copyDay(S, pid, date, ctx) {
  const old = mine(S, pid, addDays(date, -1)), names = new Set(mine(S, pid, date).map((x) => x.name));
  const toCopy = old.filter((x) => !names.has(x.name));
  if (!old.length) return { changed: false, count: 0, error: 'noEntries' };
  if (!toCopy.length) return { changed: false, count: 0, error: 'allPresent' };
  toCopy.forEach((x, i) => S.diary.push({ ...clone(x), id: `d-copy-${ctx.now()}-${i}`, date, status: 'planned', note: 'Copied from previous day' }));
  return { changed: true, count: toCopy.length };
}
// Put the standard meal plan on a date as planned rows (skips names already there).
export function logPlanForDay(S, pid, date, ctx) {
  const names = new Set(mine(S, pid, date).map((x) => x.name)), toAdd = (S.meals || []).filter((m) => m.profileId === pid && !names.has(m.name));
  if (!toAdd.length) return { changed: false, count: 0, error: 'already' };
  toAdd.forEach((m, i) => {
    const rs = recipesForMeal(S, m), c = consumptionOfRecipes(S, rs, pid);
    S.diary.push({ id: `d-plan-${ctx.now()}-${i}`, date, profileId: pid, mealId: m.id, name: m.name, detail: rs.map((r) => r.name).join(' + '), icon: m.icon, servings: 1, recipeServings: 1, nutrition: mealNutrition(S, m), status: 'planned', note: '', consumption: c, quick: true });
  });
  return { changed: true, count: toAdd.length };
}
// One meal of the standing plan put back on a day as planned (the "My plan" tab: a meal that was removed from the day).
export function addPlanMeal(S, pid, date, mealId, ctx) {
  const m = (S.meals || []).find((x) => x.id === mealId && x.profileId === pid); if (!m) return { changed: false, error: 'missing' };
  if (mine(S, pid, date).some((x) => x.name === m.name && !x.replaced)) return { changed: false, error: 'already' };
  const rs = recipesForMeal(S, m), c = consumptionOfRecipes(S, rs, pid), id = `d-plan-${ctx.now()}-${r36(ctx, 2, 5)}`;
  S.diary.push({ id, date, profileId: pid, mealId: m.id, name: m.name, detail: rs.map((r) => r.name).join(' + '), icon: m.icon, servings: 1, recipeServings: 1, nutrition: mealNutrition(S, m), status: 'planned', note: '', consumption: c, quick: true });
  return { changed: true, id };
}
// The meal plan's choice for one meal on one day: the planned row takes the chosen recipes (an eaten row is never changed); no row yet means a new planned row.
export function applyChoice(S, pid, date, mealId, recipeIds, ctx) {
  const m = (S.meals || []).find((x) => x.id === mealId && x.profileId === pid), rs = recipeIds.map((id) => (S.recipes || []).find((r) => r.id === id)).filter(Boolean);
  if (!m || !rs.length) return { changed: false, error: 'missing' };
  seedPlan(S, pid, date, ctx);
  const n = add(rs.map((r) => recipeServingN(S, r, pid))), c = consumptionOfRecipes(S, rs, pid), detail = rs.map((r) => r.name).join(' + '), e = mine(S, pid, date).find((x) => x.mealId === mealId && !x.replaced);
  if (e && statusOf(e) !== 'planned') return { changed: false, error: 'notPlanned' };
  if (e) Object.assign(e, { detail, nutrition: n, consumption: c });
  else S.diary.push({ id: `d-plan-${ctx.now()}-${r36(ctx, 2, 5)}`, date, profileId: pid, mealId, name: m.name, detail, icon: m.icon, servings: 1, recipeServings: 1, nutrition: n, status: 'planned', note: '', consumption: c, quick: true });
  return { changed: true };
}
export function removeEntry(S, id) {
  const e = (S.diary || []).find((x) => x.id === id); if (!e) return false;
  if (statusOf(e) === 'eaten') applyConsumption(S, e.consumption || [], 1);
  S.diary = S.diary.filter((x) => x.id !== id); return true;
}
export function setNote(S, id, note) { const e = (S.diary || []).find((x) => x.id === id); if (!e) return false; e.note = String(note || '').slice(0, 200); return true; }
// Edit the real amounts of one entry (page "Edit amounts"). Returns the Grocery difference as one job.
export function editAmounts(S, id, rows) {
  const x = (S.diary || []).find((d) => d.id === id); if (!x) return { changed: false, jobs: [] };
  const old = (x.consumption || []).map((c) => ({ foodId: c.foodId, qty: c.qty })), nu = rows.filter((r) => r.qty > 0).map((r) => ({ foodId: r.foodId, qty: r.qty }));
  const eaten = (x.status || 'eaten') === 'eaten' && !x.replaced;
  if (eaten) { applyConsumption(S, old, 1); applyConsumption(S, nu, -1); }
  x.consumption = nu; x.nutrition = sum(S, nu.map((r) => ({ foodId: r.foodId, qty: r.qty, unit: (findFood(S, r.foodId) || {}).unit }))); x.servings = 1; x.recipeServings = 1; x.edited = true;
  if (nu.length === 1) { const f = findFood(S, nu[0].foodId); if (f && /^[\d.]+ \S+$/.test(x.detail || '')) x.detail = `${round(nu[0].qty, 1)} ${f.unit}`; }
  const delta = {}; old.forEach((c) => { delta[c.foodId] = (delta[c.foodId] || 0) - c.qty; }); nu.forEach((c) => { delta[c.foodId] = (delta[c.foodId] || 0) + c.qty; });
  const items = Object.keys(delta).filter((fid) => Math.abs(delta[fid]) > 1e-9 && (findFood(S, fid) || {}).groceryProductId).map((fid) => ({ foodId: fid, qty: delta[fid], unit: findFood(S, fid).unit }));
  return { changed: true, jobs: eaten && items.length ? [{ items }] : [] };
}
