// Plate calculator, per side, standard bar. Port of platesPerSide (gym/index.html). Owned plates (training-ten #15) via opts.plates/bar.
export const PLATE_SETS = {
  lb: { bar: 45, plates: [45, 35, 25, 10, 5, 2.5] },
  kg: { bar: 20, plates: [20, 15, 10, 5, 2.5, 1.25] },
};
export function platesPerSide(target, unit, opts = {}) {
  const base = PLATE_SETS[unit === 'kg' ? 'kg' : 'lb'];
  const cfg = { bar: opts.bar ?? base.bar, plates: (opts.plates ?? base.plates).slice().sort((a, b) => b - a) };
  if (!(target > 0)) return null;
  const perSide = (target - cfg.bar) / 2;
  if (perSide < 0) return { bar: cfg.bar, perSide, plates: [], remainder: 0, below: true };
  let rem = Math.round(perSide * 1000) / 1000;
  const plates = [];
  for (const p of cfg.plates) while (rem >= p - 1e-9) { plates.push(p); rem = Math.round((rem - p) * 1000) / 1000; }
  return { bar: cfg.bar, perSide, plates, remainder: rem, below: false };
}

// Warm-up sets before a working weight (rating 2026-12-23, Strong's warm-up calculator): the empty bar for 10, then about 40 % for 5, 60 % for 3 and 80 % for 2,
// each rounded DOWN to a weight the plates can make (two of the smallest plate), never at or above the working weight, no two the same.
// opts: {bar, plates} as platesPerSide (the plates you have); {noBar: true} for dumbbells and machines (rounded to 2.5 kg / 5 lb, no empty-bar set).
export const RAMP = [[0, 10], [0.4, 5], [0.6, 3], [0.8, 2]];
export function warmupRamp(work, unit, opts = {}) {
  const base = PLATE_SETS[unit === 'kg' ? 'kg' : 'lb'], noBar = !!opts.noBar, bar = noBar ? 0 : (opts.bar ?? base.bar);
  const small = Math.min(...(opts.plates ?? base.plates)), step = noBar ? (unit === 'kg' ? 2.5 : 5) : 2 * small, w = +work;
  if (!(w > 0) || (!noBar && w <= bar)) return [];
  const out = [];
  for (const [pct, reps] of RAMP) {
    if (pct === 0 && noBar) continue;
    const raw = pct === 0 ? bar : bar + Math.floor(((w * pct) - bar) / step + 1e-9) * step, kg = Math.round(raw * 1000) / 1000;
    if (kg < (noBar ? step : bar) || kg >= w || out.some((s) => s.weight >= kg)) continue;
    out.push({ weight: kg, reps, pct: pct ? Math.round(pct * 100) : null, plates: noBar ? null : platesPerSide(kg, unit, { bar, plates: opts.plates }) });
  }
  return out;
}
