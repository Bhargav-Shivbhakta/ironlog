// The full nutrient table and keto net carbs. Pure. Daily values are the US FDA Daily Values for adults and children 4 years and up (label reference amounts),
// shown as a yardstick only, never as advice. A food keeps the eight long-standing nutrients on its own fields and every other one in `micros`.
// A missing or zero value means "not listed", not "none": every total says how many of the foods eaten list it.
const N = (key, label, unit, dv = null, own = false) => Object.freeze({ key, label, unit, dv, own });
export const NUTRIENTS = Object.freeze([
  N('fiber', 'Fibre', 'g', 28, true), N('sugar', 'Sugar', 'g', null, true), N('satFat', 'Saturated fat', 'g', 20, true), N('transFat', 'Trans fat', 'g'), N('cholesterol', 'Cholesterol', 'mg', 300),
  N('sodium', 'Sodium', 'mg', 2300, true), N('potassium', 'Potassium', 'mg', 4700, true), N('calcium', 'Calcium', 'mg', 1300, true), N('iron', 'Iron', 'mg', 18, true),
  N('magnesium', 'Magnesium', 'mg', 420), N('phosphorus', 'Phosphorus', 'mg', 1250), N('zinc', 'Zinc', 'mg', 11), N('copper', 'Copper', 'mg', 0.9), N('manganese', 'Manganese', 'mg', 2.3), N('selenium', 'Selenium', 'mcg', 55), N('iodine', 'Iodine', 'mcg', 150),
  N('vitaminA', 'Vitamin A', 'mcg', 900), N('vitaminC', 'Vitamin C', 'mg', 90), N('vitaminD', 'Vitamin D', 'mcg', 20, true), N('vitaminE', 'Vitamin E', 'mg', 15), N('vitaminK', 'Vitamin K', 'mcg', 120),
  N('thiamin', 'Thiamin (B1)', 'mg', 1.2), N('riboflavin', 'Riboflavin (B2)', 'mg', 1.3), N('niacin', 'Niacin (B3)', 'mg', 16), N('pantothenic', 'Pantothenic acid (B5)', 'mg', 5), N('vitaminB6', 'Vitamin B6', 'mg', 1.7), N('biotin', 'Biotin (B7)', 'mcg', 30), N('folate', 'Folate (B9)', 'mcg', 400), N('vitaminB12', 'Vitamin B12', 'mcg', 2.4), N('choline', 'Choline', 'mg', 550),
]);
export const MICRO_KEYS = Object.freeze(NUTRIENTS.filter((n) => !n.own).map((n) => n.key));
const value = (food, n) => +(n.own ? food[n.key] : (food.micros || {})[n.key]) || 0;
export const cleanMicros = (m) => { const out = {}; for (const k of MICRO_KEYS) { const v = +(m || {})[k]; if (Number.isFinite(v) && v > 0) out[k] = Math.round(v * 1000) / 1000; } return out; };
// items: [{food, qty}] with qty in the food's own unit. -> [{key, label, unit, dv, amount, pct, listed, of}]
export function nutrientTotals(items) {
  const list = (items || []).filter((i) => i && i.food && +i.qty > 0);
  return NUTRIENTS.map((n) => {
    let amount = 0, listed = 0;
    for (const { food, qty } of list) { const v = value(food, n); if (v > 0) { listed++; amount += v * (+qty / (+food.basis || 1)); } }
    amount = Math.round(amount * 100) / 100;
    return { key: n.key, label: n.label, unit: n.unit, dv: n.dv, amount, pct: n.dv && listed ? Math.round(amount / n.dv * 100) : null, listed, of: list.length };
  });
}
// net carbs = carbs minus fibre, never below zero
export const netCarbs = (n) => Math.max(0, Math.round(((+(n && n.carbs) || 0) - (+(n && n.fiber) || 0)) * 10) / 10);
export const KETO_DEFAULT = 30, KETO_MIN = 10, KETO_MAX = 150;
export const cleanKeto = (k) => ({ on: !!(k && k.on), limit: Math.min(KETO_MAX, Math.max(KETO_MIN, Math.round(+(k && k.limit) || KETO_DEFAULT))) });
