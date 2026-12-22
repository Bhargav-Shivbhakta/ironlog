// Cook together: one cooked dish logged as each person's own plate ("Log both plates"). Each plate is written to its owner's diary; another person's
// needs their Diet edit right (mayEdit), asked here and again by the store's permit and the rules. A meal already logged is not logged twice, a planned
// row of that meal becomes the eaten one, the pantry is charged once for what was plated, and one Undo takes every plate back.
import { consumptionFor, isPot, potPlateG, recipeServingN, applyConsumption } from './recipes.js';
import { plain } from './engine-state.js';

export function createTogether({ store, emit = () => {}, view, canEdit, handOff, inventory = null, now = Date.now }) {
  // plates: [{person (uid; null or me = my own), servings}], slot = the meal's name ("Lunch") or ''
  return async function logTogether(date, { recipeId, slot = '', plates = [] } = {}) {
    const me = store.me(), mine = (await view()).S, r = mine.recipes.find((x) => x.id === recipeId);
    if (!r || !(r.items || []).length) return { ok: false, why: 'missing', logged: [] };
    const logged = [], already = [], refused = [], undo = [], used = [];
    let n = 0;
    for (const p of plates) {
      const uid = p.person || me, other = uid !== me, owner = other ? { owner: uid } : {};
      if (other && !(await canEdit(uid))) { refused.push(uid); continue; }
      const S = other ? (await view({ owner: uid })).S : mine, pot = isPot(r), k = pot ? 1 : Math.max(0.25, +p.servings || 1);
      const meal = slot ? (S.meals || []).find((x) => x.profileId === uid && String(x.slot).toLowerCase() === slot.toLowerCase()) : null;
      const rows = (S.diary || []).filter((x) => x.date === date && x.profileId === uid && !x.replaced && (meal ? x.mealId === meal.id : x.recipeId === r.id));
      if (rows.some((x) => (x.status || 'eaten') === 'eaten')) { already.push(uid); continue; }
      const before = rows.find((x) => x.status === 'planned') || null;
      const per = recipeServingN(mine, r, pot ? uid : undefined);
      const nutrition = Object.fromEntries(Object.entries(per).map(([key, v]) => [key, Math.round(v * k * 100) / 100]));
      const factor = pot ? potPlateG(mine, r, uid) / (+r.batch.cookedG || 1) : k / (+r.servings || 1);
      const consumption = factor > 0 ? consumptionFor(mine, r.items, factor) : [];
      const id = before ? before.id : 'd-' + now() + '-t' + (n++);
      const data = { date, profileId: uid, recipeId: r.id, name: meal ? meal.name : r.name, detail: meal ? r.name : 'Saved recipe', icon: (meal && meal.icon) || '🍽️', ...(meal ? { mealId: meal.id } : {}), servings: k, recipeServings: r.servings || 1, nutrition, status: 'eaten', note: '', consumption };
      try { await store.create('diary', data, { id, ...owner }); } catch { refused.push(uid); continue; }
      logged.push(uid); used.push(...consumption);
      undo.push(() => (before ? store.create('diary', plain(before), { id, ...owner }) : store.softDelete({ kind: 'diary', id, ...owner })));
    }
    if (used.length) { applyConsumption(mine, used, -1); if (inventory) await handOff(mine, [{ items: used.map((c) => ({ foodId: c.foodId, qty: c.qty, unit: (mine.foods.find((f) => f.id === c.foodId) || {}).unit || 'g' })) }]); }
    if (logged.includes(me)) emit('meal.logged', { date, mealId: '' });
    return { ok: logged.length > 0, logged, already, refused, undo: async () => { for (const u of undo) await u(); } };
  };
}
