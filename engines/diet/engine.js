// The Diet engine: reads and writes through data/store, announces on the bus, uses the pure modules for every rule.
// createDiet({store, bus, today, now, rand, kv, inventory, estimators, partnerUid, appVersion, textVersion})
//   members(): uids of the household (default: partnerUid). mayEdit(uid): true when that person gave me Diet edit (default: no).
//   today(): 'YYYY-MM-DD'.  kv: device store {get,set,del} (the safety-screen result lives only here).
//   inventory: {read(): Promise<groceryState|null>, write(g): Promise<void>} (Grocery's stock; default none = hand-off skipped).
//   estimators: {cardio(entry, kg) -> {active}|null, cardioSteps(entry) -> n} from the Training engine; without them only the saved watch values count.
// Writes go to the signed-in person only; reading the partner uses {owner} and the store's permit decides.
import { loadState, snapshot, diffOps } from './engine-state.js';
import { WINDOW_DAYS } from './read.js';
import { statusOf, dayRows, totals, goals as goalsOf, week, streak, flex } from './diary.js';
import * as L from './log.js';
import { applyJobs, unlinkedFoods } from './grocery.js';
import { createSetup } from './engine-setup.js';
import { createEnergy } from './engine-energy.js';
import { addDays, daysBetween } from '../time/civil.js';
import { revertOps } from './engine-undo.js';
import { recents, savedMeals } from './recents.js';
import { createLibrary } from './engine-library.js';
import { createTogether } from './together.js';
import { createMeals } from './meals.js';

export function createDiet(deps) {
  const { store, bus, today, now = Date.now, rand = Math.random, inventory = null } = deps;
  const emit = (type, data) => bus && bus.emit(type, data);
  const issued = new Set();       // entry ids this engine has handed out, so two changes running at once in the same millisecond never share one (review diet-confirm)
  const ctx = () => ({ today: today(), now, rand, issued });
  const base = () => ({ store, bus, today, now, kv: deps.kv || null, emit, appVersion: deps.appVersion, textVersion: deps.textVersion });

  // An older day being looked at (History, jump to a date): reads and changes then load the diary back to it, plus a week for the week strip and copy-previous-day.
  let viewing = null;
  const span = () => (viewing ? Math.max(WINDOW_DAYS, daysBetween(viewing, today()) + 8) : WINDOW_DAYS);

  // one change: load a copy of the state, run the pure function on it, write only the difference, hand stock to Grocery, announce.
  async function act(fn, { events } = {}) {
    const days = span(), { me, S } = await loadState(store, { today: today(), days, partnerUid: deps.partnerUid }), before = { ...snapshot(S), days };   // undo compares the same window
    const res = (await fn(S, me, ctx())) || {};
    if (res.changed === false && !res.force) return res;
    const ops = diffOps(before, S); if (ops.length) await store.batch(ops);
    const out = { ...res, ops: ops.length, undo: ops.length ? before : null };
    if (res.jobs && res.jobs.length && inventory) out.stock = await handOff(S, res.jobs);
    if (events) for (const e of events(S, res, me)) emit(e[0], e[1]);
    return out;
  }
  async function handOff(S, jobs) {
    const g = await inventory.read(), r = applyJobs(S, jobs, g, today(), { skipOnList: true });
    if (r.g && !r.skipped && r.g !== g) await inventory.write(r.g);
    return { low: r.low, skipped: !!r.skipped, unlinked: unlinkedFoods(S, jobs).map((f) => f.id) };
  }
  const entry = (S, id) => (S.diary || []).find((x) => x.id === id);
  const logged = (S, res) => { const e = res.id && entry(S, res.id); return e && statusOf(e) === 'eaten' ? [['meal.logged', { diaryId: e.id, date: e.date, mealId: e.mealId || '' }]] : []; };

  // ---- reads (own or the partner's) ----
  async function view(o = {}) { const { me, S } = await loadState(store, { owner: o.owner, today: today(), days: span(), partnerUid: deps.partnerUid }); return { me, S }; }
  const reads = {
    state: async (o) => view(o),                                  // {me, S}: the loaded copy, for the screens that use the pure helpers
    recents: async (n) => { const { me, S } = await view(); return recents(S, me, n); },
    saved: async () => { const { me, S } = await view(); return savedMeals(S, me); },
    rows: async (date, o) => { const { me, S } = await view(o); return dayRows(S, me, date, today()); },
    totals: async (date, o) => { const { me, S } = await view(o); return totals(S, me, date, today()); },
    goals: async (o) => { const { me, S } = await view(o); return goalsOf(S, me); },
    week: async (date, o) => { const { me, S } = await view(o); return week(S, me, date, today()); },
    streak: async (o) => { const { me, S } = await view(o); return streak(S, me, today()); },
    flex: async (o) => { const { me, S } = await view(o); return flex(S, me, today()); },
  };

  // ---- the diary ----
  const diary = {
    ...reads,
    viewDate: (date) => { viewing = date && date < today() ? date : null; },
    setStatus: (date, rowKey, val) => act((S, me, c) => L.setStatus(S, me, date, rowKey, val, c), {
      events: (S, r) => (!r.changed ? [] : val === 'eaten' ? logged(S, r) : val === 'skipped' ? [['meal.skipped', { diaryId: r.id, date, mealId: (entry(S, r.id) || {}).mealId || '' }]] : []) }),
    logMeal: (date, mealId, recipeIds) => act((S, me, c) => L.logMealWith(S, me, date, mealId, recipeIds.map((id) => S.recipes.find((r) => r.id === id)).filter(Boolean), c), { events: logged }),
    undoLogMeal: (date, mealId, id) => act((S, me) => { L.undoLogMealWith(S, me, date, mealId, id); return { changed: true }; }),
    quickAdd: (date, o = {}) => act((S, me, c) => { if (o.replaceId) L.replaceEntry(S, o.replaceId); return L.quickAdd(S, me, date, o, c); }, { events: logged }),
    logFood: (date, foodId, qty, unit, o = {}) => act((S, me, c) => { if (o.replaceId) L.replaceEntry(S, o.replaceId); return L.logFoodPage(S, me, date, foodId, qty, unit, c); }, { events: logged }),
    logSaved: (date, recipeId, o = {}) => act((S, me, c) => { if (o.replaceId) L.replaceEntry(S, o.replaceId); return L.logSavedRecipe(S, me, date, recipeId, c); }, { events: logged }),
    logRecipe: (date, draft, o) => act((S, me, c) => L.logRecipe(S, me, date, draft, o, c), { events: logged }),
    logPlate: (date, plate, o) => act((S, me, c) => L.logPlate(S, me, date, plate, o, c), { events: logged }),
    logFullDay: (date) => act((S, me, c) => L.logFullDay(S, me, date, c)),
    copyDay: (date) => act((S, me, c) => L.copyDay(S, me, date, c)),
    planDay: (date) => act((S, me, c) => L.logPlanForDay(S, me, date, c)),
    seedPlan: (date) => act((S, me, c) => ({ changed: L.seedPlan(S, me, date, c) })),
    // picks = [{date, mealId, recipeIds}] from a meal plan the person accepted
    applyPlan: (picks) => act((S, me, c) => { let n = 0; for (const p of picks) if (L.applyChoice(S, me, p.date, p.mealId, p.recipeIds, c).changed) n++; return { changed: n > 0, count: n }; }),
    addMeal: (date, mealId) => act((S, me, c) => L.addPlanMeal(S, me, date, mealId, c)),
    weighIns: async (days = 60) => { const from = addDays(today(), -days); return (await store.query('checkins', [['date', '>=', from]])).map((c) => ({ date: c.date || c.id, weight: +c.weight })).filter((w) => w.weight > 0).sort((a, b) => (a.date < b.date ? -1 : 1)); },
    remove: (id) => act((S) => ({ changed: L.removeEntry(S, id) })),
    setNote: (id, note) => act((S) => ({ changed: L.setNote(S, id, note) })),
    // Undo of any change above: pass the `undo` it returned. Stock handed to Grocery is not given back (the live app does not either).
    revert: async (before) => { const { S } = await loadState(store, { today: today(), days: before.days || WINDOW_DAYS, partnerUid: deps.partnerUid }), ops = revertOps(S, before); if (ops.length) await store.batch(ops); return { ops: ops.length }; },
    editAmounts: (id, rows) => act((S) => L.editAmounts(S, id, rows)),
  };
  const recipes = {
    list: async () => (await view()).S.recipes,
    async save(r) { const { id, ...data } = r; const ref = await store.create('recipes', data, id ? { id } : {}); emit('recipe.saved', { recipeId: ref.id }); return ref; },
  };
  const foods = { list: async () => (await view()).S.foods, save: async (f) => { const { id, ...data } = f; return store.create('foods', data, id ? { id } : {}); } };

  const setup = createSetup(base()), energy = createEnergy({ ...base(), estimators: deps.estimators || {}, setup, totals: (d) => reads.totals(d), totalsFor: async (dates) => { const { me, S } = await view(); return dates.map((d) => totals(S, me, d, today())); } });
  const library = createLibrary({ store, today, emit, setup }), household = () => (deps.members ? deps.members().filter((x) => x !== store.me()) : deps.partnerUid ? [deps.partnerUid] : []);
  const meals = createMeals({ store, emit, household, mayEdit: deps.mayEdit });
  diary.logTogether = createTogether({ store, emit, view, canEdit: meals.canEdit, handOff, inventory, now });
  for (const k of ['save', 'remove']) { const run = meals[k]; meals[k] = async (...a) => { await library.original.keep(); return run(...a); }; }   // DIET-185: keep the plan as it was (original.js)
  return { household, meals, library, diary, recipes, foods, setup, energy, allergies: setup.allergies, prefs: setup.prefs, habits: setup.habits, pin: setup.pin, weekly: setup.weekly, pace: setup.pace, targets: setup.targets, handOff };
}
