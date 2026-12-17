// The weekly adaptive check. NEW. Trend weight + intake -> one small proposed change, or "keep", or a later date.
// Never changes anything by itself (the caller shows one card; the person accepts), never goes below the floor,
// never moves more than config.adaptive.maxStepKcal, and stops lowering when the safety signals in C 2.3 fire.
// input: {today, goal, pace (kg/week planned), kcal (current target), floor, weights: [{date, kg}], intake: [{date, kcal}],
//         kgToGo, lastW7: date | null, capKgWeek (hard pace cap), fasterOn}
import { RULES } from './config.js';
import { goalDateRange } from './goal-date.js';
import { addDays } from '../time/civil.js';
import { weightTrendSlope } from './trend.js';

const A = RULES.adaptive, perDay = RULES.kcalPerKg / 7;
const between = (rows, from, to) => rows.filter((r) => r.date >= from && r.date <= to);
const slopeOver = (ws, from) => weightTrendSlope(ws.map((w) => ({ x: (Date.parse(w.date + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86400000, y: w.kg })));

export function weeklyCheck(inp) {
  const { today, goal, pace = 0, kcal, floor } = inp, from14 = addDays(today, -(A.windowDays - 1)), from7 = addDays(today, -6), mid = addDays(today, -7);
  const ws = between(inp.weights || [], from14, today).sort((a, b) => (a.date < b.date ? -1 : 1));
  const logged = between((inp.intake || []).filter((d) => d.kcal > 0), from14, today), logged7 = between(logged, from7, today);
  if (ws.length < A.minWeighIns || logged7.length < A.minLoggedDays) return { status: 'notEnough', need: { weighIns: Math.max(0, A.minWeighIns - ws.length), loggedDays: Math.max(0, A.minLoggedDays - logged7.length) } };
  // safety signals (C 2.3): two weeks of too fast loss; very low logging
  const rate = (a, b) => { const w = between(ws, a, b); if (w.length < 2) return null; const s = slopeOver(w, a); return s == null ? null : -s * 7; };
  const r1 = rate(from14, mid), r2 = rate(addDays(mid, 1), today);
  const evaluable = r1 != null && r2 != null, flags = [];
  const tooFast = goal === 'lose' && evaluable && pace > 0 && r1 > pace && r2 > pace;
  const overCap = goal === 'lose' && evaluable && inp.capKgWeek != null && r1 > inp.capKgWeek && r2 > inp.capKgWeek;
  const lowDays = logged7.filter((d) => d.kcal < A.lowLogShare * floor).length, lowLogging = lowDays >= A.lowLogDays;
  if (tooFast) flags.push('tooFast'); if (overCap) flags.push('overCap'); if (lowLogging) flags.push('lowLogging');
  const showW7 = (tooFast || lowLogging) && (!inp.lastW7 || inp.lastW7 <= addDays(today, -A.w7EveryDays));
  const trendKg = weightTrendSlope(ws.map((w) => ({ x: (Date.parse(w.date + 'T00:00:00Z') - Date.parse(from14 + 'T00:00:00Z')) / 86400000, y: w.kg }))) * A.windowDays;
  const avgEaten = logged.reduce((s, d) => s + d.kcal, 0) / logged.length, realBurn = avgEaten - trendKg * RULES.kcalPerKg / A.windowDays;
  const C = A.confidence, confidence = logged7.length >= C.highLogged && ws.length >= C.highWeighIns ? 'high' : logged7.length <= C.lowLogged && ws.length <= C.lowWeighIns ? 'low' : 'medium';
  const base = { current: kcal, avgEaten: Math.round(avgEaten), trendKgPer14d: Math.round(trendKg * 100) / 100, realBurn: Math.round(realBurn), confidence, flags, w7: showW7, loggedDays: logged7.length, weighIns: ws.length };
  const want = Math.round(goal === 'lose' ? realBurn - pace * perDay : goal === 'gain' ? realBurn + pace * perDay : realBurn);
  // the maths would go under the floor: do not cut. Offer a later date first, or keep, or more activity.
  if (goal === 'lose' && want < floor) {
    const can = (realBurn - floor) / perDay, later = can > 0 ? goalDateRange(inp.kgToGo || 0, Math.max(RULES.pace.minKgPerWeek, Math.min(pace, can)), today) : null;
    return { ...base, status: 'belowFloor', proposed: kcal, options: ['keep', 'moveDate', 'addActivity'], laterRange: later };
  }
  let step = Math.max(-A.maxStepKcal, Math.min(A.maxStepKcal, want - kcal));
  if (step < 0 && (tooFast || lowLogging)) step = 0;            // stop lowering (W7)
  let proposed = Math.max(kcal + step, floor);
  if (goal === 'lose' && inp.capKgWeek != null) proposed = Math.max(proposed, Math.round(realBurn - inp.capKgWeek * perDay));   // never deeper than the pace cap
  proposed = Math.round(proposed);
  if (Math.abs(proposed - kcal) < A.minChangeKcal) return { ...base, status: 'keep', proposed: kcal, options: [] };
  return { ...base, status: 'propose', proposed, options: ['accept', 'keep'] };
}
