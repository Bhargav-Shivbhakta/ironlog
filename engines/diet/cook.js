// Cook together: one meal for any number of people, each with their own allergies. Pure.
// people = [{id, name, allergies: {answered, none, items}, kcal?}] (kcal = what that person wants from this meal; blank = one serving).
// A recipe is "ok for everyone" only when nobody has a red or amber finding. The first person who is not safe is named; we never say "free of".
import { allergenCheck, hasAnswered } from './allergen.js';
import { findFood } from './nutrition.js';
import { recipeServingN } from './recipes.js';
import { needOf } from './meal-plan.js';

const foodsOf = (S, r) => (r.items || []).map((it) => ({ ...(findFood(S, it.foodId) || { name: it.foodId }), id: it.foodId, source: (findFood(S, it.foodId) || {}).source || 'recipe' }));
const q = (n) => Math.round(n * 4) / 4;
// How many servings each person takes: their wish in kcal over one serving's kcal, in quarters, between a half and three.
export function portionsFor(S, r, people) {
  const one = recipeServingN(S, r).calories || 0;
  return people.map((p) => ({ id: p.id, name: p.name, servings: p.kcal > 0 && one > 0 ? Math.min(3, Math.max(0.5, q(p.kcal / one))) : 1 }));
}
export function checkRecipe(S, r, people) {
  const items = foodsOf(S, r), per = people.map((p) => {
    const c = p.confirm ? { level: 'confirm', lines: [] } : hasAnswered(p.allergies) ? allergenCheck(p.allergies, items) : { level: 'unanswered', lines: [] };
    return { id: p.id, name: p.name, level: c.level, lines: p.confirm ? ['Ask ' + p.name + ' to confirm this meal.'] : c.lines.map((l) => l.bold + ' ' + l.rest) };
  });
  const worst = per.some((x) => x.level === 'red') ? 'red' : per.some((x) => x.level === 'amber' || x.level === 'unanswered' || x.level === 'confirm') ? 'amber' : 'none';
  return { recipeId: r.id, name: r.name, per, worst, ok: worst === 'none' };
}
// What to buy for the pot: the per-serving need of the recipe times all the servings, per food.
export function shoppingFor(S, r, portions) {
  const total = portions.reduce((s, x) => s + x.servings, 0), need = needOf(S, r), out = [];
  for (const id of Object.keys(need)) { const f = findFood(S, id); out.push({ foodId: id, name: f ? f.name : id, qty: Math.round(need[id] * total * 10) / 10, unit: f ? f.unit : '' }); }
  return { servings: total, lines: out };
}
export function cookTogether(S, people, recipes = S.recipes || [], { pots = false } = {}) {
  const rs = recipes.filter((r) => (r.items || []).length && (pots || !(r.batch && r.batch.on))), checked = rs.map((r) => checkRecipe(S, r, people));
  return { people: people.length, ok: checked.filter((c) => c.ok), maybe: checked.filter((c) => c.worst === 'amber'), blocked: checked.filter((c) => c.worst === 'red') };
}
