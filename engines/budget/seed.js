// The starter categories (BUD-251, port of apps/budget.html "First time this profile opens Budget: seed a starter category set"): the first time a
// person opens Budget, their own side gets DEFAULT_PERSONAL_CATEGORIES and the household's shared side DEFAULT_SHARED_CATEGORIES (once per household,
// whoever gets there first). Once means once: a flag in the person's budget settings and one in the household's, so deleting every category never
// brings them back. A side that already has categories (old data, a partner who was first) only gets its flag. Fixed ids (seed-<side>-<n>), so two
// devices seeding at the same moment write the same records, never two sets. Categories are all in the windowed book (cache.js loadWin), so the
// whole history is never read for this. Returns null when nothing was added, else {added, msg, undo}.
import { DEFAULT_PERSONAL_CATEGORIES, DEFAULT_SHARED_CATEGORIES, seedCategories } from './core.js';
import { L } from './month.js';

const HH = { kind: 'settings', id: 'budget', owner: null };
const FLAG = 'catsSeeded';
export const seedId = (scope, i) => `seed-${scope === 'shared' ? 's' : 'p'}-${String(i + 1).padStart(2, '0')}`;   // 01..10: a read sorted by id keeps the default order

export async function seedDefaults(eng) {
  const [b, mine, hh] = await Promise.all([eng.bookWin ? eng.bookWin() : eng.book(), eng.settings(), eng.store.get(HH).catch(() => null)]);
  const want = [];
  if (!mine[FLAG]) want.push(['personal', DEFAULT_PERSONAL_CATEGORIES]);
  if (!(hh && hh[FLAG])) want.push(['shared', DEFAULT_SHARED_CATEGORIES]);
  if (!want.length) return null;
  const made = [];
  for (const [scope, names] of want) {
    const spend = L(b, scope, 'categories').filter((c) => c.kind !== 'income');
    if (!spend.length) { let i = 0; for (const c of seedCategories(names, () => seedId(scope, i++))) { const { id, ...data } = c; await eng.mk(scope, 'budgetCategories', data, id); made.push([scope, id]); } }
    if (scope === 'personal') await eng.settings({ [FLAG]: true });
    else if (hh) await eng.store.update(HH, { [FLAG]: true }); else await eng.store.create('settings', { [FLAG]: true }, { id: 'budget', owner: null });
  }
  if (!made.length) return null;
  return { added: made.length, msg: `Added ${made.length} starter categories`, undo: async () => { for (const [scope, id] of made) await eng.del(scope, 'budgetCategories', id); } };
}
