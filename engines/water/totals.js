// Totals, the day's goal, the streak, the 30-day series and the hour pattern. Ported from assets/app.js (waterSips, waterTotal, waterGoalFor, waterStreak).
import { RULES } from './config.js';
import { addDays } from '../time/civil.js';

export const sipsOf = (w, d) => { const a = w.sips && w.sips[d]; return Array.isArray(a) ? a : []; };
export const total = (w, d) => sipsOf(w, d).reduce((s, x) => s + (Number(x.ml) || 0), 0);
// today uses the live goal; a past day keeps the goal it had (w.goals), else the current one
export const goalFor = (w, d, today) => (d === today ? w.goal + (w.bonusDate === today ? Number(w.bonus) || 0 : 0) : (Number(w.goals && w.goals[d]) > 0 ? Number(w.goals[d]) : w.goal));
export function streak(w, today) {
  let n = 0, d = total(w, today) >= goalFor(w, today, today) ? today : addDays(today, -1);
  while (n < RULES.streakCap && total(w, d) >= goalFor(w, d, today) && total(w, d) > 0) { n++; d = addDays(d, -1); }
  return n;
}
// the last n days ending at `end` (default today): [{date, ml, goal, pct}] with pct of that day's goal
export function series(w, today, n = 30, end = today) {
  return Array.from({ length: n }, (_, i) => { const date = addDays(end, i - (n - 1)), ml = total(w, date), goal = goalFor(w, date, today); return { date, ml, goal, pct: Math.round(ml / goal * 100) }; });
}
// average ml a day, days at goal, longest run at goal (design/widgets/water.html statsInner, in ml)
export function stats(rows) {
  const at = rows.filter((r) => r.ml >= r.goal).length; let best = 0, run = 0;
  for (const r of rows) { run = r.ml >= r.goal ? run + 1 : 0; best = Math.max(best, run); }
  return { avgMl: rows.length ? Math.round(rows.reduce((a, r) => a + r.ml, 0) / rows.length) : 0, atGoal: at, days: rows.length, best };
}
// "When you drink": ml per hour 6..22 over the given days, timed drinks only (live waterPaint)
export function hourPattern(w, dates) {
  const hr = new Array(RULES.hourTo - RULES.hourFrom + 1).fill(0);
  for (const d of dates) for (const x of sipsOf(w, d)) { if (x.at == null) continue; const h = Math.floor(x.at / 60); if (h >= RULES.hourFrom && h <= RULES.hourTo) hr[h - RULES.hourFrom] += x.ml; }
  const top = hr.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).slice(0, 2).map((x) => x[1] + RULES.hourFrom);
  return { hours: hr, top: hr.some((v) => v > 0) ? top : [] };
}
// a day's drinks: caffeine, energy, and what else than water was drunk
export function extrasOf(sips) {
  let caffeine = 0, kcal = 0, sodium = 0, potassium = 0; const by = new Map();
  for (const s of sips || []) { caffeine += s.caf || 0; kcal += s.kcal || 0; sodium += s.na || 0; potassium += s.k || 0; if (s.drink) { const x = by.get(s.drink) || { id: s.drink, name: s.name || s.drink, vol: 0, n: 0 }; x.vol += s.vol || s.ml; x.n += 1; by.set(s.drink, x); } }
  return { caffeine, kcal, sodium, potassium, others: [...by.values()].sort((a, b) => b.vol - a.vol) };
}
