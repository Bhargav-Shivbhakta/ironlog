// Cook together on the engines: reads Diet, keeps ticks and "served" on the device, logs both diaries through Diet (or asks the other person).
// deps: {diet: {state(): Promise<S>, logMine(date, mealId, recipeIds), logPartner?(date, partnerPid, mealId, recipeIds), askPartner(date, partnerPid, mealId, recipeIds), undoMine?, saveCookedWeight(recipeId, grams)},
//        kv, today, hour, me: pid, canEditPartner: () => bool}
import { cookModel, cookedWeight } from './cook.js';
import { parseDuration } from '../clock/timers.js';

const NOT_SHARED = 'Their diet is not shared with you for changes. They can add it on their phone.';

export function createCook({ bus = null, diet, kv, today, hour = () => new Date().getHours(), me, canEditPartner = () => false, timers = null }) {   // timers({name,total,from}) = Clock's addTimer: a step that names a time starts a real timer
  const key = (d, slot) => 'cook.' + d + '.' + slot;
  const load = async (slot) => (kv && (await kv.get(key(today(), slot)))) || { ticks: {}, steps: {}, served: null };
  const save = (slot, v) => kv && kv.set(key(today(), slot), v);
  let slotNow = null;
  const C = {
    me,
    async model() { const S = await diet.state(), m = cookModel(S, slotNow, hour()); slotNow = m.slot; const out = { ...m, method: m.method.filter(Boolean).flatMap((s) => String(s).split(/\n+/).map((x) => x.trim()).filter(Boolean)), ...(await load(m.slot)), shared: canEditPartner(), me }; if (timers) out.timerSec = out.method.map((t) => (parseDuration(t) || {}).sec || 0); return out; },
    pick(slot) { slotNow = slot; },
    async timer(i) {
      const m = await C.model(), text = m.method[i], p = timers && parseDuration(text); if (!p) return { error: 'That step names no time' };
      const r = await timers({ name: ((m.dish || 'Cooking') + ', step ' + (i + 1)).slice(0, 60), total: p.sec, from: 'step' }); return r && !r.error ? { msg: r.msg || p.name + ' started', external: true, ...(r.undo ? { undo: r.undo } : {}) } : { error: (r && r.error) || 'Clock could not start the timer' };
    },
    diet,
    // the other person's meal may be made or changed only with their Diet edit right (R-9); my own always. Diet's ports decide again on write.
    async can(pid) { if (pid === me) return true; if (diet.mealPeople) { const p = (await diet.mealPeople()).find((x) => x.id === pid); return !!(p && p.canEdit); } return canEditPartner(); },
    // make the slot's meal for a person, with the dish being cooked: Diet's port mealCreate (features/diet/PORTS.md). Cook writes no Diet data itself.
    async createMeal(pid) {
      if (!(await C.can(pid))) return { error: NOT_SHARED };
      if (!diet.mealCreate) return { error: 'Open Diet to make this meal' };
      const m = await C.model(), p = m.people.find((x) => x.pid === pid); if (!p) return { error: 'No such person' };
      const mine = m.people.find((x) => x.pid === me && x.has) || m.people.find((x) => x.has);
      const r = await diet.mealCreate({ person: pid, slot: m.slot, recipeIds: mine ? mine.recipeIds : [] });
      return r && r.ok ? { msg: m.slot + ' made for ' + p.name, external: true, undo: r.undo } : { error: (r && r.msg) || 'Could not make the meal' };
    },
    // add to or take out of a meal: only where Diet offers the port
    canChangeRecipes: () => !!(diet.addRecipe && diet.removeRecipe),
    async options(pid) { const S = await diet.state(), m = await C.model(), has = new Set((S.meals || []).filter((x) => x.profileId === pid && x.slot === m.slot).flatMap((x) => x.recipeIds || []));
      return (S.recipes || []).filter((r) => !has.has(r.id) && (!diet.mine || diet.mine(r, pid))).map((r) => ({ id: r.id, name: r.name })); },
    async addRecipe(pid, recipeId) { if (!recipeId) return { error: 'Pick a recipe first' }; return change(pid, 'addRecipe', (p) => diet.addRecipe(pid, p.mealId, recipeId), (slot) => 'Added to ' + slot); },
    async removeRecipe(pid, recipeId) { return change(pid, 'removeRecipe', (p) => diet.removeRecipe(pid, p.mealId, recipeId), (slot) => 'Taken out of ' + slot); },
    async tick(i) { const v = await load(slotNow); v.ticks[i] = !v.ticks[i]; await save(slotNow, v); return v.ticks[i]; },
    async step(i) {
      const v = await load(slotNow); v.steps[i] = !v.steps[i]; await save(slotNow, v);
      if (v.steps[i] && bus) {   // a step that is done tells the Clock (a timer for the step can start); the text carries no names
        try { const m = await C.model(), text = m.method[i]; if (text) { const S = await diet.state(), r = (S.recipes || []).find((x) => String(x.method || '').split(/\n+/).some((t) => t.trim() === text)); bus.emit('cook.step', { text, recipeId: r ? r.id : undefined }); } } catch { /* the tick stays */ }
      }
      return v.steps[i];
    },
    async weight(typed, inPot, emptyPotG, recipeId) { const r = cookedWeight(typed, inPot, emptyPotG); if (r.error) return r; await diet.saveCookedWeight(recipeId, r.grams); return r; },
    // Serve to everyone with a meal in this slot (any number of people): my plate goes into my diary; each other person's goes straight in
    // when their diary is shared at "edit", else they get a request. served = {t, by: {pid: true | 'asked'}}
    async serve(onlyPid = null) {
      const m = await C.model(), v = await load(m.slot), d = today(); v.served = v.served || { t: null, by: {} }; v.served.by = v.served.by || {};
      for (const p of m.people.filter((x) => x.has && (!onlyPid || x.pid === onlyPid) && !v.served.by[x.pid])) {
        if (p.pid === me) { await diet.logMine(d, p.mealId, p.recipeIds); v.served.by[p.pid] = true; }
        else if (m.shared && diet.logPartner) { await diet.logPartner(d, p.pid, p.mealId, p.recipeIds); v.served.by[p.pid] = true; }
        else { await diet.askPartner(d, p.pid, p.mealId, p.recipeIds); v.served.by[p.pid] = 'asked'; }
      }
      v.served.t = String(hour()).padStart(2, '0') + ':00'; await save(m.slot, v);
      const asked = m.people.filter((p) => v.served.by[p.pid] === 'asked').map((p) => p.name);
      return { served: v.served, msg: asked.length ? 'Logged in your diary · ' + asked.join(', ') + (asked.length > 1 ? ' are' : ' is') + ' asked to log it' : 'Logged in every diary' };
    },
    async unlog(pid) { const v = await load(slotNow); if (!v.served || !v.served.by[pid]) return null; if (pid === me && diet.undoMine) await diet.undoMine(); delete v.served.by[pid]; if (!Object.keys(v.served.by).length) v.served = null; await save(slotNow, v); return { msg: 'Log taken out' }; },
    async unserve() { const v = await load(slotNow); if (diet.undoMine && v.served && v.served.by && v.served.by[me]) await diet.undoMine(); v.served = null; await save(slotNow, v); return { msg: 'Taken out of the diaries' }; },
  };
  async function change(pid, port, run, msg) {
    if (!(await C.can(pid))) return { error: NOT_SHARED };
    if (!diet[port]) return { error: 'Open Diet to change this meal' };
    const m = await C.model(), p = m.people.find((x) => x.pid === pid); if (!p || !p.has) return { error: 'No meal yet' };
    let r; try { r = await run(p); } catch (e) { return { error: (e && e.message) || 'Diet did not save it' }; }   // Diet's port throws a refusal
    return { msg: msg(m.slot.toLowerCase()), external: true, ...(r && r.undo ? { undo: r.undo } : {}) };
  }
  return C;
}
