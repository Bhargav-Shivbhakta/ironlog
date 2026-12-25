// The Diet "app pages" on the store: recipes, ingredients, meal slots, history, export / import, the programme menu. Each write is one batch; removals are soft (undo = restore).
import { plain } from './engine-state.js';
import { loadState } from './engine-state.js';
import { dayStat } from './diary.js';
import { GOALS_IDS } from './keys.js';
import { addDays, daysBetween } from '../time/civil.js';
import { createOriginal } from './original.js';
import { createReset } from './reset.js';
import * as P from './programme.js';

const TEXT = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
const NUMS = ['calories', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'satFat', 'sodium', 'calcium', 'iron', 'potassium', 'vitaminD'];
export const EXPORT_VERSION = 1, EXPORT_KINDS = ['foods', 'recipes', 'meals', 'diary'];
export function createLibrary({ store, today, emit, setup }) {
  const load = (days = 14) => loadState(store, { today: today(), days });
  const used = (S, foodId) => S.recipes.filter((r) => (r.items || []).some((i) => i.foodId === foodId)).map((r) => r.name);
  const cleanItems = (S, items) => (items || []).map((i) => ({ foodId: String(i.foodId), qty: Math.max(0, +i.qty || 0), unit: TEXT(i.unit, 12) })).filter((i) => i.foodId && i.qty > 0 && S.foods.some((f) => f.id === i.foodId));
  const recipes = {
    async save(r) {
      const { S } = await load(), name = TEXT(r.name, 80), items = cleanItems(S, r.items); if (!name) return { ok: false, why: 'name' }; if (!items.length) return { ok: false, why: 'items' };
      const data = { name, servings: Math.min(50, Math.max(1, +r.servings || 1)), items, method: TEXT(r.method, 2000) };
      if (r.batch && r.batch.on) data.batch = { on: true, days: Math.min(14, Math.max(1, Math.round(+r.batch.days) || 1)), perDay: Math.min(6, Math.max(1, Math.round(+r.batch.perDay) || 1)), cookedG: Math.max(0, +r.batch.cookedG || 0) };
      else if (r.id && r.batch === null) data.batch = null;                 // big pot switched off (the write merges)
      if (r.yield) data.yield = { raw: Math.max(0, +r.yield.raw || 0), cooked: Math.max(0, +r.yield.cooked || 0), portion: Math.max(0, +r.yield.portion || 0) };
      const ref = await store.create('recipes', data, r.id ? { id: r.id } : {}); emit('recipe.saved', { recipeId: ref.id }); return { ok: true, id: ref.id };
    },
    async remove(id) { await store.softDelete({ kind: 'recipes', id }); return { undo: () => store.restore({ kind: 'recipes', id }) }; },
  };
  const foods = {
    async save(f) {
      const name = TEXT(f.name, 80); if (!name) return { ok: false, why: 'name' };
      const data = { name, unit: TEXT(f.unit, 12) || 'g', basis: Math.max(1, +f.basis || 100), source: f.source || 'manual' };
      for (const k of NUMS) if (f[k] != null && Number.isFinite(+f[k])) data[k] = Math.max(0, +f[k]);
      if (Array.isArray(f.allergens)) data.allergens = f.allergens.map(String); if (Array.isArray(f.mayContain)) data.mayContain = f.mayContain.map(String);
      if (f.id && f.allergens === null) data.allergens = data.mayContain = null;   // back to unknown: an old empty list must not stay (the write merges)
      for (const k of ['pieceG', 'density']) if (+f[k] > 0) data[k] = +f[k]; else if (f.id && f[k] === 0) data[k] = 0;
      if (f.price != null && f.price !== '' && +f.price >= 0) data.price = +f.price; if (f.groceryProductId) data.groceryProductId = String(f.groceryProductId);
      const ref = await store.create('foods', data, f.id ? { id: f.id } : {}); return { ok: true, id: ref.id };
    },
    async remove(id) { const { S } = await load(), u = used(S, id); if (u.length) return { ok: false, usedBy: u }; await store.softDelete({ kind: 'foods', id }); return { ok: true, undo: () => store.restore({ kind: 'foods', id }) }; },
    usedBy: async (id) => used((await load()).S, id),
  };
  const slots = {
    list: async () => (await load()).S.meals,
    async save(m) { const name = TEXT(m.name || m.slot, 40); if (!name) return { ok: false }; const data = { slot: TEXT(m.slot || name, 40), name, time: TEXT(m.time, 12) || '12:00 PM', icon: m.icon || 'm', recipeIds: (m.recipeIds || []).map(String), profileId: store.me() }; const ref = await store.create('meals', data, m.id ? { id: m.id } : {}); return { ok: true, id: ref.id }; },
    async remove(id) { await store.softDelete({ kind: 'meals', id }); return { undo: () => store.restore({ kind: 'meals', id }) }; },
  };
  // Every day with food in it, newest first, for the last `days` days.
  async function history(days = 90) {
    const { me, S } = await load(days), t = today(), out = [];
    for (let i = 0; i <= days; i++) { const d = addDays(t, -i), s = dayStat(S, me, d, t); if (s.eaten > 0) out.push({ date: d, kcal: Math.round(s.kcal), protein: Math.round(s.protein), eaten: s.eaten, state: s.state }); }
    return out;
  }
  async function removeDay(date) {
    const { S } = await load(Math.max(60, daysBetween(date, today()) + 1)), ids = S.diary.filter((e) => e.date === date).map((e) => e.id); if (!ids.length) return { count: 0 };
    await store.batch(ids.map((id) => ({ op: 'softDelete', ref: { kind: 'diary', id } })));
    return { count: ids.length, undo: () => store.batch(ids.map((id) => ({ op: 'restore', ref: { kind: 'diary', id } }))) };
  }
  // Progress: a day-by-day series (kcal, protein, goal) and the weigh-ins.
  async function progress(days = 30) {
    const { me, S } = await load(days), t = today(), rows = [];
    for (let i = days - 1; i >= 0; i--) { const d = addDays(t, -i), s = dayStat(S, me, d, t); rows.push({ date: d, kcal: Math.round(s.kcal), protein: Math.round(s.protein), eaten: s.eaten, proteinOk: s.proteinOk }); }   // proteinOk: DIET-165, at least 90 % of the goal
    return rows;
  }
  // Water the person logged (read only, the Water app writes it): [{date, ml, goalMl}] for the days that have a total. Used by the water insight card.
  async function waterDays(days = 7) {
    const from = addDays(today(), -days), set = await store.get({ kind: 'waterPlan', id: 'settings' }).catch(() => null), base = (set && +set.goal) || 0;
    const rows = await store.query('water', [['date', '>=', from]]).catch(() => []);
    return rows.filter((r) => r.date <= today() && +r.totalMl > 0).map((r) => ({ date: r.date, ml: Math.round(+r.totalMl), goalMl: +r.goalMl > 0 ? +r.goalMl : base })).filter((d) => d.goalMl > 0).sort((a, b) => (a.date < b.date ? -1 : 1));
  }
  async function exportAll() {
    const { S } = await load(400), goals = {};
    for (const id of Object.values(GOALS_IDS)) { const r = await setup.rec(id); if (r) goals[id] = plain(r); }
    const strip = (l) => l.map((r) => ({ id: r.id, ...plain(r) }));
    return { app: 'diet', version: EXPORT_VERSION, exportedAt: today(), foods: strip(S.foods), recipes: strip(S.recipes), meals: strip(S.meals), diary: strip(S.diary), goals };
  }
  // Reads a file and says what it holds, without writing anything. {ok, counts} or {ok:false, why}.
  function inspect(text) {
    let d; try { d = JSON.parse(text); } catch { return { ok: false, why: 'This is not a Diet file.' }; }
    if (!d || d.app !== 'diet') return { ok: false, why: 'This is not a Diet file.' };
    if (d.version > EXPORT_VERSION) return { ok: false, why: 'This file is from a newer version of the app.' };
    const counts = {}; for (const k of EXPORT_KINDS) { if (d[k] != null && !Array.isArray(d[k])) return { ok: false, why: 'The file is damaged (' + k + ').' }; counts[k] = (d[k] || []).filter((r) => r && typeof r.id === 'string' && r.id.length < 80).length; }
    return { ok: true, counts, data: d };
  }
  // Adds what is new and updates what has the same id. Never deletes anything the person has now.
  async function importAll(data) {
    const ins = inspect(JSON.stringify(data)); if (!ins.ok) return ins;
    const ops = [], now = new Set();
    for (const k of EXPORT_KINDS) { const have = new Set((await store.query(k, k === 'diary' ? [['date', '>=', '2000-01-01']] : [])).map((r) => r.id)); for (const [i, r] of (data[k] || []).entries()) { if (!r || typeof r.id !== 'string' || r.id.length > 79) continue; const { id, ...rest } = r; const clean = plain(rest); if (!have.has(id)) ops.push({ op: 'create', kind: k, id, data: clean }); else ops.push({ op: 'update', ref: { kind: k, id }, fields: clean }); now.add(k + i); } }
    if (ops.length) await store.batch(ops);
    for (const id of ['targets', 'allergies', 'prefs', 'habits', 'pin', 'original']) if (data.goals && data.goals[id]) await setup.put(id, data.goals[id]);
    return { ok: true, count: ops.length };
  }
  // Edit the four daily numbers by hand (DIET-180/181). Never below the person's calorie floor; the rest is rounded and bounded.
  async function writeTargets(n) { const cur = (await setup.rec(GOALS_IDS.targets)) || {}; await setup.put(GOALS_IDS.targets, { ...cur, kcal: n.kcal, protein: n.protein, carbs: n.carbs, fat: n.fat, editedOn: today() }); emit('nutrition.goalsChanged', {}); }
  const goals = {
    async set(n) {
      const cur = (await setup.rec(GOALS_IDS.targets)) || {}, v = (x, lo, hi) => { const r = Math.round(+x); return Number.isFinite(r) && r >= lo && r <= hi ? r : null; };
      const o = { kcal: v(n.kcal, 800, 8000), protein: v(n.protein, 10, 400), carbs: v(n.carbs, 0, 1500), fat: v(n.fat, 0, 500) };
      for (const k of Object.keys(o)) if (o[k] == null) return { ok: false, why: k };
      if (cur.floor && o.kcal < cur.floor) return { ok: false, why: 'floor', floor: cur.floor };
      const before = { kcal: cur.kcal, protein: cur.protein, carbs: cur.carbs, fat: cur.fat }; await writeTargets(o); return { ok: true, undo: () => writeTargets(before) };
    },
    // the calorie schedule by weekday (rating 2026-12-23: MacroFactor, MFP): seven changes to the daily calories, Monday first, each -1000..+1000 kcal;
    // no day below the calorie floor. All zero clears it. -> {ok, undo} | {ok:false, why: 'bad'|'floor', day, floor}
    async schedule(list) {
      const cur = (await setup.rec(GOALS_IDS.targets)) || {}, d = (list || []).slice(0, 7).map((x) => Math.round(+x || 0)); while (d.length < 7) d.push(0);
      const bad = d.findIndex((x) => !Number.isFinite(x) || x < -1000 || x > 1000); if (bad >= 0) return { ok: false, why: 'bad', day: bad };
      const low = d.findIndex((x) => cur.floor && (cur.kcal || 0) + x < cur.floor); if (low >= 0) return { ok: false, why: 'floor', day: low, floor: cur.floor };
      const before = cur.schedule || null, put = async (s) => { const c2 = (await setup.rec(GOALS_IDS.targets)) || {}; await setup.put(GOALS_IDS.targets, { ...c2, schedule: s || null }); emit('nutrition.goalsChanged', {}); };
      await put(d.some((x) => x) ? d : null); return { ok: true, undo: () => put(before) };
    },
  };
  const menus = {
    get: async () => (await setup.rec('menus')) || P.emptyMenus(),
    async attach(prog) { const M = P.attach(await menus.get(), prog); await setup.put('menus', M); return M; },
    async detach(id) { const M = P.detach(await menus.get(), id); await setup.put('menus', M); return M; },
    async use(progId) { const M = await menus.get(), t = await setup.rec(GOALS_IDS.targets), r = P.use(M, progId, today(), t || {}); if (!r) return null; await setup.put('menus', r.record); await writeTargets(r.targets); return r; },
    async putBack() { const M = await menus.get(), r = P.putBack(M); if (!r) return null; await setup.put('menus', r.record); await writeTargets(r.targets); return r; },
  };
  // DIET-185: the plan as it was is kept just before the first change to it, so it can be put back (original.js)
  const original = createOriginal({ store, setup, load, writeTargets });
  for (const [o, k] of [[recipes, 'save'], [recipes, 'remove'], [slots, 'save'], [slots, 'remove'], [goals, 'set'], [menus, 'use']]) { const run = o[k]; o[k] = async (...a) => { await original.keep(); return run(...a); }; }
  return { original, reset: createReset({ store, setup, original, load }), waterDays, goals, recipes, foods, slots, history, removeDay, progress, exportAll, inspect, importAll, menus };
}
