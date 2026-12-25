// Actions of the app pages (recipes, ingredients, slots, history, progress, goals, Cook together, programme menu, backup). Plain functions over engine.library and the model.
// The draft of every form is read from the screen (data-ap="path") just before an action, so a redraw never loses what was typed.
import { programme as PG } from '../../engines/diet/index.js';
import { addDays, daysBetween } from '../../engines/time/civil.js';
import { UNITS } from './sheets-app.js';
import { cookActions } from './cook-app.js';
import { mealActions } from './meals-app.js';
export { householdPeople, GUEST_KEY } from './cook-app.js';

const clone = (o) => JSON.parse(JSON.stringify(o));
const num = (v) => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; };
function setPath(o, path, val) { const p = path.split('.'); let t = o; for (let i = 0; i < p.length - 1; i++) { if (t[p[i]] == null) t[p[i]] = /^\d+$/.test(p[i + 1]) ? [] : {}; t = t[p[i]]; } t[p[p.length - 1]] = val; }
export function appActions(c) {
  const { m, D, engine, services } = c, L = engine.library, ap = () => D.app, DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const collect = () => { const r = c.root(); if (!r) return; for (const el of r.querySelectorAll('[data-ap]')) setPath(D.app, el.dataset.ap, el.value); };
  const redraw = async () => { collect(); c.redraw(); };
  const toast = (msg, undo) => c.say({ msg, action: undo ? { label: 'Undo', run: async () => { await undo(); await c.reload(); } } : null });
  const reloadTo = async (sheet) => { await c.reload(); await c.show(sheet); };
  const blankRec = () => ({ name: '', servings: 1, items: [], batch: null, method: '' });
  const cookA = cookActions({ ...c, collect, toast }), mealA = mealActions({ ...c, collect, toast });
  const saveRec = async () => {
    collect(); const r = D.app.rec, out = await L.recipes.save({ id: r.id, name: r.name, servings: num(r.servings) || 1, items: r.items.map((i) => ({ ...i, qty: num(i.qty) || 0 })), method: r.method, batch: r.batch ? { on: true, days: num(r.batch.days), perDay: num(r.batch.perDay), cookedG: num(r.batch.cookedG) || 0 } : null });
    if (!out.ok) c.say({ msg: out.why === 'name' ? 'Give the recipe a name.' : 'Add at least one ingredient with an amount.' });
    return out;
  };
  const A = {
    // ---- recipes
    'a.recipe': async (id) => { const r = id && m.S.recipes.find((x) => x.id === id); D.app.rec = r ? { id: r.id, name: r.name, servings: r.servings, items: clone(r.items || []), batch: r.batch && r.batch.on ? { ...r.batch } : null, method: r.method || '' } : blankRec(); D.app.fq = ''; await c.show('recipe'); },
    'a.ri.add': async (id) => { collect(); const f = m.S.foods.find((x) => x.id === id); if (f) D.app.rec.items.push({ foodId: id, qty: f.defaultQty || f.basis || 1, unit: f.unit }); c.redraw(); },
    'a.ri.del': async (i) => { collect(); D.app.rec.items.splice(+i, 1); c.redraw(); },
    'a.pot': async () => { collect(); const r = D.app.rec; r.batch = r.batch ? null : { on: true, days: 3, perDay: 1, cookedG: 0 }; c.redraw(); },
    'a.rsave': async () => { if (!(await saveRec()).ok) return; await reloadTo('recipes'); toast('Recipe saved'); },
    'a.rsavelog': async () => { const out = await saveRec(); if (!out.ok) return; D.app.rec.id = out.id; await c.reload(); await c.done(await m.act.logSaved(out.id)); },   // the allergen check runs inside logSaved
    'a.rdel': async () => { const r = await L.recipes.remove(D.app.rec.id); await reloadTo('recipes'); toast('Recipe deleted', r.undo); },
    // ---- ingredients
    'a.food': async (id) => { const f = id && m.S.foods.find((x) => x.id === id); D.app.foodFrom = c.name(); D.app.food = f ? { ...clone(f), known: Array.isArray(f.allergens) } : { unit: 'g', basis: 100, allergens: [], mayContain: [], known: false }; await c.show('food'); },
    'a.al': async (a) => { collect(); const [k, key] = a.split('|'), f = D.app.food, l = f[k] || (f[k] = []); const i = l.indexOf(key); if (i < 0) l.push(key); else l.splice(i, 1); c.redraw(); },
    'a.fk': async () => { collect(); D.app.food.known = !D.app.food.known; c.redraw(); },
    'a.fback': async () => c.show(D.app.foodFrom || 'foods'),
    'a.fsave': async () => {
      collect(); const f = D.app.food, d = { id: f.id, name: f.name, unit: f.unit, basis: num(f.basis) || 100, source: f.source || 'manual', price: f.price === '' || f.price == null ? null : num(f.price), groceryProductId: f.groceryProductId || null };
      for (const k of ['calories', 'protein', 'carbs', 'fat', 'fiber', 'sugar', 'sodium', 'satFat', 'calcium', 'iron', 'potassium', 'vitaminD', 'pieceG', 'density']) { const n = num(f[k]); if (n != null) d[k] = n; else if (f.id && f[k] === '') d[k] = 0; }   // an emptied field is zero, not the old number
      if (f.known || (f.allergens || []).length || (f.mayContain || []).length) { d.allergens = f.allergens || []; d.mayContain = f.mayContain || []; }
      else if (f.id) d.allergens = d.mayContain = null;
      const r = await L.foods.save(d); if (!r.ok) return c.say({ msg: 'Give the ingredient a name.' });
      await c.reload(); const from = D.app.foodFrom; if (from === 'recipe') { const fo = m.S.foods.find((x) => x.id === r.id); if (fo) D.app.rec.items.push({ foodId: r.id, qty: fo.defaultQty || fo.basis || 1, unit: fo.unit }); }
      await c.show(from || 'foods'); toast('Ingredient saved');
    },
    'a.fdel': async () => { const r = await L.foods.remove(D.app.food.id); if (!r.ok) return c.say({ msg: 'Used in ' + r.usedBy.slice(0, 3).join(', ') + (r.usedBy.length > 3 ? ' and more' : '') + '. Take it out of those first.' }); await reloadTo('foods'); toast('Ingredient deleted', r.undo); },
    // ---- history, progress, goals
    'a.hgo': async (date) => { m.goTo(daysBetween(c.today(), date)); await c.reload(); await c.show('day'); },   // any day, however old
    // DIET-185, copy-only: brings back what the person started with; nothing is deleted
    'a.orig': async () => { const r = await L.original.restore(); if (!r.ok) return c.say({ msg: 'Your plan is still the original.' }); await c.reload(); c.redraw(); toast('Your original plan is back', r.undo); },
    // the original's Reset data: asked first (as before), then removed softly with Undo
    'a.resetask': () => { D.resetAsk = true; c.redraw(); }, 'a.resetno': () => { D.resetAsk = false; c.redraw(); },
    'a.reset': async () => { D.resetAsk = false; const r = await L.reset(); if (!r.ok) { c.redraw(); return c.say({ msg: 'There is nothing to reset.' }); } await c.reload(); c.redraw(); toast('Data reset', r.undo); },
    'a.hdel': async (date) => { const r = await L.removeDay(date); D.app.hist = await L.history(90); await c.reload(); c.redraw(); toast('Deleted ' + r.count + (r.count === 1 ? ' item' : ' items'), r.undo && (async () => { await r.undo(); D.app.hist = await L.history(90); })); },
    'a.range': async (n) => { D.app.range = +n; if (c.kv) await c.kv.set('diet.range', +n); if (+n > (D.app.prog || []).length) await loadRange(+n); c.redraw(); },
    'a.gsave': async () => { collect(); const g = D.app.gl, r = await L.goals.set({ kcal: num(g.kcal), protein: num(g.protein), carbs: num(g.carbs), fat: num(g.fat) }); if (!r.ok) { D.app.glErr = r.why === 'floor' ? 'This is below the minimum Wrenna sets (' + Math.round(r.floor).toLocaleString('en-US') + ' kcal). Check with a doctor or dietitian for a lower goal.' : 'Check the ' + ({ kcal: 'calories', protein: 'protein', carbs: 'carbs', fat: 'fat' }[r.why]) + ' number.'; return c.redraw(); } const want = [0, 1, 2, 3, 4, 5, 6].map((i) => num((g.sch || {})[i])), had = (m.v.schedule || []).map((x) => +x || 0), u2 = [r.undo];
      if (want.some((x, i) => x !== (had[i] || 0))) { const s = await L.goals.schedule(want); if (!s.ok) { await r.undo(); D.app.glErr = s.why === 'floor' ? DAYS[s.day] + ' would be below the minimum Wrenna sets (' + Math.round(s.floor).toLocaleString('en-US') + ' kcal).' : 'Check the change for ' + DAYS[s.day] + '.'; return c.redraw(); } u2.push(s.undo); }
      D.app.glErr = ''; await reloadTo('library'); toast('Goals saved', async () => { for (const u of u2.reverse()) await u(); }); },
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
  Object.assign(A, cookA.A, mealA.A);
  // 90 days are read as Progress opens; a year only when it is picked
  const loadRange = async (n) => { const a = D.app, days = Math.max(90, n); a.prog = await L.progress(days); a.weights = await engine.diary.weighIns(Math.max(120, days)); };
  async function prep(n) {
    const a = D.app;
    if (n === 'recipes') a.rq = ''; if (n === 'foods') { a.fq = ''; }
    if (n === 'food') D.products = c.ports.grocery && m.grocery ? ((await m.grocery.read().catch(() => null)) || {}).products || [] : [];
    await mealA.prep(n); if (n === 'cook') await cookA.prep();
    if (n === 'history') { a.hist = await L.history(90); a.today = c.today(); }
    if (n === 'progress') { a.range = (c.kv && (await c.kv.get('diet.range').catch(() => null))) || a.range || 30; await loadRange(a.range); a.energy = await engine.energy.range(14); }   // the last range picked is remembered
    if (n === 'goals') { const g = m.v.goals, s = m.v.schedule || []; a.gl = { kcal: m.v.baseCalories != null && m.v.dayDelta ? m.v.baseCalories : g.calories, protein: g.protein, carbs: g.carbs, fat: g.fat, sch: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((i) => [i, String(+s[i] || 0)])) }; a.glErr = ''; }
    if (n === 'programme') { a.menus = await L.menus.get(); a.pg = null; }
    if (n === 'backup') { a.imp = null; a.impErr = ''; }
  }
  const input = (t) => { collect(); const r = c.root(), want = t.dataset.ap === 'rq' ? 'recipes' : t.dataset.ap === 'fq' && c.name() === 'recipe' ? 'rfoods' : 'foods'; const html = c.render(), tmp = document.createElement('div'); tmp.innerHTML = html; const from = tmp.querySelector(`[data-aregion="${want}"]`), to = r.querySelector(`[data-aregion="${want}"]`); if (from && to) to.innerHTML = from.innerHTML; };
  // History's date field: opens that day as soon as a whole date is in (a half-typed year is below 2000 and is ignored)
  const date = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v) && v >= '2000-01-01' && v <= c.today() ? A['a.hgo'](v) : null);
  return { A, prep, input, file, date, UNITS, yieldInput: mealA.yieldInput };
}
