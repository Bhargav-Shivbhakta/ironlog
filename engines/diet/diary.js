// Reading the diary: rows of a day (planned first, then extras), totals, goals, week, streak, flex bank. The day's rows, totals and goals are diary-day.js (the Today peek loads only that).
// Port of assets/diet-core.js (dayRows, totals, goals, dayStat, week, streak, monday, flex) and apps/diet.html (diaryNutrients).
// S = Diet state; `today` is a date key passed in (never read from a clock here).
import { RULES } from './config.js';
import { NUM, scaled, zero } from './nutrition.js';
import { statusOf, entryN, parseTime, dayRows, totals, goals } from './diary-day.js';
import { addDays, weekStartOf as monday } from '../time/civil.js';
export { statusOf, entryN, parseTime, dayRows, totals, goals };
export { monday };          // always Monday (the diet week), whatever the person's own week start

// What the page shows for the day: eaten entries only, nothing virtual (apps/diet.html diaryNutrients).
export function diaryNutrients(S, pid, date) {
  return (S.diary || []).filter((x) => x.date === date && x.profileId === pid && (x.status || 'eaten') === 'eaten')
    .reduce((a, x) => { const f = x.servings / (x.recipeServings || 1); for (const k of Object.keys(a)) a[k] += (x.nutrition[k] || 0) * f; return a; }, zero());
}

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
