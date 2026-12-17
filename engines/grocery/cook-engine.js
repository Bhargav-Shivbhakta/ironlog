// Cook together on the engines: reads Diet, keeps ticks and "served" on the device, logs both diaries through Diet (or asks the other person).
// deps: {diet: {state(): Promise<S>, logMine(date, mealId, recipeIds), logPartner?(date, partnerPid, mealId, recipeIds), askPartner(date, partnerPid, mealId, recipeIds), undoMine?, saveCookedWeight(recipeId, grams)},
//        kv, today, hour, me: pid, canEditPartner: () => bool}
import { cookModel, cookedWeight } from './cook.js';

export function createCook({ bus = null, diet, kv, today, hour = () => new Date().getHours(), me, canEditPartner = () => false }) {
  const key = (d, slot) => 'cook.' + d + '.' + slot;
  const load = async (slot) => (kv && (await kv.get(key(today(), slot)))) || { ticks: {}, steps: {}, served: null };
  const save = (slot, v) => kv && kv.set(key(today(), slot), v);
  let slotNow = null;
  const C = {
    async model() { const S = await diet.state(), m = cookModel(S, slotNow, hour()); slotNow = m.slot; return { ...m, method: m.method.flatMap((s) => String(s).split(/\n+/).map((x) => x.trim()).filter(Boolean)), ...(await load(m.slot)), shared: canEditPartner(), me }; },
    pick(slot) { slotNow = slot; },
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
  return C;
}
