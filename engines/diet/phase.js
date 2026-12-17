// The diet phase menu (opt-in): swap a person's goals and default recipes to the menu of the current phase, remember what was there,
// and put it back. Port of assets/plan-engine.js rebuildPlanned, applyDietPhase, restoreDietMenu, menuTotals.
// D is the plan data (kind trainingPlan, `diet` and `menus` parts, `phases`); the plan holds the numbers, this file holds only the rules.
// Eaten, skipped and replaced entries and past days are never touched; only unlogged auto-planned entries from today on are rebuilt.
const clone = (o) => JSON.parse(JSON.stringify(o));
const fmt = (t, v) => String(t).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : ''));

export function createDietPhase(D) {
  const PHASES = (D && D.phases) || [], DIET = (D && D.diet) || {}, MENUS = (D && D.menus) || {}, EFFECTIVE = D && D.effective, END = D && D.end;
  const PID = DIET.profileId, DEFAULT_RECIPES = Object.keys(DIET.recipeFor || {});
  function phaseFor(date) {
    if (!date || date < EFFECTIVE) return null;
    for (const p of PHASES) if (date >= p.start && date <= p.end) return p;
    return date > END ? PHASES[PHASES.length - 1] : null;
  }
  function rebuildPlanned(state, today) {
    if (Array.isArray(state.diary)) state.diary = state.diary.filter((e) => !(e.profileId === PID && e.date >= today && e.status === 'planned' && !e.replaced && e.mealId && String(e.id).indexOf(DIET.plannedIdPrefix) === 0));
    if (state.planSeeded) for (const k of Object.keys(state.planSeeded)) { const p = k.split('|'); if (p[0] === PID && p[1] >= today) delete state.planSeeded[k]; }
  }
  function applyDietPhase(state, today) {
    const ph = phaseFor(today) || PHASES[0];
    if (!state || !state.recipes || !state.meals) return false;
    const m = MENUS[ph.n]; if (!m) return false;
    if (state.bPhaseApplied == null) {   // back up only before the FIRST apply, so repeated applies never overwrite the original
      state.bMenuBackup = {
        goals: clone((state.profiles && state.profiles[PID] && state.profiles[PID].goals) || {}),
        recipes: state.recipes.filter((r) => DEFAULT_RECIPES.indexOf(r.id) !== -1).map(clone),
        dinnerRule: (state.meals.find((x) => x.id === DIET.dinnerMealId) || {}).rule || '',
      };
    }
    state.profiles = state.profiles || {}; state.profiles[PID] = state.profiles[PID] || { name: DIET.profileName };
    state.profiles[PID].goals = { calories: ph.cal, protein: ph.protein, carbs: ph.carbs, fat: ph.fat };
    for (const rid of DEFAULT_RECIPES) {
      const r = state.recipes.find((x) => x.id === rid); if (!r) continue;
      r.items = clone(m[DIET.recipeFor[rid]]);
      const t = (DIET.recipeText || {})[rid]; if (t) { if (t.name) r.name = t.name; if (t.method) r.method = t.method; }
    }
    const dinner = state.meals.find((x) => x.id === DIET.dinnerMealId);
    if (dinner) dinner.rule = fmt(DIET.dinnerRule, { n: ph.n, cal: ph.cal, protein: ph.protein });
    rebuildPlanned(state, today);
    state.bPhaseApplied = ph.n; return true;
  }
  // Puts back what applyDietPhase replaced. With no backup it falls back to `seed` ({recipes, goals, dinnerRule}). Returns 'backup' | 'seed' | false.
  function restoreDietMenu(state, today, seed) {
    if (!state || !state.recipes) return false;
    let src = null, how = false;
    if (state.bMenuBackup && state.bMenuBackup.recipes && state.bMenuBackup.recipes.length) { src = state.bMenuBackup; how = 'backup'; }
    else if (seed && seed.recipes) { src = seed; how = 'seed'; }
    if (!src) return false;
    for (const br of src.recipes) { const r = state.recipes.find((x) => x.id === br.id); if (r) { for (const k of Object.keys(r)) delete r[k]; Object.assign(r, clone(br)); } }
    if (src.goals && Object.keys(src.goals).length) { state.profiles = state.profiles || {}; state.profiles[PID] = state.profiles[PID] || { name: DIET.profileName }; state.profiles[PID].goals = clone(src.goals); }
    const dinner = state.meals.find((x) => x.id === DIET.dinnerMealId); if (dinner && src.dinnerRule != null) dinner.rule = src.dinnerRule;
    rebuildPlanned(state, today);
    delete state.bPhaseApplied; delete state.bMenuBackup; return how;
  }
  function menuTotals(n, nut) {   // nut(items) -> {cal, p, f, c}
    const m = MENUS[n]; if (!m || !nut) return null;
    let all = []; (DIET.totalKeys || []).forEach((k) => { all = all.concat(m[k] || []); });
    return nut(all.concat(DIET.totalExtras || []));
  }
  return { phaseFor, rebuildPlanned, applyDietPhase, restoreDietMenu, menuTotals };
}
