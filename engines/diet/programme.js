// A programme menu (DIET-182, made general): any person attaches phases to a programme (a Training programme, or one they name); each phase has its own daily numbers.
// "Use this phase" swaps the person's targets for the phase's and remembers what was there; "Put mine back" restores it. Pure: the record is {programmes: [...], backup: {...}|null}.
// programme = {id, name, link?: {app, id}, phases: [{id, name, from, to, kcal, protein, carbs?, fat?}]}
const num = (v, lo, hi) => { const n = Math.round(+v); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
export const emptyMenus = () => ({ programmes: [], backup: null, using: null });
export function cleanPhase(p, i = 0) {
  const kcal = num(p.kcal, 1000, 8000), protein = num(p.protein, 20, 400), ok = /^\d{4}-\d\d-\d\d$/;
  if (kcal == null || protein == null || !ok.test(p.from || '') || !ok.test(p.to || '') || p.to < p.from) return null;
  return { id: String(p.id || 'ph' + (i + 1)).slice(0, 40), name: String(p.name || 'Phase ' + (i + 1)).slice(0, 60), from: p.from, to: p.to, kcal, protein, carbs: num(p.carbs, 0, 1500), fat: num(p.fat, 0, 500) };
}
export function attach(M, prog) {
  const phases = (prog.phases || []).map(cleanPhase).filter(Boolean), id = String(prog.id || 'pg-' + (M.programmes.length + 1)).slice(0, 40);
  const rest = M.programmes.filter((x) => x.id !== id);
  return { ...M, programmes: rest.concat({ id, name: String(prog.name || 'My programme').slice(0, 60), link: prog.link || null, phases }) };
}
export const detach = (M, id) => ({ ...M, programmes: M.programmes.filter((x) => x.id !== id), using: M.using === id ? null : M.using });
export const phaseFor = (prog, date) => (prog ? prog.phases.find((p) => date >= p.from && date <= p.to) || null : null);
// Returns {record, targets} for a person's current targets (kcal, protein, carbs, fat): the new targets for the phase, with the old ones kept once.
export function use(M, progId, date, targets) {
  const prog = M.programmes.find((x) => x.id === progId), ph = phaseFor(prog, date); if (!ph) return null;
  const backup = M.backup || { kcal: targets.kcal, protein: targets.protein, carbs: targets.carbs, fat: targets.fat };
  const fat = ph.fat != null ? ph.fat : Math.round(ph.kcal * 0.25 / 9), carbs = ph.carbs != null ? ph.carbs : Math.max(0, Math.round((ph.kcal - ph.protein * 4 - fat * 9) / 4));
  return { record: { ...M, backup, using: progId }, targets: { kcal: ph.kcal, protein: ph.protein, carbs, fat }, phase: ph };
}
export const putBack = (M) => (M.backup ? { record: { ...M, backup: null, using: null }, targets: M.backup } : null);
