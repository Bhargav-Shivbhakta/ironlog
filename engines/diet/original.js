// DIET-185 "Restore original plans", copy-only. The original is the person's own meals, their recipes and the daily numbers as they were
// just before the first change to them (kept once, record `goals/original`: nothing hard-coded). Putting it back only writes copies:
// a removed meal, recipe or ingredient returns, a changed meal or recipe gets its original back, and a changed recipe is first kept as
// "<name> (your version)". Nothing is deleted; the diary and pantry are not touched; ingredients (their allergens) are never overwritten.
import { plain } from './engine-state.js';
import { GOALS_IDS } from './keys.js';
import { fv } from '../../data/store/fieldops.js';

const ID = GOALS_IDS.original, NUM = ['kcal', 'protein', 'carbs', 'fat'];
const empty = (x) => x == null || x === '' || (Array.isArray(x) && !x.length);   // a field saved empty is the same as a field not there
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().filter((k) => !empty(v[k])).map((k) => [k, sorted(v[k])])) : v);
const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
const fieldsTo = (from, to) => { const f = { ...to }; for (const k of Object.keys(from)) if (!(k in to)) f[k] = fv.del(); return f; };   // an update that leaves exactly `to`
const numbers = (t) => Object.fromEntries(NUM.map((k) => [k, t[k]]));

export function createOriginal({ store, setup, load, writeTargets }) {
  const copy = (r) => ({ id: r.id, data: plain(r) });
  async function keep() {
    if (await setup.rec(ID)) return false;
    const { me, S } = await load(), meals = S.meals.filter((x) => x.profileId === me);
    if (!meals.some((x) => (x.recipeIds || []).length)) return false;               // nothing planned yet: there is no original to keep
    const used = new Set(S.recipes.flatMap((r) => (r.items || []).map((i) => i.foodId))), t = await setup.rec(GOALS_IDS.targets);
    await setup.put(ID, { meals: meals.map(copy), recipes: S.recipes.map(copy), foods: S.foods.filter((f) => used.has(f.id)).map(copy), targets: t ? numbers(t) : null });
    return true;
  }
  // {ok:false} when the plan already is the original; else {ok, count, undo}
  async function restore() {
    const o = await setup.rec(ID); if (!o) return { ok: false };
    const { S } = await load(), ops = [], back = [];
    const remove = (kind, id) => back.push({ op: 'softDelete', ref: { kind, id } });
    for (const kind of ['foods', 'recipes', 'meals']) {
      const now = new Map(S[kind].map((r) => [r.id, plain(r)]));
      for (const { id, data: then } of o[kind] || []) {
        const cur = now.get(id), data = kind === 'recipes' && cur && cur.yield ? { ...then, yield: cur.yield } : then;   // cooking weights measured later are not part of the plan
        if (!cur) { ops.push({ op: 'create', kind, id, data }); remove(kind, id); continue; }
        if (kind === 'foods' || same(cur, data)) continue;
        if (kind === 'recipes') {
          const keepId = id + '-yours', name = String(cur.name || 'Recipe').slice(0, 66) + ' (your version)', had = now.get(keepId);
          if (!had) { ops.push({ op: 'create', kind, id: keepId, data: { ...cur, name } }); remove(kind, keepId); }
          else { ops.push({ op: 'update', ref: { kind, id: keepId }, fields: fieldsTo(had, { ...cur, name }) }); back.push({ op: 'update', ref: { kind, id: keepId }, fields: fieldsTo({ ...cur, name }, had) }); }
        }
        ops.push({ op: 'update', ref: { kind, id }, fields: fieldsTo(cur, data) }); back.push({ op: 'update', ref: { kind, id }, fields: fieldsTo(data, cur) });
      }
    }
    // the daily numbers go back too, but never below the person's calorie floor of today
    const t = await setup.rec(GOALS_IDS.targets), was = t && numbers(t), goals = !!(o.targets && t && !same(was, o.targets) && !(t.floor && o.targets.kcal < t.floor));
    if (!ops.length && !goals) return { ok: false };
    if (ops.length) await store.batch(ops);
    if (goals) await writeTargets(o.targets);
    return { ok: true, count: ops.length + (goals ? 1 : 0), undo: async () => { if (back.length) await store.batch(back); if (goals) await writeTargets(was); } };
  }
  return { keep, restore };
}
