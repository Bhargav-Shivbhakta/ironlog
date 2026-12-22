// Plan logic: phases, deloads, resolved workouts, warm-ups, cool-downs. Port of assets/plan-engine.js (behaviour copied).
// Holds NO plan data: buildPlan(data) takes the plan object (shape in docs/PLAN-DATA.md). Diet-phase functions
// (applyDietPhase, restoreDietMenu, menuTotals) are not here: they belong to the Diet engine (B5).
// The part a first paint needs (phases, deloads, resolve, the warm-up items) is plan-core.js; this file adds the rest on top of it.
import { buildPlanCore, clone, fmt } from './plan-core.js';

export function buildPlan(D) {
  const P = buildPlanCore(D); if (!P) return null;
  const DAYS = D.days || [], PHASES = D.phases, COOL = D.cool || {}, T = D.text || {}, SURYA = D.surya || {}, PREP = D.prep || {};
  function inWindow(list, date, n) {
    for (const w of list || []) if ((w.phase == null || w.phase === n) && date >= w.start && date <= w.end) return w;
    return null;
  }
  // every exercise ever programmed (all phases), first of each name per day
  function allWorkouts() {
    const out = {}; for (const d of DAYS) out[d] = [];
    for (const p of PHASES) {
      const r = P.resolve(p.start);
      for (const d of DAYS) for (const e of r.workouts[d]) if (!out[d].some((x) => x.name === e.name)) out[d].push(e);
    }
    return out;
  }
  // warm-up rounds (sessionIndex = which lifting session this is, 1-based)
  function suryaFor(date, sessionIndex) {
    const ph = P.phaseFor(date); if (!ph) return null;
    const dl = P.deloadFor(date);
    if (dl && dl.taper) return clone(SURYA.taper);
    if (dl) return clone(SURYA.deload);
    const r = SURYA.ramp;
    if (r && ph.n === r.phase) {
      const n = Math.max(1, sessionIndex || 1); let v = r.max;
      for (const s of r.steps) if (n <= s[0]) { v = s[1]; break; }
      return { rounds: String(v), note: fmt(r.note, { n }) };
    }
    const w = inWindow(SURYA.windows, date, ph.n);
    if (w) return { rounds: w.rounds, note: w.note };
    return clone(SURYA.dflt);
  }
  function prepNote(date) {
    const ph = P.phaseFor(date), dl = P.deloadFor(date); if (!ph) return '';
    if (dl && dl.taper) return PREP.taper;
    if (dl) return PREP.deload;
    if (PREP.byPhase && PREP.byPhase[ph.n]) return PREP.byPhase[ph.n];
    const w = inWindow(PREP.windows, date, null);
    if (w) return w.text;
    return PREP.dflt;
  }
  function warmupFor(date, day, sessionIndex) {
    const items = P.warmItems(date, day); if (!items) return null;
    const sn = suryaFor(date, sessionIndex);
    return { rounds: sn.rounds, roundsNote: sn.note, items, prep: prepNote(date), cool: COOL[day] || '', coolNote: T.coolNote };
  }
  return { ...P, allWorkouts, suryaFor, warmupFor };
}
