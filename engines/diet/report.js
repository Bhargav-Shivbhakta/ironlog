// The report a person can hand to a dietitian or doctor: the numbers they logged over a period. Pure; no judgement and no advice in it.
import { addDays } from '../time/civil.js';
import { dayStat } from './diary.js';
import { nutrientTotals } from './micros.js';
import { dayMeds } from './meds.js';

export function buildReport({ S, me, today, days = 30, targets = null, weights = [], allergies = null, meds = null }) {
  const rows = [], eaten = [];
  const food = new Map((S.foods || []).map((f) => [f.id, f]));
  for (let i = days - 1; i >= 0; i--) {
    const date = addDays(today, -i), s = dayStat(S, me, date, today); if (!(s.eaten > 0)) continue;
    const day = (S.diary || []).filter((e) => e.date === date && e.profileId === me && (e.status || 'eaten') === 'eaten');
    let carbs = 0, fat = 0, fiber = 0;
    for (const e of day) for (const c of e.consumption || []) { const f = food.get(c.foodId); if (!f) continue; const k = c.qty / (f.basis || 1); carbs += (f.carbs || 0) * k; fat += (f.fat || 0) * k; fiber += (f.fiber || 0) * k; eaten.push({ food: f, qty: c.qty }); }
    rows.push({ date, kcal: Math.round(s.kcal), protein: Math.round(s.protein), carbs: Math.round(carbs), fat: Math.round(fat), fiber: Math.round(fiber), items: s.eaten });
  }
  const avg = (k) => (rows.length ? Math.round(rows.reduce((a, r) => a + r[k], 0) / rows.length) : 0);
  const from = addDays(today, -(days - 1)), taken = meds ? dayMeds(meds, today).map((m) => ({ name: m.name, dose: m.dose, days: (meds.log || []).filter((l) => l.id === m.id && l.date >= from && l.date <= today).length })) : [];
  const nutrients = nutrientTotals(eaten).filter((n) => n.listed).map((n) => ({ ...n, amount: rows.length ? Math.round(n.amount / rows.length * 10) / 10 : 0, pct: n.pct == null || !rows.length ? null : Math.round(n.pct / rows.length) }));
  return { from, to: today, days, logged: rows.length, targets: targets ? { kcal: targets.kcal, protein: targets.protein, carbs: targets.carbs, fat: targets.fat } : null,
    average: { kcal: avg('kcal'), protein: avg('protein'), carbs: avg('carbs'), fat: avg('fat'), fiber: avg('fiber') }, rows, nutrients,
    weights: weights.filter((w) => w.date >= from && w.date <= today), allergies: allergies && allergies.items ? allergies.items.map((i) => ({ key: i.key, strength: i.strength })) : [], medicines: taken };
}
