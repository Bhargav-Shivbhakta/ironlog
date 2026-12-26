// The starter categories (BUD-251, port of apps/budget.html "First time this profile opens Budget: seed a starter category set"): the first time a
// person opens Budget, their own side gets DEFAULT_PERSONAL_CATEGORIES and the household's shared side DEFAULT_SHARED_CATEGORIES (once per household,
// whoever gets there first). Once means once: a flag in the person's budget settings and one in the household's, so deleting every category never
// brings them back. A side that already has categories (old data, a partner who was first) only gets its flag. Fixed ids (seed-<side>-<n>), so two
// devices seeding at the same moment write the same records, never two sets. Returns null when nothing was added, else {added, msg, undo}.
// Only the server's word counts (strict server reads, data/store/store.js): offline, on a new device's empty cache or after a failed read, nothing
// is written, so an existing person's categories are never joined by a second set. The household's side is seeded (and flagged) only by someone
// who may edit the household's Budget: a viewer, or a household joined without edit, leaves it to the other person and writes nothing there.
import { DEFAULT_PERSONAL_CATEGORIES, DEFAULT_SHARED_CATEGORIES, seedCategories } from './core.js';

const MINE = { kind: 'settings', id: 'budget' }, HH = { kind: 'settings', id: 'budget', owner: null };
const FLAG = 'catsSeeded', STRICT = { source: 'server', strict: true };
export const seedId = (scope, i) => `seed-${scope === 'shared' ? 's' : 'p'}-${String(i + 1).padStart(2, '0')}`;   // 01..10: a read sorted by id keeps the default order

// may this person write the household's budget settings and categories? (the store's own check, the one a write would meet)
export const mayShared = (st) => !!st.householdWritable && st.householdWritable('budgetCategories', seedId('shared', 0)) && st.householdWritable('settings', 'budget');

export async function seedDefaults(eng) {
  const st = eng.store; if (!st || !st.online || !st.online()) return null;
  const shared = mayShared(st);
  let hh = null; const cats = {};
  try {
    const [mine, h] = await Promise.all([st.get(MINE, STRICT), shared ? st.get(HH, STRICT) : null]); hh = h;
    const want = [!(mine && mine[FLAG]) && 'personal', shared && !(hh && hh[FLAG]) && 'shared'].filter(Boolean);
    if (!want.length) return null;
    for (const sc of want) cats[sc] = await st.query('budgetCategories', [], { ...STRICT, ...(sc === 'shared' ? { owner: null } : {}) });
  } catch { return null; }          // the server could not be asked: nothing is written, a later open tries again
  const made = [];
  for (const [scope, rows] of Object.entries(cats)) {
    const spend = rows.filter((c) => !c.deleted && c.kind !== 'income');
    if (!spend.length) { let i = 0; for (const c of seedCategories(scope === 'shared' ? DEFAULT_SHARED_CATEGORIES : DEFAULT_PERSONAL_CATEGORIES, () => seedId(scope, i++))) { const { id, ...data } = c; await eng.mk(scope, 'budgetCategories', data, id); made.push([scope, id]); } }
    if (scope === 'personal') await eng.settings({ [FLAG]: true });
    else if (hh) await st.update(HH, { [FLAG]: true }); else await st.create('settings', { [FLAG]: true }, { id: 'budget', owner: null });
  }
  if (!made.length) return null;
  return { added: made.length, msg: `Added ${made.length} starter categories`, undo: async () => { for (const [scope, id] of made) await eng.del(scope, 'budgetCategories', id); } };
}
