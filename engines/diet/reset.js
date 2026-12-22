// "Reset data" (the original's resetData, apps/diet.html): my plan goes back to how it started (original.js), and my food history and what I added since
// (meals, recipes, foods) are removed. Removals are soft, so Undo brings everything back. Another person's records are never touched, nor what their meals use;
// Grocery's stock belongs to Grocery and stays.
import { GOALS_IDS } from './keys.js';

const ms = (t) => (!t ? 0 : t.toMillis ? t.toMillis() : t.seconds != null ? t.seconds * 1000 : +new Date(t));

export function createReset({ store, setup, original, load }) {
  // {ok:false} when there is nothing to reset; else {ok, count, undo}
  return async function reset() {
    const me = store.me(), mine = (r) => !r.owner || r.owner === me;
    const back = await original.restore(), o = await setup.rec(GOALS_IDS.original), gone = [];
    const diary = await store.query('diary');                       // every day: no range, so no index of its own
    for (const e of diary) if (mine(e) && (!e.profileId || e.profileId === me)) gone.push({ kind: 'diary', id: e.id });
    if (o) {                                                  // no record of a start: the plan was never changed, so only the history goes
      const { S } = await load(), had = (kind) => new Set((o[kind] || []).map((x) => x.id));
      const meals = had('meals'), recipes = had('recipes'), foods = had('foods');
      for (const m of S.meals) if (m.profileId !== me) for (const id of m.recipeIds || []) recipes.add(id);
      for (const m of S.meals) if (mine(m) && m.profileId === me && !meals.has(m.id)) gone.push({ kind: 'meals', id: m.id });
      for (const r of S.recipes) { if (mine(r) && !recipes.has(r.id)) gone.push({ kind: 'recipes', id: r.id }); else for (const i of r.items || []) foods.add(i.foodId); }
      for (const f of S.foods) if (mine(f) && !foods.has(f.id) && ms(f.createdAt) >= ms(o.createdAt)) gone.push({ kind: 'foods', id: f.id });
    }
    if (!gone.length && !back.ok) return { ok: false };
    if (gone.length) await store.batch(gone.map((ref) => ({ op: 'softDelete', ref })));
    return { ok: true, count: gone.length + (back.ok ? back.count : 0), undo: async () => { if (gone.length) await store.batch(gone.map((ref) => ({ op: 'restore', ref }))); if (back.ok) await back.undo(); } };
  };
}
