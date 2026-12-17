// Reading the diary: rows of a day (planned first, then extras), totals, goals, week, streak, flex bank.
// Port of assets/diet-core.js (dayRows, totals, goals, dayStat, week, streak, monday, flex) and apps/diet.html (diaryNutrients).
// S = Diet state; `today` is a date key passed in (never read from a clock here).
import { RULES } from './config.js';
import { NUM, scaled, zero } from './nutrition.js';
import { hasChoice, mealNutrition, recipesForMeal } from './recipes.js';
import { addDays, weekday } from '../time/civil.js';

export const statusOf = (e) => e.status || 'eaten';
export const entryN = (e) => scaled(e.nutrition || {}, (e.servings || 1) / (e.recipeServings || 1));
export function parseTime(s) {
  const m = /^\s*(\d{1,2}):(\d{2})\s*(AM|PM)\s*$/i.exec(String(s || '')); if (!m) return null;
  let h = +m[1] % 12; if (/pm/i.test(m[3])) h += 12; return h * 60 + +m[2];
}
export const monday = (date) => addDays(date, -((weekday(date) + 6) % 7));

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
// What the page shows for the day: eaten entries only, nothing virtual (apps/diet.html diaryNutrients).
export function diaryNutrients(S, pid, date) {
  return (S.diary || []).filter((x) => x.date === date && x.profileId === pid && (x.status || 'eaten') === 'eaten')
    .reduce((a, x) => { const f = x.servings / (x.recipeServings || 1); for (const k of Object.keys(a)) a[k] += (x.nutrition[k] || 0) * f; return a; }, zero());
}
export const goals = (S, pid) => { const p = (S.profiles || {})[pid] || {}; return { goals: p.goals || { calories: 2000, protein: 120, carbs: 220, fat: 65 }, micro: p.microGoals || { satFat: 20, sugar: 50 } }; };

export function dayStat(S, pid, date, today) {
  const d = dayRows(S, pid, date, today), eaten = d.rows.filter((r) => r.status === 'eaten').length + d.extras.length;
  const t = totals(S, pid, date, today), g = goals(S, pid).goals, R = RULES.day;
  const state = !eaten ? 'none' : (t.calories < g.calories * R.under) ? 'under' : (t.calories > g.calories * R.over) ? 'over' : 'ok';
  return { kcal: t.calories, protein: t.protein, eaten, state, proteinOk: eaten > 0 && t.protein >= g.protein * R.proteinOk, t };
}
export function week(S, pid, date, today) { const out = []; for (let i = 6; i >= 0; i--) { const d = addDays(date, -i); out.push({ date: d, ...dayStat(S, pid, d, today) }); } return out; }
export function streak(S, pid, today) {
  let n = 0, d = today; const st = dayStat(S, pid, d, today);
  if (!(st.eaten > 0 && st.proteinOk)) d = addDays(d, -1);   // today is still open: do not break the streak yet
  for (let i = 0; i < 120; i++) { const s = dayStat(S, pid, d, today); if (s.eaten > 0 && s.proteinOk) { n++; d = addDays(d, -1); } else break; }
  return n;
}
// Weekly calories, Monday to Sunday. A day with nothing logged counts as on plan, so a forgotten day never inflates the bank.
export function flex(S, pid, today) {
  const g = goals(S, pid).goals, mon = monday(today), days = [];
  let spent = 0, bank = 0;
  for (let i = 0; i < 7; i++) days.push(addDays(mon, i));
  const done = days.filter((d) => d < today), left = 7 - done.length;
  done.forEach((d) => { const s = dayStat(S, pid, d, today); bank += s.eaten > 0 ? g.calories - s.kcal : 0; spent += s.eaten > 0 ? s.kcal : g.calories; });
  const todayKcal = dayStat(S, pid, today, today).kcal, budget = g.calories * 7 - spent;
  return { bank: Math.round(bank), weekGoal: g.calories * 7, doneDays: done.length, todayCap: Math.round(budget / left), eatenToday: Math.round(todayKcal), leftDays: left };
}
