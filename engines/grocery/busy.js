// The Diet and Schedule side of the busy-week rule (G-BUSY, family-auto.js ports): find the first busy evening whose dinner takes long and put the quick
// recipe's missing ingredients on the list. The Undo token is what changed on the list, as plain data, so it still works after the app was closed.
import { mealsFromDiet, mealOfRecipe, QUICK_MIN } from './smart.js';

// grocery() -> engine; diet() -> Diet's state; busy({from, days}) -> Schedule's events; people() -> household allergens
export function createBusyPorts({ grocery, diet, busy, today, people = () => [] }) {
  const read = async () => {
    const g = await grocery(), S = await diet(), from = today();
    if (!S) return null;
    const quick = (S.recipes || []).map((r) => mealOfRecipe(S, r)).filter((q) => q.minutes && q.minutes <= QUICK_MIN);
    const built = await g.smart.build(mealsFromDiet(S, { from }), { busy: await busy({ from, days: 7 }), quick, people: people() });
    return { g, S, built };
  };
  const lines = async (g) => g.linesOf((await g.settings()).activeWeek);
  return {
    async busyDay() {
      const r = await read(), s = r && r.built.swaps[0];
      return s ? { date: s.date, label: s.day, why: s.to.name + ', ' + s.to.minutes + ' min' } : null;
    },
    async quickMeal(date) {
      const r = await read(), s = r && r.built.swaps.find((x) => x.date === date); if (!s) return null;
      const { g, S } = r, recipe = S.recipes.find((x) => x.id === s.to.recipeId), plates = (mealsFromDiet(S, { from: date, days: 1 }).find((m) => m.slot === s.slot && m.recipeId === s.from.recipeId) || { people: [1] }).people.length;
      const one = await g.smart.build([mealOfRecipe(S, recipe, plates)], { people: people() });
      if (!one.count) return { added: [], changed: [] };                          // everything is at home already: nothing to add
      const before = new Map((await lines(g)).map((x) => [x.id, x]));
      await g.smart.add(one);
      const after = await lines(g);
      return { added: after.filter((x) => !before.has(x.id)).map((x) => x.id),
        changed: after.filter((x) => before.has(x.id) && before.get(x.id).plannedQty !== x.plannedQty).map((x) => ({ id: x.id, qty: before.get(x.id).plannedQty, note: before.get(x.id).note || '' })) };
    },
    async unQuick(token) {
      if (!token) return;
      const g = await grocery();
      for (const id of token.added || []) { const x = await g.line(id); if (x && !(x.purchasedQty > 0)) await g.removeLine(id); }
      if ((token.changed || []).length) { const t = g.journal.tx('quick meal back'); for (const c of token.changed) await t.put('shopLines', c.id, { plannedQty: c.qty, note: c.note }); await t.done('Removed'); }
    },
  };
}
