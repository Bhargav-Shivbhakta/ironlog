// Health import: the day's water from a health app, merged into the day without double counting. Pure, in place on `w`.
// Rule: the import is one drink (src 'import') that tops the day up to the health app's total. It is replaced on every import, so importing twice changes nothing,
// and it never lowers what the person logged in this app (when the health app says less, nothing is added).
import { RULES } from './config.js';
import { sipsOf, total } from './totals.js';
import { addDays } from '../time/civil.js';

export function applyImport(w, rows, ctx) {
  const changed = []; const oldest = addDays(ctx.today, -(RULES.importDays - 1));
  for (const r of rows) {
    const ml = Math.round(Number(r.ml));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date || '') || r.date < oldest || r.date > ctx.today || !(ml > 0) || ml > RULES.healthMaxMl) continue;
    const before = JSON.stringify(sipsOf(w, r.date));
    const old = sipsOf(w, r.date).find((s) => s.src === 'import'), own = sipsOf(w, r.date).filter((s) => s.src !== 'import'); w.sips[r.date] = own;
    const own_ml = total(w, r.date);
    if (ml > own_ml) own.push({ id: old ? old.id : ctx.id(), ml: ml - own_ml, at: null, src: 'import' });
    w.log[r.date] = own.map((s) => s.ml); w.sync = w.sync || {}; w.sync[r.date] = total(w, r.date);
    if (JSON.stringify(own) !== before) changed.push(r.date);
  }
  return changed;
}
