// The rows of a day, its totals and the goals: the part of reading the diary the Today peek needs (read.js). The rest (week, streak, the flex bank) is diary.js.
// Port of assets/diet-core.js (dayRows, totals, goals). S = Diet state; `today` is a date key passed in (never read from a clock here).
import { NUM, scaled, zero } from './nutrition-core.js';
import { hasChoice, mealNutrition, recipesForMeal } from './recipes-core.js';

export const statusOf = (e) => e.status || 'eaten';
export const entryN = (e) => scaled(e.nutrition || {}, (e.servings || 1) / (e.recipeServings || 1));
export function parseTime(s) {
  const m = /^\s*(\d{1,2}):(\d{2})\s*(AM|PM)\s*$/i.exec(String(s || '')); if (!m) return null;
  let h = +m[1] % 12; if (/pm/i.test(m[3])) h += 12; return h * 60 + +m[2];
}

// Planned meals (even before Diet created them, from today on), then anything else eaten that day.
export function dayRows(S, pid, date, today) {
  const meals = (S.meals || []).filter((m) => m.profileId === pid);
  const entries = (S.diary || []).filter((e) => e.date === date && e.profileId === pid && !e.replaced);
  const rows = [], used = {};
  meals.forEach((m, i) => {
    const es = entries.filter((e) => e.mealId === m.id);
    if (!es.length) {
      if (date < today) return;
      const rs = recipesForMeal(S, m); if (!rs.length) return;
      rows.push({ key: 'v:' + m.id, virtual: true, meal: m, idx: i, id: null, name: m.name, slot: m.slot, icon: m.icon, time: m.time, t: parseTime(m.time), status: 'planned', n: mealNutrition(S, m), detail: rs.map((r) => r.name).join(' + '), choice: hasChoice(S, m) });
      return;
    }
    es.forEach((e) => { used[e.id] = 1; rows.push({ key: e.id, virtual: false, meal: m, idx: i, id: e.id, name: e.name || m.name, slot: m.slot, icon: e.icon || m.icon, time: m.time, t: parseTime(m.time), status: statusOf(e), n: entryN(e), detail: e.detail || '', note: e.note || '', choice: hasChoice(S, m) && statusOf(e) === 'planned' }); });
  });
  const extras = entries.filter((e) => !used[e.id] && statusOf(e) === 'eaten').map((e) => ({ key: e.id, id: e.id, extra: true, name: e.name, icon: e.icon || '🍽️', detail: e.detail || '', status: 'eaten', n: entryN(e), quick: e.detail === 'Quick add' }));
  return { rows, extras };
}
export function totals(S, pid, date, today) {
  const d = dayRows(S, pid, date, today), t = zero();
  for (const r of d.rows) if (r.status === 'eaten') for (const k of NUM) t[k] += r.n[k] || 0;
  for (const r of d.extras) for (const k of NUM) t[k] += r.n[k] || 0;
  return t;
}
export const goals = (S, pid) => { const p = (S.profiles || {})[pid] || {}; return { goals: p.goals || { calories: 2000, protein: 120, carbs: 220, fat: 65 }, micro: p.microGoals || { satFat: 20, sugar: 50 } }; };
