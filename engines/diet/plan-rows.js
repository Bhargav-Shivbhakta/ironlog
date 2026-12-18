// Which meals of a day the plan puts on the diary, and what each row says. One rule for the engine (log.js seedPlan writes these rows) and the Today peek (read.js shows
// them without writing): a meal is planned when the day has no entry of that name yet and the meal has a recipe. Pure: nothing is changed here.
import { mealNutrition, recipesForMeal } from './recipes-core.js';

// [{i, m, rs, name, detail, icon, nutrition}] in meal order; `i` is the meal's place among this person's meals (the stored id uses it)
export function planRows(S, pid, date) {
  const names = {}; (S.diary || []).filter((x) => x.date === date && x.profileId === pid).forEach((x) => { names[x.name] = 1; });
  return (S.meals || []).filter((m) => m.profileId === pid && !names[m.name]).map((m, i) => ({ i, m, rs: recipesForMeal(S, m) })).filter((x) => x.rs.length)
    .map((x) => ({ ...x, name: x.m.name, detail: x.rs.map((r) => r.name).join(' + '), icon: x.m.icon, nutrition: mealNutrition(S, x.m) }));
}
