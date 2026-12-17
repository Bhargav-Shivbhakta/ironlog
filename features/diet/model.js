// The Diet screens' model: loads the day from the engine, derives what the widget and sheets show, and runs every action.
// Actions return {msg, action?: {label, run}, sheet?, arg?} (widget.js shows the toast and opens sheets). Undo is the engine's snapshot revert.
import { addDays, weekday } from '../../engines/time/civil.js';
import { REF } from './ref.js';
import { choices, recipesForMeal, recipeServingN, add, findFood, toBasisQty, sum, pantryCheck, pantryStock, allergenCheck, hasAnswered, isSafe, stockStatus, fullQty, hasChoice } from '../../engines/diet/index.js';

const fmt = (n) => Math.round(n).toLocaleString('en-US');
const MIN = -7, MAX = 6;
export const foodItem = (f) => ({ name: f.name, allergens: f.allergens, mayContain: f.mayContain, source: f.source || (f.allergens ? 'label' : 'manual') });
const kcalOf = (n) => Math.round((n && n.calories) || 0);

export function createModel({ engine, today, kv, grocery, ports = {}, services = null }) {
  const m = { v: null, off: 0, S: null, me: null, allergies: null, pending: null };
  const date = () => addDays(today(), m.off), mondayOf = (d) => addDays(d, -((weekday(d) + 6) % 7));
  const food = (id) => findFood(m.S, id);

  // habits are the person's own (kv 'diet.hab.list'), ticks per day (kv 'diet.hab.<date>'); the streak counts back from the viewed day
  async function loadHabits(d) {
    const H = await engine.habits.get(), log = H.log || {}, out = [];
    for (const h of H.list || []) { const on = !!(log[d] || {})[h.id]; let streak = 0; for (let i = on ? 0 : 1; i < 90; i++) { if (!(log[addDays(d, -i)] || {})[h.id]) break; streak++; } out.push({ id: h.id, name: h.name, on, streak }); }
    return out;
  }
  const pinned = async () => { const id = await engine.pin.get(); return id ? food(id) || null : null; };
  async function load() {
    const d = date(); if (d >= today()) await engine.diary.seedPlan(d);
    const { me, S } = await engine.diary.state(); m.S = S; m.me = me;
    const [dr, t, g, goals, targets, allergies, groc] = [await engine.diary.rows(d), await engine.diary.totals(d), null, await engine.diary.goals(), await engine.targets(), await engine.allergies.get(), grocery ? await grocery.read() : null];
    m.allergies = allergies || { answered: false, none: false, items: [] };
    const entry = (id) => (S.diary || []).find((x) => x.id === id);
    const rows = dr.rows.map((r) => ({ key: r.key, id: r.id, name: r.name, slot: r.slot, time: r.time, t: r.t, status: r.status, kcal: kcalOf(r.n), protein: Math.round(r.n.protein || 0), n: r.n, choice: r.choice, nChoices: r.choice ? choices(S, r.meal).groups[Object.keys(choices(S, r.meal).groups)[0]].length : 0, detail: r.detail, meal: r.meal, mealId: r.meal && r.meal.id, note: (entry(r.id) || {}).note || '' }));
    const extras = dr.extras.map((r) => ({ key: r.key, id: r.id, name: r.name, slot: 'Extra', time: '', t: 1e9, status: 'eaten', kcal: kcalOf(r.n), protein: Math.round(r.n.protein || 0), n: r.n, extra: true, detail: r.detail, quick: r.quick }));
    const sorted = rows.slice().sort((a, b) => (a.t || 0) - (b.t || 0));
    const open = sorted.filter((r) => r.status !== 'eaten'), eaten = sorted.filter((r) => r.status === 'eaten').concat(extras).reverse();
    const pc = groc ? pantryCheck(S, rows.map((r) => ({ ...r, key: r.key })), groc) : {}, onList = (pid) => { const w = groc && groc.weeks && groc.weeks[groc.activeWeek]; return !!(w && w.items.some((i) => i.productId === pid && (i.purchasedQty || 0) < (i.plannedQty || 1))); };
    const needed = []; for (const r of sorted) for (const b of pc[r.key] || []) { const p = (groc.products || []).find((x) => x.name === b.name); if (p && !needed.some((x) => x.pid === p.id)) needed.push({ pid: p.id, name: p.name, status: b.status, slot: r.slot, listed: onList(p.id) }); }
    const lows = groc ? (groc.products || []).filter((p) => groc.inventory[p.id] && ['finished', 'low'].includes(groc.inventory[p.id].status)).map((p) => ({ pid: p.id, name: p.name, status: groc.inventory[p.id].status, onHand: groc.inventory[p.id].onHand, unit: p.purchaseUnit, listed: onList(p.id), need: needed.find((x) => x.pid === p.id) })) : [];
    const start = mondayOf(d), week = []; for (let i = 0; i < 7; i++) { const wd = addDays(start, i); week.push({ date: wd, off: m.off + (i - ((weekday(d) + 6) % 7)), k: wd <= today() ? Math.round((await engine.diary.totals(wd)).calories) : 0, future: wd > today(), day: ['M', 'T', 'W', 'T', 'F', 'S', 'S'][i], num: +wd.slice(8) }); }
    const habits = await loadHabits(d);
    const eatenCt = rows.filter((r) => r.status === 'eaten').length + extras.length;
    const ov = kv && d === today() ? await kv.get('diet.trainday.' + d).catch(() => null) : null; if (ov && !ov.no) { goals.goals = { ...goals.goals, protein: ov.protein, calories: ov.kcal }; }
    m.v = { trainNote: ov && !ov.no ? ov.note : '', trainOff: !!(ov && ov.no), date: d, off: m.off, rows: open.concat(eaten), planned: sorted.filter((r) => r.status === 'planned'), t, goals: goals.goals, hasTargets: !!targets, targets, totals: t, left: goals.goals.calories - t.calories, next: sorted.find((r) => r.status === 'planned') || null,
      ref: REF, week, weekStart: start, groc, lows, needed, onList, habits, hab: habits.map((h) => h.on), eatenCt, count: rows.length + extras.length, streak: await engine.diary.streak(), mode: await engine.setup.mode(), allergensAnswered: hasAnswered(m.allergies), isToday: m.off === 0 };
    return m.v;
  }
  const entryOf = (id) => (m.S.diary || []).find((x) => x.id === id);
  const itemsOfEntry = (id) => { const e = entryOf(id); return e ? (e.consumption || []).map((c) => ({ ...c, f: food(c.foodId) })).filter((x) => x.f) : []; };
  const nOfItems = (items) => sum(m.S, items.map((i) => ({ foodId: i.foodId, qty: i.qty, unit: i.f.unit })));
  const checkFoods = (fs) => { if (!hasAnswered(m.allergies)) return { level: 'unanswered', lines: [], primary: 'Answer now', secondary: 'Log anyway', source: '', product: fs[0] ? fs[0].name : '' }; return allergenCheck(m.allergies, fs.map(foodItem)); };
  const lowNote = (res) => (res && res.stock && res.stock.low && res.stock.low[0] && m.off === 0 ? ' · ' + res.stock.low[0].name + ' is running low' : '');
  const undoer = (res) => (res && res.undo ? { label: 'Undo', run: async () => { await engine.diary.revert(res.undo); } } : null);
  const out = (msg, res, extra) => ({ msg, action: undoer(res), res, ...extra });
  const guard = async (fs, run, then) => { const c = checkFoods(fs); if (c.level !== 'none' && !(m.pending && m.pending.force)) { m.pending = { run: then || run }; return { sheet: 'check', arg: c }; } return run(); };
  const row = (key) => m.v.rows.find((r) => r.key === key || r.id === key);

  const act = {
    async eat(key, o = {}) {
      const r = row(key); if (!r) return null;
      if (r.choice && !o.picked) return { sheet: 'meal', arg: { id: r.id, pick: true } };
      const items = itemsOfEntry(r.id), run = async () => { const res = await engine.diary.setStatus(m.v.date, r.id, 'eaten'); return out(`${r.slot} logged · ${fmt(r.kcal)} kcal${lowNote(res)}`, res); };
      return guard(items.map((i) => i.f), run);
    },
    async skip(key) { const r = row(key); const res = await engine.diary.setStatus(m.v.date, r.id, 'skipped'); return out(`${r.slot} skipped`, res); },
    async unrow(key) { const r = row(key); if (r.extra) { const res = await engine.diary.remove(r.id); return out(`${r.name} removed`, res); } const res = await engine.diary.setStatus(m.v.date, r.id, 'planned'); return out(`${r.slot} is planned again`, res); },
    async setStatus(id, st) { const res = await engine.diary.setStatus(m.v.date, id, st); return res.changed ? out('', res) : null; },
    // the option the person had of a meal with choices
    async eatChoice(id, opt) {
      const r = row(id), ch = choices(m.S, r.meal), g = Object.values(ch.groups)[0], chosen = g[+opt]; if (!chosen) return null;
      const rs = ch.fixed.concat([chosen]), fs = rs.flatMap((x) => (x.items || []).map((i) => food(i.foodId)).filter(Boolean));
      return guard(fs, async () => { const res = await engine.diary.logMeal(m.v.date, r.mealId, rs.map((x) => x.id)); const n = add(rs.map((x) => recipeServingN(m.S, x, m.me))); return out(`${r.slot} logged · ${chosen.name} · ${kcalOf(n)} kcal${lowNote(res)}`, res, { close: true }); });
    },
    optionsOf(id) { const r = row(id), ch = choices(m.S, r.meal), g = Object.values(ch.groups)[0] || []; return g.map((x) => ({ id: x.id, name: x.name, n: add(ch.fixed.concat([x]).map((y) => recipeServingN(m.S, y, m.me))) })); },
    // the one food the person pinned for a one-tap log from Today (a protein shake, a coffee, a fruit...)
    async whey() { const f = await pinned(); if (!f) return { msg: 'Pin a food in Log food first.' }; return act.logFood(f.id, f.defaultQty || f.basis, { label: f.name }); },
    async pin(foodId) { await engine.pin.set(foodId); const f = food(foodId); return { msg: f ? f.name + ' pinned to Today' : '' }; },
    async unpin() { await engine.pin.set(null); return { msg: 'Pin removed' }; },
    async logAll() { const n = m.v.planned.length; if (!n) return null; const k = m.v.planned.reduce((s, r) => s + r.kcal, 0), fs = m.v.planned.flatMap((r) => itemsOfEntry(r.id).map((i) => i.f)); return guard(fs, async () => { const res = await engine.diary.logFullDay(m.v.date); return out(`Logged ${n} planned meal${n > 1 ? 's' : ''} · ${k} kcal${lowNote(res)}`, res); }); },
    async copyDay() { const res = await engine.diary.copyDay(m.v.date); return res.changed ? out(`Copied ${res.count} meal${res.count > 1 ? 's' : ''} from the day before`, res) : { msg: 'Nothing new to copy from the day before' }; },
    async planDay() { const res = await engine.diary.planDay(m.v.date); return res.changed ? out(`Plan set for ${m.v.date}`, res) : { msg: 'The plan is already there' }; },
    async remove(id) { const r = row(id); const res = await engine.diary.remove(id); return out(`${r ? r.slot === 'Extra' ? r.name : r.slot : 'Entry'} removed`, res, { close: true }); },
    async note(id, tags, x) { await engine.diary.setNote(id, tags.join(', ') + (x ? ' · ' + x : '')); return null; },
    async logFood(foodId, qty, o = {}) {
      const f = food(foodId); if (!f) return null;
      const run = async () => {
        if (o.targetId) return mergeInto(o.targetId, [{ f, qty }], o);
        const res = await engine.diary.logFood(m.v.date, foodId, qty, f.unit, o.replaceId ? { replaceId: o.replaceId } : {});
        return out(`${o.label || f.name} logged · ${kcalOf(sum(m.S, [{ foodId, qty, unit: f.unit }]))} kcal${lowNote(res)}`, res, { close: true });
      }; return guard([f], run);
    },
    async logSaved(recipeId, servings = 1, o = {}) {
      const r = m.S.recipes.find((x) => x.id === recipeId); if (!r) return null; const fs = r.items.map((i) => food(i.foodId)).filter(Boolean);
      return guard(fs, async () => { const res = await engine.diary.logSaved(m.v.date, recipeId, o.replaceId ? { replaceId: o.replaceId } : {}); return out(`${r.name} logged${lowNote(res)}`, res, { close: true }); });
    },
    async quick(o) { const res = await engine.diary.quickAdd(m.v.date, o); return out(`${o.name || 'Quick entry'} logged · ${Math.round(o.kcal)} kcal`, res, { close: true }); },
    async logPlate(plate, name, save) {
      const fs = plate.map((p) => food(p.foodId)).filter(Boolean);
      return guard(fs, async () => { const res = await engine.diary.logPlate(m.v.date, plate.map((p) => ({ foodId: p.foodId, qty: p.qty, unit: food(p.foodId).unit })), { name, saveAsRecipe: save }); return out(`${name || 'Plate'} logged${save ? ' and saved as a meal' : ''}`, res, { close: true }); });
    },
    // a new food from a scan, a label, an estimate or a photo: saved to your foods, then optionally logged
    async newFood(f, qty, andLog) {
      const { via, ...data } = JSON.parse(JSON.stringify(f)); const ref = await engine.foods.save({ ...data, source: f.source }); const id = ref.id; const { S } = await engine.diary.state(); m.S = S;
      if (!andLog) return { msg: `${f.name} saved to your foods`, savedId: id };
      return act.logFood(id, qty, {});
    },
    async editItems(id, rows, label) { const res = await engine.diary.editAmounts(id, rows); return res.changed ? out(label || '', res) : null; },
    // add foods to a meal that is already on the list (log with Lunch, add a food)
    mergeInto,
    async habit(id) { const d = m.v.date, h = m.v.habits.find((x) => x.id === id); if (!h) return null; const on = !h.on, H = await engine.habits.get(), log = { ...(H.log || {}) }; const day = { ...(log[d] || {}) }; if (on) day[id] = true; else delete day[id]; log[d] = day; await engine.habits.set({ list: H.list, log }); return on ? { msg: h.name + ' · done' } : null; },
    async addHabit(nm) { const t = String(nm || '').trim().slice(0, 60); if (!t) return null; const H = await engine.habits.get(), list = (H.list || []).slice(); if (list.some((x) => x.name.toLowerCase() === t.toLowerCase())) return { msg: 'You already have that habit' }; list.push({ id: 'h' + Date.now().toString(36) + list.length, name: t }); await engine.habits.set({ list, log: H.log }); return { msg: t + ' added' }; },
    async removeHabit(id) { const H = await engine.habits.get(); await engine.habits.set({ list: (H.list || []).filter((x) => x.id !== id), log: H.log }); return { msg: 'Habit removed', action: { label: 'Undo', run: async () => { const c = await engine.habits.get(); await engine.habits.set({ list: H.list, log: c.log }); } } }; },
    async undoWith(res) { if (res && res.undo) await engine.diary.revert(res.undo); },
  };
  async function mergeInto(targetId, adds, o = {}) {
    const e = entryOf(targetId); if (!e) return null;
    const rows = (e.consumption || []).map((c) => ({ foodId: c.foodId, qty: c.qty })).concat(adds.map((a) => ({ foodId: a.f.id, qty: toBasisQty(a.f, a.qty, a.f.unit) })));
    const first = await engine.diary.editAmounts(targetId, rows); let res = first;
    if (o.eat && (e.status || 'eaten') !== 'eaten') res = await engine.diary.setStatus(m.v.date, targetId, 'eaten');
    return out(o.label ? o.label : `${adds.map((a) => a.f.name).join(', ')} added`, { ...res, undo: first.undo });
  }
  const api = {
    get v() { return m.v; }, get S() { return m.S; }, get me() { return m.me; }, get allergies() { return m.allergies; },
    load, act, pinned, food, entryOf, itemsOfEntry, nOfItems, checkFoods, date, services, ports, engine, grocery, kv,
    go(d) { m.off = Math.max(MIN, Math.min(MAX, m.off + d)); }, goTo(o) { m.off = Math.max(MIN, Math.min(MAX, o)); }, goWeek(d) { m.off = Math.max(MIN, Math.min(MAX, m.off + 7 * d)); },
    pending: () => m.pending, setPending: (p) => { m.pending = p; }, clearPending: () => { m.pending = null; },
    async setAllergies(a) { await engine.allergies.set(a); m.allergies = a; },
    isSafe: (recipe) => isSafe(m.allergies, { items: recipe.items.map((i) => ({ ...(food(i.foodId) || {}), id: i.foodId })) }),
    hasChoice: (meal) => hasChoice(m.S, meal), recipesForMeal: (meal) => recipesForMeal(m.S, meal),
    async pantryMap() { return pantryStock(m.S, grocery ? await grocery.read() : null); },
    async stockAdd(pid, delta) { const g = await grocery.read(), p = g.products.find((x) => x.id === pid), inv = g.inventory[pid]; inv.onHand = Math.max(0, (inv.onHand || 0) + delta); inv.status = stockStatus(inv.onHand, fullQty(inv.onHand, p.purchaseQty)); await grocery.write(g); },
    async restock(pid) { const g = await grocery.read(), p = g.products.find((x) => x.id === pid); g.inventory[pid] = { ...g.inventory[pid], onHand: p.purchaseQty, status: 'full' }; await grocery.write(g); return p; },
    async addToList(pids) { const g = await grocery.read(); g.weeks = g.weeks || {}; const w = (g.weeks[g.activeWeek] = g.weeks[g.activeWeek] || { items: [] }); const added = []; for (const pid of pids) if (!w.items.some((i) => i.productId === pid && (i.purchasedQty || 0) < (i.plannedQty || 1))) { w.items.push({ productId: pid, plannedQty: 1, purchasedQty: 0 }); added.push(pid); } await grocery.write(g); return added; },
    async removeFromList(pids) { const g = await grocery.read(), w = g.weeks && g.weeks[g.activeWeek]; if (w) w.items = w.items.filter((i) => !pids.includes(i.productId)); await grocery.write(g); },
    async todoAdd(t) { return ports.todo ? ports.todo.add(t) : null; },
  };
  return api;
}
