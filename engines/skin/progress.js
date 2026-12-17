// Streak, completion, heat map and "days complete" over a resolver keysFor(date) -> [required step keys] | null (null = nothing planned that day).
// Ported from the live app (routineCompletion, calculateStreak, completedDaysCount, renderHeatmap) and assets/skin-core.js (bestStreak, heat). `log` = {key: true}.
import { addDays } from './civil.js';

export function completion(keysFor, date, log) {
  const keys = keysFor(date); if (!keys || !keys.length) return { done: 0, total: 0, pct: 0 };
  const done = keys.filter((k) => !!log[k]).length; return { done, total: keys.length, pct: Math.round(done / keys.length * 100) };
}
const full = (c) => c.total > 0 && c.pct === 100;
export function streak(keysFor, log, today, cap = 365) {
  let n = 0, d = today;
  for (let i = 0; i < cap; i++) { if (full(completion(keysFor, d, log))) { n++; d = addDays(d, -1); } else break; }
  return n;
}
// the span all-time stats look over: [from, min(today, to)]
export const scanRange = (from, to, today) => [from, today < to ? today : to];
export function bestStreak(keysFor, log, [a, b]) { let best = 0, run = 0; for (let d = a; d <= b; d = addDays(d, 1)) { if (full(completion(keysFor, d, log))) { run++; if (run > best) best = run; } else run = 0; } return best; }
export function completeDays(keysFor, log, [a, b]) { if (b < a) return 0; let n = 0; for (let d = a; d <= b; d = addDays(d, 1)) if (full(completion(keysFor, d, log))) n++; return n; }
// last n days, oldest first. lv: 0 none planned or none done, 1..4 by completion quarter
export function heat(keysFor, log, today, n) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = addDays(today, -i), c = completion(keysFor, d, log); let lv = 0;
    if (c.total > 0) lv = c.pct >= 100 ? 4 : c.pct >= 67 ? 3 : c.pct >= 34 ? 2 : c.pct > 0 ? 1 : 0;
    out.push({ date: d, pct: c.pct, total: c.total, lv, future: d > today });
  }
  return out;
}
// average daily completion over a span, only days with a plan ("Routine consistency" in the old insights)
export function averagePct(keysFor, log, [a, b]) { let t = 0, n = 0; for (let d = a; d <= b; d = addDays(d, 1)) { const c = completion(keysFor, d, log); if (c.total > 0) { t += c.pct; n++; } } return n ? Math.round(t / n) : 0; }
// which weekday is missed most: {weekday, missed, of} over the span; null under 4 weeks of days
export function weakestWeekday(keysFor, log, [a, b], wd) {
  const miss = Array(7).fill(0), tot = Array(7).fill(0);
  for (let d = a; d <= b; d = addDays(d, 1)) { const c = completion(keysFor, d, log); if (!c.total) continue; const w = wd(d); tot[w]++; if (c.pct < 100) miss[w]++; }
  let best = null; for (let w = 0; w < 7; w++) if (tot[w] >= 4 && (!best || miss[w] / tot[w] > best.missed / best.of)) best = { weekday: w, missed: miss[w], of: tot[w] };
  return best && best.missed > 0 ? best : null;
}
