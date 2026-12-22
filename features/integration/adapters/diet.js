// What Diet provides (contract.js PROVIDES.diet): the diary and recipes as Cook and Schedule read them, people and their allergies, the day's targets
// (with the training-day raise), what the plan needs from the shops, and a plan that already swapped what the pantry's allergen tags rule out.
import { weekday } from '../../../engines/time/civil.js';
import { planWeek, pantryStock, trainingDayTargets, groceryLines, mealPort, RULES } from '../../../engines/diet/index.js';

export function createDietAdapter(h) {
  const D = () => h.engine('diet');
  const state = async () => { const { me, S } = await (await D()).diary.state(); return { me, S }; };
  // foods carry the allergens of the pantry product they are linked to (the household's tags win over nothing, and add to what the food says)
  async function foodsTagged(S) {
    const tags = Object.fromEntries((await (await h.adapter('grocery')).taggedProducts()).map((p) => [p.id, p]));
    return S.foods.map((f) => { const p = f.groceryProductId && tags[f.groceryProductId]; if (!p) return f; const u = (a, b) => [...new Set([...(a || []), ...(b || [])])]; return { ...f, allergens: u(f.allergens, p.allergens), mayContain: u(f.mayContain, p.mayContain) }; });
  }
  return {
    // Cook together: the live `S` shape
    async state() { const { me, S } = await state(), names = h.nameOf, eng = await D(), meals = [...S.meals], recipes = [...S.recipes];
      // the others' meals and recipes too, where they share them with me
      for (const id of eng.household()) { const t = await eng.meals.of(id); if (!t) continue; for (const [list, from] of [[meals, t.meals], [recipes, t.recipes]]) for (const x of from) if (!list.some((y) => y.id === x.id)) list.push(x); }
      return { foods: S.foods, recipes, meals, profiles: Object.fromEntries(h.people().map((id) => [id, { name: names(id) }])), me }; },
    async people() { const eng = await D(), al = await eng.allergies.get(); return h.people().map((id) => ({ id, name: h.nameOf(id), allergies: id === h.me() ? (al.items || []).map((i) => ({ allergen: i.key, strength: i.strength })) : [] })); },
    async logMine(date, mealId, recipeIds) { const r = await (await D()).diary.logMeal(date, mealId, recipeIds); this._last = r; return r; },
    // create a meal slot for any household person, and who may be picked (features/diet/PORTS.md)
    async mealCreate(spec) { return mealPort({ engine: await D(), me: h.me, nameOf: h.nameOf }).mealCreate(spec); },
    async mealPeople() { return mealPort({ engine: await D(), me: h.me, nameOf: h.nameOf }).mealPeople(); },
    async addRecipe(person, mealId, recipeId) { return mealPort({ engine: await D(), me: h.me, nameOf: h.nameOf }).addRecipe(person, mealId, recipeId); },
    async removeRecipe(person, mealId, recipeId) { return mealPort({ engine: await D(), me: h.me, nameOf: h.nameOf }).removeRecipe(person, mealId, recipeId); },
    async logPartner() { throw new Error('Logging for the partner needs their diary shared at edit'); },
    async askPartner() { return { asked: true }; },
    async undoMine() { const r = this._last; if (r && r.undo) await (await D()).diary.revert(r.undo); this._last = null; },
    async saveCookedWeight(recipeId, grams) { const eng = await D(), { S } = await state(), r = S.recipes.find((x) => x.id === recipeId); if (!r) return; const { id, ...rest } = r; await eng.recipes.save({ id, ...rest, batch: { ...(r.batch || {}), cookedG: grams } }); },
    async totals(date) { return (await D()).diary.totals(date || h.today()); },
    async energy(date) { return (await D()).energy.forDate(date || h.today()); },
    // the day's targets; on a training day the protein rises (and kcal for Keep and Gain), inside the limits (AUT-040). `raise: false` = the person said "use normal targets today".
    async targetsFor(date, { raise } = {}) {
      if (raise === undefined) raise = (await h.kv.get('diet.td.' + (date || h.today()))) === 'on';
      const eng = await D(), tg = await eng.setup.rec('targets'), su = await eng.setup.rec('setup'); if (!tg) return null;
      const trained = await (await h.adapter('training')).isTrainingDay(date || h.today());
      const r = trainingDayTargets({ kcal: tg.kcal, protein: tg.protein }, { trainingDay: raise && trained, goal: su && su.goal, proteinMax: tg.proteinMax });
      return { kcal: r.kcal, protein: r.protein, base: { kcal: tg.kcal, protein: tg.protein }, trainingDay: !!trained, raised: !!r.raised, note: r.note || '' };
    },
    // what the plan for these dates needs from the shops: [{productId, name, qty, unit, foodId}] (only foods linked to a Grocery product carry a productId)
    async planNeeds(from, to) {
      const { me, S } = await state(), need = {};
      for (const e of S.diary || []) {
        if (e.status !== 'planned' || e.profileId !== me || e.date < from || e.date > to) continue;
        for (const c of e.consumption || []) { const f = S.foods.find((x) => x.id === c.foodId); if (!f) continue; const n = need[f.id] || (need[f.id] = { foodId: f.id, productId: f.groceryProductId || null, name: f.name, unit: f.unit, qty: 0 }); n.qty += Number(c.qty) || 0; }
      }
      return Object.values(need);
    },
    // a week plan from the person's own recipes, the pantry and the money, with the household's allergen tags on every food
    async plan({ from, days = 7, budget = null } = {}) {
      const eng = await D(), { me, S } = await state(), allergies = await eng.allergies.get(), inv = await (await h.adapter('grocery')).dietInventory().then((g) => g.read());
      const S2 = { ...S, foods: await foodsTagged(S) };
      return planWeek(S2, { pid: me, from: from || h.today(), days, pantry: pantryStock(S2, inv), budget, allergies });
    },
    async planToList(plan) { const listed = await (await h.adapter('grocery')).listed(); return groceryLines(plan, listed); },
    // Schedule: meals linked to a block (by slot name) and ticking them
    async forBlock(date, blockId) {
      const s = await h.adapter('schedule'), blk = (await s.blocks(date)).find((b) => b.id === blockId); if (!blk || blk.link !== 'diet') return [];
      const { me, S } = await state(), rows = await (await D()).diary.rows(date); const wd = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][weekday(date)];
      const mine = (S.meals || []).filter((m) => m.profileId === me), linked = (m) => (m.scheduleBlocks || []).some((b) => b.wd === wd && b.label === blk.label);
      const slot = mine.find(linked) || mine.find((m) => !(m.scheduleBlocks || []).length && blk.label.toLowerCase().includes(m.slot.toLowerCase()));
      return slot ? [{ id: slot.id, title: slot.slot, done: rows.some((r) => r.mealId === slot.id && (r.status === 'eaten' || r.status === 'skipped')) }] : [];
    },
    async tick(mealId, done = true) { const eng = await D(), { S } = await state(), m = S.meals.find((x) => x.id === mealId); if (!m) return { ok: false }; const r = await eng.diary.logMeal(h.today(), mealId, m.recipeIds || []); return { ok: !!r, undo: r && r.undo ? () => eng.diary.revert(r.undo) : null, done }; },
  };
}
export { RULES };
