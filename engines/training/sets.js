// Set types, RPE/RIR, estimated 1RM and supersets (new behaviour, training-ten items 2, 3, 7).
// A set without a type is a working set, so every old record still means what it meant.
export const SET_TYPES = ['warmup', 'working', 'drop', 'failure'];
export const typeOf = (s) => (SET_TYPES.includes(s && s.type) ? s.type : 'working');
export const isWarmup = (s) => !!s && s.type === 'warmup';
// Sets that count for volume, records and progression: everything except warm-ups.
export const countedSets = (sets) => (sets || []).filter((s) => !isWarmup(s));

// RPE 1–10 in halves. RIR (reps in reserve) is 10 - RPE.
export const normRpe = (v) => { const n = parseFloat(v); return isFinite(n) && n >= 1 && n <= 10 ? Math.round(n * 2) / 2 : null; };
export const rirFromRpe = (rpe) => (normRpe(rpe) == null ? null : 10 - normRpe(rpe));
export const rpeFromRir = (rir) => { const n = parseFloat(rir); return isFinite(n) && n >= 0 && n <= 9 ? 10 - n : null; };

// Clean one set from form input. Keeps unknown fields out; weight/reps stay numbers or null.
export function normalizeSet(s) {
  const w = parseFloat(s.weight), r = parseInt(s.reps, 10);
  const out = { weight: isFinite(w) ? w : null, reps: isFinite(r) ? r : null, type: typeOf(s) };
  if (s.effort != null && s.effort !== '') out.effort = +s.effort;
  const rpe = normRpe(s.rpe ?? rpeFromRir(s.rir));
  if (rpe != null) out.rpe = rpe;
  return out;
}

// Estimated 1RM. reps above maxReps (default 12) are too far from a max to trust: null.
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
// Best estimate over a list of sets (warm-ups ignored); null when none qualifies.
export function bestE1rm(sets, opts) {
  let best = null;
  for (const s of countedSets(sets)) { const v = e1rm(s.weight, s.reps, { ...opts, rpe: s.rpe }); if (v != null && (best == null || v > best)) best = v; }
  return best;
}
export const roundTo = (w, step) => Math.round(w / step) * step;

// ---- supersets: exercises with the same supersetId form a block, kept where the first one sits ----
export function supersetBlocks(exercises) {
  const blocks = [], byId = new Map();
  for (const e of exercises || []) {
    if (e.supersetId == null) { blocks.push({ supersetId: null, exercises: [e] }); continue; }
    if (!byId.has(e.supersetId)) { const b = { supersetId: e.supersetId, exercises: [] }; byId.set(e.supersetId, b); blocks.push(b); }
    byId.get(e.supersetId).exercises.push(e);
  }
  return blocks;
}
// Play order of a block: A1, B1, A2, B2 ... Each entry says whether the rest timer starts after it (only after the last of a round).
export function supersetSequence(block, setsPer = null) {
  const list = block.exercises, rounds = setsPer ?? Math.max(...list.map((e) => (e.sets || []).length), 0), seq = [];
  for (let i = 0; i < rounds; i++) list.forEach((e, k) => { if (i < (setsPer ?? (e.sets || []).length)) seq.push({ id: e.id, set: i + 1, restAfter: k === list.length - 1 }); });
  return seq;
}
// Pairs of exercises that sat next to each other in at least `minRepeats` sessions and are not linked yet ("suggested after 3 repeats").
export function suggestSupersets(lifts, minRepeats = 3, key = (n) => String(n || '').trim().toLowerCase().replace(/\s+/g, ' ')) {
  const counts = new Map();
  for (const w of lifts) {
    const ex = w.exercises || [];
    for (let i = 0; i + 1 < ex.length; i++) {
      if (ex[i].supersetId != null && ex[i].supersetId === ex[i + 1].supersetId) continue;
      const a = key(ex[i].name), b = key(ex[i + 1].name); if (!a || !b || a === b) continue;
      const k = [a, b].sort().join('|'); counts.set(k, (counts.get(k) || 0) + 1);
    }
  }
  return [...counts].filter(([, n]) => n >= minRepeats).map(([k, n]) => ({ pair: k.split('|'), times: n })).sort((x, y) => y.times - x.times || (x.pair[0] < y.pair[0] ? -1 : 1));
}
