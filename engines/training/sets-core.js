// sets.js: the part that first-paint code needs, kept in its own file so a first paint does not carry the rest of the module (the original re-exports it).
export const isWarmup = (s) => !!s && s.type === 'warmup';
export const countedSets = (sets) => (sets || []).filter((s) => !isWarmup(s));

export const normRpe = (v) => { const n = parseFloat(v); return isFinite(n) && n >= 1 && n <= 10 ? Math.round(n * 2) / 2 : null; };
export const E1RM_FORMULAS = {
  epley: (w, r) => w * (1 + r / 30),
  brzycki: (w, r) => (r >= 37 ? null : w * 36 / (37 - r)),
  lombardi: (w, r) => w * Math.pow(r, 0.1),
};
export function e1rm(weight, reps, { formula = 'epley', maxReps = 12, rpe = null } = {}) {
  const w = +weight; let r = +reps;
  if (!(w > 0) || !(r >= 1)) return null;
  const rpeN = normRpe(rpe);
  if (rpeN != null) r += 10 - rpeN;              // reps plus reps left in the tank
  if (r > maxReps) return null;
  const v = r === 1 ? w : E1RM_FORMULAS[formula](w, r);
  return v == null ? null : Math.round(v * 10) / 10;
}
export function bestE1rm(sets, opts) {
  let best = null;
  for (const s of countedSets(sets)) { const v = e1rm(s.weight, s.reps, { ...opts, rpe: s.rpe }); if (v != null && (best == null || v > best)) best = v; }
  return best;
}
export const roundTo = (w, step) => Math.round(w / step) * step;

