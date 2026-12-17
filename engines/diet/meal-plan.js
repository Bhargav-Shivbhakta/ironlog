// The meal plan from what is at home, with a money limit. Pure. Port of nothing: new (diet-next 3 and 4, AUT-033 and AUT-034 rules fallback).
// S = Diet state {foods, recipes, meals, profiles}. food.price = cost of one `basis` amount; a food with no price costs nothing to plan (shown as "price unknown" by the UI).
// Pantry foods cost nothing until they run out; foods that expire soon (useBy: {foodId: daysLeft}) are used first. Allergies and intolerances are never planned.
import { RULES } from './config.js';
import { addDays } from '../time/civil.js';
import { findFood, toBasisQty } from './nutrition.js';
import { isSafe, hasAnswered, swapNote, conflictsOf } from './allergen.js';
import { recipeServingN, servingsFor } from './recipes.js';

const P = RULES.plan;
const money = (n) => Math.round(n * 100) / 100;
// What one serving of recipe r needs, per food, in the food's own basis unit.
export function needOf(S, r, pid) {
  const k = 1 / servingsFor(S, r, pid) || 0, m = {};
  for (const it of r.items || []) { const f = findFood(S, it.foodId); if (!f) continue; m[f.id] = (m[f.id] || 0) + toBasisQty(f, it.qty, it.unit) * (Number.isFinite(k) ? k : 0); }
  return m;
}
// Cost of buying what the pantry does not cover, and how much of the serving the pantry covers (0 to 1, by weight of the items).
export function costOf(S, need, pantry) {
  let cost = 0, have = 0, tot = 0, unpriced = 0;
  for (const id of Object.keys(need)) {
    const f = findFood(S, id), q = need[id], got = Math.min(q, pantry[id] || 0), buy = q - got;
    tot += q; have += got;
    if (f && f.price != null && f.basis) cost += buy / f.basis * f.price; else if (buy > 0) unpriced++;
  }
  return { cost: money(cost), covered: tot ? have / tot : 0, unpriced };
}
const foodsOf = (S, r) => (r.items || []).map((it) => ({ ...(findFood(S, it.foodId) || { name: it.foodId }), id: it.foodId }));
const safeRecipe = (S, a, r) => isSafe(a, { items: foodsOf(S, r) });
function useByBonus(need, useBy) { let b = 0; for (const id of Object.keys(need)) if (useBy && useBy[id] != null && useBy[id] <= P.useByDays) b += P.useByBonus; return b; }

// o: {pid, from: 'YYYY-MM-DD', days, pantry: {foodId: qty}, budget: perDay | null, allergies, likes: [foodId], avoid: [foodId], useBy}
export function planWeek(S, o) {
  const a = o.allergies, days = o.days || P.days, pantry = { ...(o.pantry || {}) }, likes = new Set(o.likes || []), avoid = new Set(o.avoid || []);
  if (!hasAnswered(a)) return { blocked: 'allergies', days: [], total: 0, shopping: [] };            // the allergy question comes first
  const meals = (S.meals || []).filter((m) => m.profileId === o.pid), out = [], bought = {}, swaps = [];
  let prevPick = {};
  for (let d = 0; d < days; d++) {
    const date = addDays(o.from, d), slots = [];
    for (const m of meals) {
      const all = (m.recipeIds || []).map((id) => (S.recipes || []).find((r) => r.id === id)).filter(Boolean);
      const cands = all.filter((r) => safeRecipe(S, a, r));
      if (!cands.length) { slots.push({ slot: m.slot, mealId: m.id, empty: true, reason: all.length ? 'allergy' : 'noRecipes' }); continue; }
      const forced = o.force && o.force[d + '|' + m.id];
      const scored = cands.map((r) => {
        const need = needOf(S, r, o.pid), c = costOf(S, need, pantry), fs = (r.items || []).map((i) => i.foodId);
        const score = c.covered * P.pantryWeight + useByBonus(need, o.useBy) + (fs.some((f) => likes.has(f)) ? P.likeBonus : 0) - (fs.some((f) => avoid.has(f)) ? P.avoidPenalty : 0) - (prevPick[m.id] === r.id ? P.repeatPenalty : 0);
        if (forced === r.id) return { r, need, c, score: 1e6 };        // a choice made outside (the AI door) is used, after the allergy filter above
        return { r, need, c, score };
      }).sort((x, y) => (y.score - x.score) || (x.c.cost - y.c.cost) || (x.r.id < y.r.id ? -1 : 1));
      slots.push({ slot: m.slot, mealId: m.id, picks: scored, pick: scored[0], swapped: all.length > cands.length && !safeRecipe(S, a, all[0]) ? swapNote(conflictsOf(a, { items: foodsOf(S, all[0]) })) : null });
    }
    // money: while the day costs more than the limit, move the slot that saves the most to its cheaper choice
    const dayCost = () => money(slots.filter((s) => s.pick).reduce((t, s) => t + s.pick.c.cost, 0));
    if (o.budget != null) for (let guard = 0; guard < 24 && dayCost() > o.budget; guard++) {
      let best = null;
      for (const s of slots) if (s.pick) for (const c of s.picks) { const save = s.pick.c.cost - c.c.cost; if (save > P.overBudgetPenalty * 0.0001 && (!best || save > best.save)) best = { s, c, save }; }
      if (!best) break; best.s.pick = best.c;
    }
    const rows = slots.map((s) => {
      if (s.empty) return { slot: s.slot, mealId: s.mealId, empty: true, reason: s.reason };
      const { r, need, c } = s.pick, n = recipeServingN(S, r, o.pid);
      for (const id of Object.keys(need)) { const use = Math.min(need[id], pantry[id] || 0); pantry[id] = (pantry[id] || 0) - use; if (need[id] - use > 0) bought[id] = (bought[id] || 0) + need[id] - use; }
      prevPick[s.mealId] = r.id; if (s.swapped) swaps.push({ date, slot: s.slot, note: s.swapped, recipeId: r.id });
      return { slot: s.slot, mealId: s.mealId, recipeId: r.id, name: r.name, kcal: Math.round(n.calories), protein: Math.round(n.protein), cost: c.cost, covered: Math.round(c.covered * 100) / 100, unpriced: c.unpriced, swapped: s.swapped };
    });
    out.push({ date, slots: rows, cost: money(rows.reduce((t, x) => t + (x.cost || 0), 0)), kcal: rows.reduce((t, x) => t + (x.kcal || 0), 0) });
  }
  const shopping = Object.keys(bought).map((id) => { const f = findFood(S, id) || { name: id, unit: 'g' }; return { foodId: id, name: f.name, qty: Math.round(bought[id] * 10) / 10, unit: f.unit, cost: f.price != null && f.basis ? money(bought[id] / f.basis * f.price) : null }; });
  const total = money(out.reduce((t, x) => t + x.cost, 0));
  return { days: out, total, perDay: out.length ? money(total / out.length) : 0, shopping, swaps, withinBudget: o.budget == null || out.every((x) => x.cost <= o.budget + 0.005), budget: o.budget == null ? null : o.budget };
}
// The money slider's range: the lowest a day can cost here (cheapest safe choices, pantry counted), and what the plan costs with no limit.
export function sliderRange(S, o) {
  const low = planWeek(S, { ...o, budget: 0 }), free = planWeek(S, { ...o, budget: null });
  if (low.blocked) return { blocked: low.blocked };
  const min = Math.max(0, Math.ceil(Math.max(0, ...low.days.map((x) => x.cost)))), max = Math.max(min + P.minSliderGap, Math.ceil(Math.max(0, ...free.days.map((x) => x.cost))) + P.minSliderGap);
  return { min, max, lowestPerDay: low.perDay, freePerDay: free.perDay };
}
// "Plan to Grocery list" (AUT-033): the lines to add, minus what is already listed.
export function groceryLines(plan, alreadyListed = []) {
  const listed = new Set(alreadyListed.map((x) => String(x).toLowerCase()));
  return (plan.shopping || []).filter((l) => !listed.has(l.name.toLowerCase())).map((l) => ({ name: l.name, qty: l.qty, unit: l.unit, foodId: l.foodId }));
}
