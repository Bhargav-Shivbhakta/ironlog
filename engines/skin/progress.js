// Streak, completion, heat map and "days complete" over a resolver keysFor(date) -> [required step keys] | null (null = nothing planned that day).
// Ported from the live app (routineCompletion, calculateStreak, completedDaysCount, renderHeatmap) and assets/skin-core.js (bestStreak, heat). `log` = {key: true}.
import { addDays } from './civil.js';
import { completion, full, streak, heat } from './progress-core.js';
export { completion, streak, heat } from './progress-core.js';

// the span all-time stats look over: [from, min(today, to)]
export const scanRange = (from, to, today) => [from, today < to ? today : to];
export function bestStreak(keysFor, log, [a, b]) { let best = 0, run = 0; for (let d = a; d <= b; d = addDays(d, 1)) { if (full(completion(keysFor, d, log))) { run++; if (run > best) best = run; } else run = 0; } return best; }
export function completeDays(keysFor, log, [a, b]) { if (b < a) return 0; let n = 0; for (let d = a; d <= b; d = addDays(d, 1)) if (full(completion(keysFor, d, log))) n++; return n; }
// last n days, oldest first. lv: 0 none planned or none done, 1..4 by completion quarter
// average daily completion over a span, only days with a plan ("Routine consistency" in the old insights)
export function averagePct(keysFor, log, [a, b]) { let t = 0, n = 0; for (let d = a; d <= b; d = addDays(d, 1)) { const c = completion(keysFor, d, log); if (c.total > 0) { t += c.pct; n++; } } return n ? Math.round(t / n) : 0; }
// which weekday is missed most: {weekday, missed, of} over the span; null under 4 weeks of days
export function weakestWeekday(keysFor, log, [a, b], wd) {
  const miss = Array(7).fill(0), tot = Array(7).fill(0);
  for (let d = a; d <= b; d = addDays(d, 1)) { const c = completion(keysFor, d, log); if (!c.total) continue; const w = wd(d); tot[w]++; if (c.pct < 100) miss[w]++; }
  let best = null; for (let w = 0; w < 7; w++) if (tot[w] >= 4 && (!best || miss[w] / tot[w] > best.missed / best.of)) best = { weekday: w, missed: miss[w], of: tot[w] };
  return best && best.missed > 0 ? best : null;
}
