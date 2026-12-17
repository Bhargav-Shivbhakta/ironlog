// The Chores model: state the widget and the sheets draw (the engine's board for me, plus the few UI choices: plan-my-time minutes, tab, filter),
// and every action. An action returns {msg, undo?}; the widget shows msg in a toast with Undo, which runs undo(). All data goes through the engine.
import { fmtTime12, fmtShort } from '../../engines/chores/rules.js';
import { addDays } from '../../engines/time/civil.js';
import { LATER } from '../../engines/chores/config.js';

export const LATER_OPTS = LATER;
const REASON = { pass: 'Passing to someone else', away: 'Unavailable today', supplies: 'Missing supplies', repair: 'Needs repair first' };
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const dateParts = (key) => { const [y, m, d] = key.split('-').map(Number); return { y, m, d, wd: new Date(Date.UTC(y, m - 1, d)).getUTCDay() }; };
export const longDate = (key) => { const p = dateParts(key); return WD[p.wd] + ', ' + p.d + ' ' + MON[p.m - 1]; };
export const dayName = (key, today) => { const d = Math.round((Date.parse(key) - Date.parse(today)) / 86400000); if (d === 0) return 'today'; if (d === 1) return 'tomorrow'; if (d > 1 && d < 7) return WD[dateParts(key).wd]; return fmtShort(key); };

// deps: {engine, who: () => id, people: () => ids, nameOf, today, kv, grocery?: {add(lines), remove(lines), onList?()}}
// who, people and nameOf may each be a function, a plain value, or missing (then the engine's own are used): "who is not a function" came from a door passing a string or nothing.
export const asFn = (v, fallback) => (typeof v === 'function' ? v : v != null ? () => v : fallback);
// blocks: () => [{profile, id, name}] the Schedule's blocks (Link to Schedule); identity: {invite?(), household?()} for People; both optional
export function createModel({ engine, who, people, nameOf, today, kv, grocery = null, schedule = null, blocks = null, identity = null }) {
  const E = engine.d || {};
  who = asFn(who, asFn(E.me, () => null)); people = asFn(people, asFn(E.people, () => [])); nameOf = typeof nameOf === 'function' ? nameOf : (engine.nameOf || ((x) => x)); today = asFn(today, asFn(E.today, () => new Date().toISOString().slice(0, 10))); // utc-ok: only when nobody gives a day
  const S = { b: null, fair: null, setup: true, fit: 0, tab: 'today', filt: 'all', q: '', steps: {}, groc: new Set() };
  const me = () => who();
  const name = (id) => (id === me() ? 'You' : nameOf(id) || 'Someone');
  const real = (id) => nameOf(id) || 'Someone';
  const others = () => people().filter((p) => p !== me());
  const idx = (id) => Math.max(0, people().indexOf(id));
  async function load() { S.b = await engine.board(me(), { fit: S.fit }); S.fair = await engine.fair.view(); S.setup = await engine.setup.done(); S.pts = await engine.points.get(); return S; }
  const live = () => S.b;

  // ---- how a row reads (the mockup's status(), from the engine's own pill) ----
  const sub = (r, o = {}) => {
    const parts = [r.room, r.minutes + ' min']; if (o.who && r.who && r.who !== me()) parts.push(name(r.who));
    const d = r.done, early = S.fit && r.status !== 'today' && r.status !== 'overdue';
    if (d) parts.push('Done today'); else if (r.moved) parts.push(r.pill.text);
    else if (r.status === 'overdue') parts.push(`<span class="late">${r.pill.text}</span>`);
    else if (r.status === 'today') { if (r.dueTime) parts.push(r.pill.cls === 'overdue' ? `<span class="late">${r.pill.text}</span>` : 'by ' + fmtTime12(r.dueTime)); }
    else parts.push(early ? 'Early, ' + r.pill.text.toLowerCase() : r.pill.text);
    if (r.plannedAt && !d) parts.push('planned ' + fmtTime12(r.plannedAt));
    if (r.passedBy && r.passedBy.by) parts.push('passed on by ' + (r.passedBy.by === me() ? 'you' : name(r.passedBy.by)));
    return parts;
  };
  const doneBy = (h) => { const l = Array.isArray(h.doers) && h.doers.length ? h.doers : [h.by]; return l.filter(Boolean); };
  const doneTxt = (h) => { const w = doneBy(h).map((p) => (p === me() ? 'You' : name(p))).join(' & '); return w + (h.at ? ' · ' + fmtTime12(h.at) : ''); };

  // ---- lists ----
  const mine = () => (S.fit && S.b.plan ? S.b.plan.rows : S.b.mine);
  const forPerson = (p) => S.b.others.filter((r) => r.assignedTo.indexOf(p) !== -1);
  const doneRows = () => S.b.done.filter((h) => !h.kind);
  const counts = () => ({ ...S.b.counts, done: doneRows().length });
  const rowOf = (id) => S.b.all.find((r) => r.id === id) || null;
  const doneEntry = (id) => doneRows().find((h) => h.choreId === id) || null;
  function allList(q = S.q, f = S.filt) {
    q = (q || '').trim().toLowerCase();
    return S.b.all.filter((r) => (!q || (r.name + ' ' + r.room).toLowerCase().indexOf(q) >= 0) && (f === 'all' || (f === 'mine' ? r.assignedTo.indexOf(me()) !== -1 : r.assignedTo.indexOf(f) !== -1)))
      .sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0) || (a.status === 'asneeded' ? 1 : 0) - (b.status === 'asneeded' ? 1 : 0) || String(a.nd || '9').localeCompare(String(b.nd || '9')));
  }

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
    if (grocery) await grocery.add(lines); else await kv.set('chores.groceryOutbox', [...((await kv.get('chores.groceryOutbox')) || []), ...lines]);
    lines.forEach((l) => S.groc.add(l));
    return { lines, undo: async () => { if (grocery && grocery.remove) await grocery.remove(lines); else await kv.set('chores.groceryOutbox', ((await kv.get('chores.groceryOutbox')) || []).filter((l) => !lines.includes(l))); lines.forEach((l) => S.groc.delete(l)); } };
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

  return { S, kv, schedule, blocks, identity, load, live, name, real, others, idx, me, people, nameOf, today, sub, doneBy, doneTxt, mine, forPerson, doneRows, counts, rowOf, doneEntry, allList, done, untick, tick, later, laterDate, back, sup, issue, take, setFit, stepOn, toggleStep, suppliesOf, engine,
    get b() { return S.b; }, get ui() { return S; } };
}
