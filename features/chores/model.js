// The Chores model: state the widget and the sheets draw (the engine's board for me, plus the few UI choices: plan-my-time minutes, tab, filter),
// and every action. An action returns {msg, undo?}; the widget shows msg in a toast with Undo, which runs undo(). All data goes through the engine.
import { fmtShort } from '../../engines/chores/rules.js';
import { addDays } from '../../engines/time/civil.js';
import { LATER } from '../../engines/chores/config.js';
import { createRead, asFn } from './model-read.js';
export { asFn };

export const LATER_OPTS = LATER;
const REASON = { pass: 'Passing to someone else', away: 'Unavailable today', supplies: 'Missing supplies', repair: 'Needs repair first' };
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const dateParts = (key) => { const [y, m, d] = key.split('-').map(Number); return { y, m, d, wd: new Date(Date.UTC(y, m - 1, d)).getUTCDay() }; };
export const longDate = (key) => { const p = dateParts(key); return WD[p.wd] + ', ' + p.d + ' ' + MON[p.m - 1]; };
export const dayName = (key, today) => { const d = Math.round((Date.parse(key) - Date.parse(today)) / 86400000); if (d === 0) return 'today'; if (d === 1) return 'tomorrow'; if (d > 1 && d < 7) return WD[dateParts(key).wd]; return fmtShort(key); };


// deps: {engine, who: () => id, people: () => ids, nameOf, today, kv, grocery?: {add([{name, qty}]) -> token, remove(token), onList?()}}
// blocks: () => [{profile, id, name}] the Schedule's blocks (Link to Schedule); identity: {invite?(), household?()} for People; both optional
export function createModel({ engine, who, people, nameOf, today, kv, grocery = null, schedule = null, blocks = null, identity = null, hour24 }) {
  const R = createRead({ engine, who, people, nameOf, today, kv, hour24 }), { use24, fmtT, S, E, load, live, name, real, others, idx, me, sub, doneBy, doneTxt, mine, forPerson, doneRows, counts, rowOf, doneEntry, allList } = R;
  // ---- actions ----
  const undoer = (fn) => async () => { await fn(); await load(); };
  const patchBack = (id, before) => engine.patchChore(id, () => before);
  async function done(id, o = {}) {
    const r = await engine.done(id, { who: me(), ...o }); if (r.error) return { msg: r.message || 'Already done today', noUndo: true };
    if (r.confirm) return { confirm: 'duplicate', id, o };
    await load();
    const when = o.when === 'yesterday' ? ' marked done yesterday' : o.when === 'earlier' ? ' marked done earlier today' : ' done';
    const pts = S.pts && S.pts.on && r.entry.points ? ' · +' + r.entry.points + ' points' : '';
    return { msg: r.chore.name + when + (o.note ? ', with your note' : '') + pts, undo: undoer(() => engine.undo(r.entry.id)), entryId: r.entry.id };
  }
  async function untick(id) {
    const e = doneEntry(id); if (!e) return null; const c = await engine.chore(id); await engine.undo(e.id); await load();
    return { msg: (c ? c.name : 'Chore') + ' is due again', undo: undoer(() => engine.done(id, { who: me(), date: e.date })) };
  }
  const tick = async (id) => (doneEntry(id) ? untick(id) : done(id));
  async function later(id, o) {
    const c = await engine.chore(id), r = await engine.later(id, o); if (r.error) return { msg: r.message || 'Could not move it', noUndo: true };
    await load(); return { msg: c.name + ' moved to ' + (r.chore.snoozedUntil ? dayName(r.chore.snoozedUntil, S.b.today) : 'later'), undo: undoer(() => patchBack(id, r.before)) };
  }
  async function laterDate(id, date) {
    if (!date) return { msg: 'Pick a date first', noUndo: true, keep: true };
    if (date <= S.b.today) return { msg: 'Pick a day after today', noUndo: true, keep: true };
    return later(id, { date });
  }
  async function back(id) { const r = await engine.back(id); if (r.error) return { msg: 'Could not bring it back', noUndo: true }; await load(); return { msg: r.chore.name + ' is back for today', undo: undoer(() => patchBack(id, r.before)) }; }
  const suppliesOf = (r) => (r && r.supplies) || [];
  async function addToGrocery(lines) {
    if (!lines.length) return { msg: 'Already on the Grocery list', noUndo: true };
    // the Grocery port takes lines ({name, qty}) and hands back a token (the new lines' ids) that removes them again (integration/needs.js:
    // grocery.addLines / removeLines). Plain names made nameless lines and an Undo that removed nothing (A8, 2026-12-23).
    let token = null;
    if (grocery) token = await grocery.add(lines.map((name) => ({ name, qty: 1 }))); else await kv.set('chores.groceryOutbox', [...((await kv.get('chores.groceryOutbox')) || []), ...lines]);
    lines.forEach((l) => S.groc.add(l));
    return { lines, undo: async () => { if (grocery && grocery.remove) await grocery.remove(token); else await kv.set('chores.groceryOutbox', ((await kv.get('chores.groceryOutbox')) || []).filter((l) => !lines.includes(l))); lines.forEach((l) => S.groc.delete(l)); } };
  }
  async function sup(id) {
    const r = rowOf(id), g = await addToGrocery(suppliesOf(r).filter((x) => !S.groc.has(x))); if (!g.lines) return g;
    return { msg: g.lines.join(', ') + ' added to Grocery', undo: g.undo };
  }
  // reason: pass | away | supplies | repair; to: person id (for pass)
  async function issue(id, reason, to) {
    const c = await engine.chore(id), r0 = rowOf(id);
    const r = await engine.cantDo(id, { reason: REASON[reason], assignee: reason === 'pass' ? to : null, who: me(), days: reason === 'repair' ? 3 : 1 });
    if (r.error) return { msg: r.message || 'Could not do that', noUndo: true };
    let g = null, undos = [async () => { await patchBack(id, r.before); if (r.event) await engine.store.softDelete({ kind: 'choreLog', id: r.event.id, owner: null }); }];
    if (reason === 'supplies') { g = await addToGrocery(suppliesOf(r0).filter((x) => !S.groc.has(x))); if (g.undo) undos.push(g.undo); }
    await load();
    const tm = r.chore.snoozedUntil ? dayName(r.chore.snoozedUntil, S.b.today) : '';
    const msg = reason === 'pass' ? c.name + ' passed to ' + name(to) : reason === 'away' ? c.name + ' moved to ' + tm + ': unavailable today'
      : reason === 'supplies' ? c.name + ' moved to ' + tm + (g && g.lines && g.lines.length ? '; ' + g.lines.join(', ') + ' added to Grocery' : '') : c.name + ' moved to ' + tm + ': needs a repair first';
    return { msg, undo: async () => { for (const u of undos) await u(); await load(); } };
  }
  async function take(id) { const r = await engine.take(id, me()); if (r.error) return { msg: 'Could not take it over', noUndo: true }; await load(); return { msg: 'You took over ' + r.chore.name, undo: undoer(() => patchBack(id, r.before)) }; }
  async function setFit(m) { S.fit = S.fit === +m ? 0 : +m; await load(); return null; }
  const stepOn = (id, i) => !!(S.steps[id] && S.steps[id][i]);
  const toggleStep = (id, i) => { S.steps[id] = S.steps[id] || {}; S.steps[id][i] = !S.steps[id][i]; };

  return Object.defineProperties({ use24, fmtT, schedule, blocks, identity, done, untick, tick, later, laterDate, back, sup, issue, take, setFit, stepOn, toggleStep, suppliesOf, engine }, Object.getOwnPropertyDescriptors(R));      // the read side keeps its live `b` and `ui`
}
