// Actions of the app pages (recipes, ingredients, slots, history, progress, goals, Cook together, programme menu, backup). Plain functions over engine.library and the model.
// The draft of every form is read from the screen (data-ap="path") just before an action, so a redraw never loses what was typed.
import { cookTogether, portionsFor, shoppingFor, setAllergy, programme as PG } from '../../engines/diet/index.js';
import { addDays, daysBetween } from '../../engines/time/civil.js';
import { UNITS, tmin } from './sheets-app.js';

const clone = (o) => JSON.parse(JSON.stringify(o));
const num = (v) => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; };
function setPath(o, path, val) { const p = path.split('.'); let t = o; for (let i = 0; i < p.length - 1; i++) { if (t[p[i]] == null) t[p[i]] = /^\d+$/.test(p[i + 1]) ? [] : {}; t = t[p[i]]; } t[p[p.length - 1]] = val; }
const to24 = (t) => { const x = tmin(t); return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0'); };
const to12 = (h) => { const [a, b] = h.split(':').map(Number); return ((a + 11) % 12 + 1) + ':' + String(b).padStart(2, '0') + (a >= 12 ? ' PM' : ' AM'); };
export const GUEST_KEY = 'diet.guests';
// Household members for Cook together: the list they chose to share (names and strength only). A member who keeps it private, or whose list cannot be read, is still in the meal: `confirm` means "ask them to confirm this meal".
export async function householdPeople(engine, ports = {}) {
  const ids = engine.household ? engine.household() : [], names = ports.people ? await Promise.resolve(ports.people()).catch(() => []) : [], out = [];
  for (const id of ids) { const r = await engine.allergies.of(id), name = ((names || []).find((x) => x.id === id) || {}).name || 'Household member';
    out.push(r.hidden || !r.answered ? { id, name, household: true, confirm: true, allergies: null } : { id, name, household: true, allergies: { answered: true, none: !!r.none, items: r.items } }); }
  return out;
}
export function appActions(c) {
  const { m, D, engine, services } = c, L = engine.library, ap = () => D.app;
  const collect = () => { const r = c.root(); if (!r) return; for (const el of r.querySelectorAll('[data-ap]')) setPath(D.app, el.dataset.ap, el.value); };
  const redraw = async () => { collect(); c.redraw(); };
  const toast = (msg, undo) => c.say({ msg, action: undo ? { label: 'Undo', run: async () => { await undo(); await c.reload(); } } : null });
  const reloadTo = async (sheet) => { await c.reload(); await c.show(sheet); };
  const blankRec = () => ({ name: '', servings: 1, items: [], batch: null, method: '' });
  const people = async () => { const g = c.kv ? (await c.kv.get(GUEST_KEY).catch(() => null)) || [] : []; return [{ id: 'me', name: 'You', me: true, allergies: m.allergies }, ...(await householdPeople(engine, c.ports)), ...g]; };
  const saveGuests = async (P) => { if (c.kv) await c.kv.set(GUEST_KEY, P.filter((p) => !p.me && !p.household).map(({ id, name, allergies }) => ({ id, name, allergies }))); };
  const A = {
    // ---- recipes
    'a.recipe': async (id) => { const r = id && m.S.recipes.find((x) => x.id === id); D.app.rec = r ? { id: r.id, name: r.name, servings: r.servings, items: clone(r.items || []), batch: r.batch && r.batch.on ? { ...r.batch } : null, method: r.method || '' } : blankRec(); D.app.fq = ''; await c.show('recipe'); },
    'a.ri.add': async (id) => { collect(); const f = m.S.foods.find((x) => x.id === id); if (f) D.app.rec.items.push({ foodId: id, qty: f.defaultQty || f.basis || 1, unit: f.unit }); c.redraw(); },
    'a.ri.del': async (i) => { collect(); D.app.rec.items.splice(+i, 1); c.redraw(); },
    'a.pot': async () => { collect(); const r = D.app.rec; r.batch = r.batch ? null : { on: true, days: 3, perDay: 1, cookedG: 0 }; c.redraw(); },
    'a.rsave': async () => {
      collect(); const r = D.app.rec, out = await L.recipes.save({ id: r.id, name: r.name, servings: num(r.servings) || 1, items: r.items.map((i) => ({ ...i, qty: num(i.qty) || 0 })), method: r.method, batch: r.batch ? { on: true, days: num(r.batch.days), perDay: num(r.batch.perDay), cookedG: num(r.batch.cookedG) || 0 } : null });
      if (!out.ok) return c.say({ msg: out.why === 'name' ? 'Give the recipe a name.' : 'Add at least one ingredient with an amount.' });
      await reloadTo('recipes'); toast('Recipe saved');
    },
    'a.rdel': async () => { const r = await L.recipes.remove(D.app.rec.id); await reloadTo('recipes'); toast('Recipe deleted', r.undo); },
    // ---- ingredients
    'a.food': async (id) => { const f = id && m.S.foods.find((x) => x.id === id); D.app.foodFrom = c.name(); D.app.food = f ? { ...clone(f), known: Array.isArray(f.allergens) } : { unit: 'g', basis: 100, allergens: [], mayContain: [], known: false }; await c.show('food'); },
    'a.al': async (a) => { collect(); const [k, key] = a.split('|'), f = D.app.food, l = f[k] || (f[k] = []); const i = l.indexOf(key); if (i < 0) l.push(key); else l.splice(i, 1); c.redraw(); },
    'a.fk': async () => { collect(); D.app.food.known = !D.app.food.known; c.redraw(); },
    'a.fback': async () => c.show(D.app.foodFrom || 'foods'),
    'a.fsave': async () => {
      collect(); const f = D.app.food, d = { id: f.id, name: f.name, unit: f.unit, basis: num(f.basis) || 100, source: f.source || 'manual', price: f.price === '' || f.price == null ? null : num(f.price), groceryProductId: f.groceryProductId || null };
      for (const k of ['calories', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'sodium']) { const n = num(f[k]); if (n != null) d[k] = n; }
      if (f.known || (f.allergens || []).length || (f.mayContain || []).length) { d.allergens = f.allergens || []; d.mayContain = f.mayContain || []; }
      const r = await L.foods.save(d); if (!r.ok) return c.say({ msg: 'Give the ingredient a name.' });
      await c.reload(); const from = D.app.foodFrom; if (from === 'recipe') { const fo = m.S.foods.find((x) => x.id === r.id); if (fo) D.app.rec.items.push({ foodId: r.id, qty: fo.defaultQty || fo.basis || 1, unit: fo.unit }); }
      await c.show(from || 'foods'); toast('Ingredient saved');
    },
    'a.fdel': async () => { const r = await L.foods.remove(D.app.food.id); if (!r.ok) return c.say({ msg: 'Used in ' + r.usedBy.slice(0, 3).join(', ') + (r.usedBy.length > 3 ? ' and more' : '') + '. Take it out of those first.' }); await reloadTo('foods'); toast('Ingredient deleted', r.undo); },
    // ---- meal slots
    'a.slot': async (id) => { const s = id && m.S.meals.find((x) => x.id === id); D.app.slot = s ? { id: s.id, name: s.name, time24: to24(s.time), recipeIds: [...(s.recipeIds || [])] } : { name: '', time24: '12:00', recipeIds: [] }; c.redraw(); },
    'a.sr': async (id) => { collect(); const l = D.app.slot.recipeIds, i = l.indexOf(id); if (i < 0) l.push(id); else l.splice(i, 1); c.redraw(); },
    'a.sback': async () => { D.app.slot = null; c.redraw(); },
    'a.ssave': async () => { collect(); const s = D.app.slot; if (!s.name.trim()) return c.say({ msg: 'Give the meal a name.' }); await L.slots.save({ id: s.id, name: s.name, slot: s.name, time: to12(s.time24 || '12:00'), recipeIds: s.recipeIds }); D.app.slot = null; await c.reload(); c.redraw(); toast('Meal saved'); },
    'a.sdel': async () => { const r = await L.slots.remove(D.app.slot.id); D.app.slot = null; await c.reload(); c.redraw(); toast('Meal deleted', r.undo); },
    // ---- history, progress, goals
    'a.hgo': async (date) => { m.goTo(daysBetween(c.today(), date)); await c.reload(); await c.show('day'); },
    'a.hdel': async (date) => { const r = await L.removeDay(date); D.app.hist = await L.history(90); await c.reload(); c.redraw(); toast('Deleted ' + r.count + (r.count === 1 ? ' item' : ' items'), r.undo && (async () => { await r.undo(); D.app.hist = await L.history(90); })); },
    'a.range': async (n) => { D.app.range = +n; c.redraw(); },
    'a.gsave': async () => { collect(); const g = D.app.gl, r = await L.goals.set({ kcal: num(g.kcal), protein: num(g.protein), carbs: num(g.carbs), fat: num(g.fat) }); if (!r.ok) { D.app.glErr = r.why === 'floor' ? 'That is under the lowest we think is safe (' + Math.round(r.floor).toLocaleString('en-US') + ' kcal).' : 'Check the ' + ({ kcal: 'calories', protein: 'protein', carbs: 'carbs', fat: 'fat' }[r.why]) + ' number.'; return c.redraw(); } D.app.glErr = ''; await reloadTo('library'); toast('Goals saved', r.undo); },
    // ---- Cook together
    'a.cg.new': async () => { collect(); D.app.cook.guest = { name: '', keys: [], none: false }; c.redraw(); },
    'a.cg': async (key) => { collect(); const g = D.app.cook.guest, i = g.keys.indexOf(key); if (i < 0) g.keys.push(key); else g.keys.splice(i, 1); g.none = false; c.redraw(); },
    'a.cg.no': async () => { collect(); const g = D.app.cook.guest; g.none = !g.none; if (g.none) g.keys = []; c.redraw(); },
    'a.cg.save': async () => {
      collect(); const C = D.app.cook, g = C.guest; if (!(g.name || '').trim()) return c.say({ msg: 'Add their name.' }); if (!g.keys.length && !g.none) return c.say({ msg: 'Tick what they are allergic to, or No allergies.' });
      let al = { answered: true, none: g.none, items: [] }; for (const k of g.keys) al = setAllergy(al, k, 'allergy');
      C.people.push({ id: 'g' + Date.now().toString(36) + C.people.length, name: g.name.trim().slice(0, 40), allergies: al }); C.guest = null; C.res = null; await saveGuests(C.people); c.redraw();
    },
    'a.cc': async (id) => { const C = D.app.cook, k = C.sel + '|' + id; C.confirmed = { ...(C.confirmed || {}), [k]: !(C.confirmed || {})[k] }; c.redraw(); },
    'a.cp.del': async (i) => { collect(); const C = D.app.cook; C.people.splice(+i, 1); C.res = null; C.sel = null; await saveGuests(C.people); c.redraw(); },
    'a.cgo': async () => { collect(); const C = D.app.cook; C.res = cookTogether(m.S, C.people.map((p) => ({ ...p, kcal: num(p.kcal) || 0 }))); C.sel = null; c.redraw(); },
    'a.cr': async (id) => { const C = D.app.cook, r = m.S.recipes.find((x) => x.id === id), ps = C.people.map((p) => ({ ...p, kcal: num(p.kcal) || 0 })); C.sel = id; C.portions = portionsFor(m.S, r, ps); C.shop = shoppingFor(m.S, r, C.portions); c.redraw(); },
    'a.cshop': async () => { const C = D.app.cook, ids = await c.ports.grocery.addLines(C.shop.lines.map((l) => ({ name: l.name }))); toast(ids.length ? 'Added ' + ids.length + ' to your list' : 'Already on your list', ids.length ? () => c.ports.grocery.removeLines(ids) : null); },
    // ---- programme menu
    'a.pgnew': async () => { const t = c.today(); D.app.pg = { name: '', phases: [{ name: 'Phase 1', from: t, to: addDays(t, 27), kcal: '', protein: '' }] }; D.app.pgErr = ''; c.redraw(); },
    'a.pp.add': async () => { collect(); const P = D.app.pg.phases, last = P[P.length - 1], from = last && last.to ? addDays(last.to, 1) : c.today(); P.push({ name: 'Phase ' + (P.length + 1), from, to: addDays(from, 27), kcal: '', protein: '' }); c.redraw(); },
    'a.pgback': async () => { D.app.pg = null; c.redraw(); },
    'a.pgsave': async () => { collect(); const pg = D.app.pg, ph = pg.phases.map((p, i) => PG.cleanPhase({ ...p, id: 'ph' + (i + 1) }, i)); if (!(pg.name || '').trim()) { D.app.pgErr = 'Name the programme.'; return c.redraw(); } if (ph.some((p) => !p)) { D.app.pgErr = 'Each phase needs dates, calories and protein.'; return c.redraw(); } await L.menus.attach({ name: pg.name, phases: ph }); D.app.pg = null; D.app.menus = await L.menus.get(); c.redraw(); toast('Programme saved'); },
    'a.puse': async (id) => { const r = await L.menus.use(id); if (!r) return c.say({ msg: 'There is no phase for today.' }); await c.reload(); D.app.menus = await L.menus.get(); c.redraw(); toast('Using ' + r.phase.name, async () => { await L.menus.putBack(); }); },
    'a.pback': async () => { await L.menus.putBack(); await c.reload(); D.app.menus = await L.menus.get(); c.redraw(); toast('Your numbers are back'); },
    'a.pdel': async (id) => { const M = D.app.menus; if (M.using === id) await L.menus.putBack(); await L.menus.detach(id); await c.reload(); D.app.menus = await L.menus.get(); c.redraw(); },
    // ---- backup
    'a.save': async () => { const data = await L.exportAll(), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' })); a.download = 'diet-backup-' + c.today() + '.json'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Saved a copy'); },
    'a.restore': async () => { const r = await L.importAll(D.app.imp.data); D.app.imp = null; if (!r.ok) { D.app.impErr = r.why; return c.redraw(); } await c.reload(); c.redraw(); toast('Restored ' + r.count + ' items'); },
  };
  async function file(el) { const f = el.files && el.files[0]; D.app.imp = null; D.app.impErr = ''; if (f) { if (f.size > 20e6) D.app.impErr = 'That file is too big.'; else { const r = L.inspect(await f.text()); if (r.ok) D.app.imp = r; else D.app.impErr = r.why; } } c.redraw(); }
  async function prep(n) {
    const a = D.app;
    if (n === 'recipes') a.rq = ''; if (n === 'foods') { a.fq = ''; }
    if (n === 'food') D.products = c.ports.grocery && m.grocery ? ((await m.grocery.read().catch(() => null)) || {}).products || [] : [];
    if (n === 'slots') a.slot = null;
    if (n === 'history') a.hist = await L.history(90);
    if (n === 'progress') { a.prog = await L.progress(90); a.weights = await engine.diary.weighIns(120); a.range = a.range || 30; }
    if (n === 'goals') { const g = m.v.goals; a.gl = { kcal: g.calories, protein: g.protein, carbs: g.carbs, fat: g.fat }; a.glErr = ''; }
    if (n === 'cook') a.cook = { people: await people(), guest: null, res: null, sel: null };
    if (n === 'programme') { a.menus = await L.menus.get(); a.pg = null; }
    if (n === 'backup') { a.imp = null; a.impErr = ''; }
  }
  const input = (t) => { collect(); const r = c.root(), want = t.dataset.ap === 'rq' ? 'recipes' : t.dataset.ap === 'fq' && c.name() === 'recipe' ? 'rfoods' : 'foods'; const html = c.render(), tmp = document.createElement('div'); tmp.innerHTML = html; const from = tmp.querySelector(`[data-aregion="${want}"]`), to = r.querySelector(`[data-aregion="${want}"]`); if (from && to) to.innerHTML = from.innerHTML; };
  return { A, prep, input, file, UNITS };
}
