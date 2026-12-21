// Cook together: both people's meal for one slot, side by side (DIET-060 to 068, WID-197/198). Ported from apps/diet.html (cookSlots, cookDefaultSlot, cookQty, renderCook totals)
// and assets/app.js (the Hub Cook widget). S is the Diet state {foods, recipes, meals, profiles}; nothing is changed here. Big-pot maths is Diet's (engines/diet/recipes.js).
import { findFood } from '../diet/nutrition.js';
import { recipeServingN, isPot, potPlateG, potShare, potMeals } from '../diet/recipes.js';

export const SLOT_ORDER = ['After gym', 'Breakfast', 'Lunch', 'Snack', 'Dinner'];
export function cookSlots(meals) {
  const out = []; (meals || []).forEach((m) => { if (!out.includes(m.slot)) out.push(m.slot); });
  return out.sort((a, b) => { const ia = SLOT_ORDER.indexOf(a), ib = SLOT_ORDER.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
}
export function cookDefaultSlot(slots, hour) { const want = hour < 10 ? 'Breakfast' : hour < 15 ? 'Lunch' : hour < 18 ? 'Snack' : 'Dinner'; return slots.includes(want) ? want : slots[0]; }
export const cookQty = (q) => String(Math.round(q * 10) / 10);

// one person's meals for the slot and their recipes
const recipesOf = (S, m) => (m.recipeIds || []).map((id) => (S.recipes || []).find((r) => r.id === id)).filter(Boolean);
// What to buy / take out for both: every non-pot recipe's items per serving, summed by name and unit (the live "you need in total" line)
export function cookTotals(S, slot) {
  const tot = {};
  for (const pid of Object.keys(S.profiles || {})) for (const m of (S.meals || []).filter((x) => x.profileId === pid && x.slot === slot))
    recipesOf(S, m).filter((r) => !(r.batch && r.batch.on)).forEach((r) => (r.items || []).forEach((it) => { const f = findFood(S, it.foodId), key = (f ? f.name : it.foodId) + '|' + (it.unit || ''); tot[key] = (tot[key] || 0) + it.qty / (r.servings || 1); }));
  return Object.keys(tot).map((k) => { const [name, unit] = k.split('|'); return { name, unit, qty: tot[k] }; });
}
export const totalsText = (list) => (list.length ? 'Cooking for both, you need in total: ' + list.map((t) => t.name + ' ' + cookQty(t.qty) + ' ' + t.unit).join(' · ') : '');

// "Protein 45 g+" / "Under 500 kcal" in a meal's rule text -> a check; anything else is shown without one
export function parseRule(text) {
  const t = String(text || ''); let m;
  if ((m = /(?:under|below|max(?:imum)?|less than)\s*(\d+)\s*kcal/i.exec(t))) return { text: t, key: 'kcal', limit: +m[1], atLeast: false };
  if ((m = /protein\s*(\d+)\s*g\s*\+?/i.exec(t)) || (m = /(\d+)\s*g\s*\+?\s*protein/i.exec(t))) return { text: t, key: 'protein', limit: +m[1], atLeast: true };
  return t ? { text: t, key: null } : null;
}
export const ruleOk = (rule, n) => (!rule || !rule.key ? null : rule.atLeast ? n[rule.key] >= rule.limit : n[rule.key] < rule.limit);

// The plate of one person: what to serve, in the unit people use (grams from the pot, or the main ingredient), kcal and protein, the rule
export function plateOf(S, pid, slot) {
  const m = (S.meals || []).find((x) => x.profileId === pid && x.slot === slot), pr = (S.profiles || {})[pid] || {};
  if (!m) return { pid, name: pr.name || pid, has: false };
  const recs = recipesOf(S, m); let kcal = 0, protein = 0, carbs = 0, fat = 0, items = [];
  for (const r of recs) { const n = recipeServingN(S, r, pid); kcal += n.calories || 0; protein += n.protein || 0; carbs += n.carbs || 0; fat += n.fat || 0; if (!isPot(r)) { const per = r.servings || 1; (r.items || []).forEach((it) => { const f = findFood(S, it.foodId); items.push({ name: f ? f.name : it.foodId, qty: it.qty / per, unit: it.unit || '' }); }); } }
  const pot = recs.find(isPot) || null, grams = pot ? Math.round(potPlateG(S, pot, pid)) : 0, rule = parseRule(m.rule), nut = { kcal, protein };
  return { pid, name: pr.name || pid, has: true, mealId: m.id, time: m.time, recipeIds: recs.map((r) => r.id), recipeName: recs.map((r) => r.name).join(' + '), kcal: Math.round(kcal), protein: Math.round(protein), carbs: Math.round(carbs), fat: Math.round(fat), items, pot: pot ? { id: pot.id, emptyG: +pot.batch.potG || 0, name: pot.name, grams, cooked: !!(+pot.batch.cookedG), share: potShare(S, pot, pid), meals: potMeals(pot) } : null, rule, ruleOk: ruleOk(rule, nut), method: recs.map((r) => r.method).filter(Boolean) };
}
export function cookModel(S, slot, hour) {
  const slots = cookSlots(S.meals), sl = slot && slots.includes(slot) ? slot : cookDefaultSlot(slots, hour), people = Object.keys(S.profiles || {}).map((pid) => plateOf(S, pid, sl));
  const pot = people.map((p) => p.pot).find(Boolean) || null;
  return { slots, slot: sl, people, totals: cookTotals(S, sl), dish: people.find((p) => p.has) ? people.find((p) => p.has).recipeName : '', pot, method: people.flatMap((p) => p.method).filter((v, i, a) => a.indexOf(v) === i) };
}
// Cooked weight of a big pot: typed weight, or weight in the pot minus the empty pot. Returns grams or an error.
export function cookedWeight(typed, inPot, emptyPotG) {
  const v = parseFloat(String(typed || '').replace(/,/g, '')); if (!(v > 0)) return { error: 'Enter the weight in grams' };
  const c = Math.round(inPot ? v - (emptyPotG || 0) : v); return c > 0 ? { grams: c } : { error: 'That is less than the empty pot' };
}
