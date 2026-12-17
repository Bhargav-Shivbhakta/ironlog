// Plan logic: phases, deloads, resolved workouts, warm-ups, cool-downs. Port of assets/plan-engine.js (behaviour copied).
// Holds NO plan data: buildPlan(data) takes the plan object (shape in docs/PLAN-DATA.md). Diet-phase functions
// (applyDietPhase, restoreDietMenu, menuTotals) are not here: they belong to the Diet engine (B5).
const clone = (o) => JSON.parse(JSON.stringify(o));
const fmt = (t, v) => String(t).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : ''));
const pick = (v, n) => (v && typeof v === 'object' ? (n <= v.le ? v.lo : v.hi) : v); // a value that depends on the phase number

export function buildPlan(D) {
  if (!D || !Array.isArray(D.phases) || !D.phases.length) return null;
  const EFFECTIVE = D.effective, END = D.end, PHASES = D.phases, DELOADS = D.deloads || [], DAYS = D.days || [],
    CAT = D.cat || {}, DSHORT = D.dshort || {}, W = D.workouts || {}, WARM = D.warm || {}, COOL = D.cool || {},
    T = D.text || {}, SURYA = D.surya || {}, PREP = D.prep || {};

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
  function inWindow(list, date, n) {
    for (const w of list || []) if ((w.phase == null || w.phase === n) && date >= w.start && date <= w.end) return w;
    return null;
  }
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
  // every exercise ever programmed (all phases), first of each name per day
  function allWorkouts() {
    const out = {}; for (const d of DAYS) out[d] = [];
    for (const p of PHASES) {
      const r = resolve(p.start);
      for (const d of DAYS) for (const e of r.workouts[d]) if (!out[d].some((x) => x.name === e.name)) out[d].push(e);
    }
    return out;
  }
  // warm-up rounds (sessionIndex = which lifting session this is, 1-based)
  function suryaFor(date, sessionIndex) {
    const ph = phaseFor(date); if (!ph) return null;
    const dl = deloadFor(date);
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
    const ph = phaseFor(date), dl = deloadFor(date); if (!ph) return '';
    if (dl && dl.taper) return PREP.taper;
    if (dl) return PREP.deload;
    if (PREP.byPhase && PREP.byPhase[ph.n]) return PREP.byPhase[ph.n];
    const w = inWindow(PREP.windows, date, null);
    if (w) return w.text;
    return PREP.dflt;
  }
  function warmupFor(date, day, sessionIndex) {
    const ph = phaseFor(date); if (!ph || !WARM[day]) return null;
    const dl = deloadFor(date), sn = suryaFor(date, sessionIndex); let items = WARM[day].slice();
    if (dl && dl.taper) items = items.slice(0, T.taperWarmItems);
    return { rounds: sn.rounds, roundsNote: sn.note, items, prep: prepNote(date), cool: COOL[day] || '', coolNote: T.coolNote };
  }
  return {
    effective: EFFECTIVE, end: END, phases: PHASES, deloads: DELOADS, days: DAYS, rules: D.rules, mealSplit: D.mealSplit,
    active, phaseFor, deloadFor, resolve, allWorkouts, suryaFor, warmupFor,
  };
}
