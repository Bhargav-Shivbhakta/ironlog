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
