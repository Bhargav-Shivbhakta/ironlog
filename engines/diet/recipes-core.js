// Recipes, servings, big-pot shares and meals (what the Today peek needs; what eating uses up is recipes-use.js, and recipes.js is both). Port of assets/diet-core.js (the pot-aware version that
// diet-v2.js uses) and apps/diet.html (defaultRecipesForMeal, mealHasChoice, recipeServingN, mealNutrition, consumptionFor, mergeConsumption).
// S is the Diet state: {foods, recipes, meals, profiles, ...}. Nothing is changed here.
import { add, findFood, scaled, sum, toBasisQty } from './nutrition-core.js';

export const isPot = (r) => !!(r && r.batch && r.batch.on);
const recipeById = (S, id) => (S.recipes || []).find((r) => r.id === id);

// Share of a pot a person eats: their own split, else in proportion to their calorie goal (2000 when none).
export function potShare(S, r, pid) {
  const b = (r && r.batch) || {}, ids = Object.keys((S && S.profiles) || {});
  if (!pid || ids.indexOf(pid) < 0) return 0;
  if (b.split && b.split[pid] != null && !isNaN(+b.split[pid])) return Math.max(0, Math.min(100, +b.split[pid])) / 100;
  const cal = (p) => +((((S.profiles[p] || {}).goals) || {}).calories) || 2000, tot = ids.reduce((a, p) => a + cal(p), 0);
  return tot ? cal(pid) / tot : 1 / ids.length;
}
export const potMeals = (r) => { const b = (r && r.batch) || {}; return Math.max(1, (+b.days || 1) * (+b.perDay || 1)); };
export function servingsFor(S, r, pid) {
  if (isPot(r) && pid) { const sh = potShare(S, r, pid); return sh > 0 ? potMeals(r) / sh : Infinity; }
  return r.servings || 1;
}
export const potPlateG = (S, r, pid) => (isPot(r) ? (+r.batch.cookedG || 0) * potShare(S, r, pid) / potMeals(r) : 0);
export const recipeNutrients = (S, r) => sum(S, r.items);
export const recipeServingN = (S, r, pid) => scaled(sum(S, r.items), 1 / servingsFor(S, r, pid));

// The recipes of a meal; of a "choice" group only the first is the default.
export function recipesForMeal(S, m) {
  const seen = {};
  return (m.recipeIds || []).map((id) => recipeById(S, id)).filter(Boolean).filter((r) => {
    if (!r.group) return true;
    if (seen[r.group]) return false;
    seen[r.group] = true; return true;
  });
}
export const mealNutrition = (S, m) => add(recipesForMeal(S, m).map((r) => recipeServingN(S, r, m.profileId)));
export function hasChoice(S, m) {
  const c = {};
  for (const id of m.recipeIds || []) { const r = recipeById(S, id); if (r && r.group) c[r.group] = (c[r.group] || 0) + 1; }
  return Object.keys(c).some((k) => c[k] >= 2);
}
export function choices(S, m) {
  const fixed = [], groups = {};
  for (const id of m.recipeIds || []) { const r = recipeById(S, id); if (!r) continue; if (r.group) (groups[r.group] = groups[r.group] || []).push(r); else fixed.push(r); }
  return { fixed, groups };
}
