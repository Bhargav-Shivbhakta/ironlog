// Plan logic that a first paint needs (features/training/peek.js through engines/training/read.js): the phase and deload of a day, the resolved workouts and
// week schedule, and the warm-up items of a day. plan.js adds the rest (every exercise ever programmed, warm-up rounds, prep and cool-down notes) on top of this.
// Port of assets/plan-engine.js (behaviour copied). Holds NO plan data: buildPlanCore(data) takes the plan object (shape in docs/PLAN-DATA.md).
export const clone = (o) => JSON.parse(JSON.stringify(o));
export const fmt = (t, v) => String(t).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : ''));
const pick = (v, n) => (v && typeof v === 'object' ? (n <= v.le ? v.lo : v.hi) : v); // a value that depends on the phase number

export function buildPlanCore(D) {
  if (!D || !Array.isArray(D.phases) || !D.phases.length) return null;
  const EFFECTIVE = D.effective, END = D.end, PHASES = D.phases, DELOADS = D.deloads || [], DAYS = D.days || [],
    CAT = D.cat || {}, DSHORT = D.dshort || {}, W = D.workouts || {}, WARM = D.warm || {},
    T = D.text || {};

  function phaseFor(date) {
    if (!date || date < EFFECTIVE) return null;
    for (const p of PHASES) if (date >= p.start && date <= p.end) return p;
    return date > END ? PHASES[PHASES.length - 1] : null;
  }
  function deloadFor(date) {
    for (const d of DELOADS) if (date >= d.start && date <= d.end) return d;
    return null;
  }
  const active = (date) => !!date && date >= EFFECTIVE;
  function cardioText(day, ph, deload) {
    const e = (D.week || {})[day] || {};
    if (e.cardio != null) return e.cardio;
    return e.cardioKind + (T.cardioJoin || ' · ') + (deload ? T.deloadCardio : ph.cardio);
  }
  function weekSchedule(ph, deload) {
    const out = {};
    for (const d of Object.keys(D.week || {})) {
      const e = D.week[d];
      out[d] = { main: pick(e.main, ph.n), cardio: cardioText(d, ph, deload), purpose: pick(e.purpose, ph.n), status: e.status };
    }
    return out;
  }
  function exercise(day, spec, deload) {
    const c = CAT[spec.key];
    const ex = { id: 'n-' + DSHORT[day] + '-' + spec.key, name: c[0], equip: c[1], cue: c[2], rest: spec.rest, repUnit: 'reps' };
    let sets = spec.sets, a = spec.a, b = spec.b, planText = null, topSet = false;
    if (spec.top) {
      if (deload) { sets = Math.max(1, Math.ceil(sets / 2)); a = spec.back[1]; b = spec.back[2]; }
      else {
        topSet = true;
        planText = fmt(T.topSet, { t1: spec.top[0], t2: spec.top[1], bs: spec.back[0], b1: spec.back[1], b2: spec.back[2], drop: spec.drop });
      }
    } else if (deload) sets = Math.max(1, Math.ceil(sets / 2));
    ex.sets = sets; ex.repMin = a; ex.repMax = b;
    if (topSet) { ex.topSet = true; ex.planText = planText; ex.backSets = spec.back[0]; ex.topReps = spec.top.join('–'); ex.backReps = spec.back[1] + '–' + spec.back[2]; }
    if (deload) {
      ex.rest = Math.min(ex.rest, T.deloadRestMax);
      ex.planText = fmt(T.deloadPlan, { sets, a, b, note: deload.taper ? T.taperNote : T.deloadNote });
    }
    return ex;
  }
  const cache = {};
  function resolve(date) {
    const ph = phaseFor(date); if (!ph) return null;
    const dl = deloadFor(date), key = ph.n + '|' + (dl ? dl.start : '-');
    if (cache[key]) return cache[key];
    const workouts = {};
    for (const d of DAYS) workouts[d] = ((W[ph.n] || {})[d] || []).map((s) => exercise(d, s, dl));
    cache[key] = { phase: ph, deload: dl, workouts, weekSchedule: weekSchedule(ph, !!dl), restDayNotes: clone(D.restDayNotes || {}) };
    return cache[key];
  }
  // the warm-up items of a day (what warmupFor(date, day).items is in plan.js), or null when the plan has no warm-up that day
  function warmItems(date, day) {
    const ph = phaseFor(date); if (!ph || !WARM[day]) return null;
    const dl = deloadFor(date); let items = WARM[day].slice();
    if (dl && dl.taper) items = items.slice(0, T.taperWarmItems);
    return items;
  }
  return {
    effective: EFFECTIVE, end: END, phases: PHASES, deloads: DELOADS, days: DAYS, rules: D.rules, mealSplit: D.mealSplit,
    active, phaseFor, deloadFor, resolve, warmItems,
  };
}
