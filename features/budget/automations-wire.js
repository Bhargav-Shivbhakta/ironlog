// Wires the Budget automations (engines/budget/automations.js) to events. Each rule runs in its mode: Do it (runs, toast with one Undo),
// Ask me (toast "Do it"), Off (nothing). An Undo is remembered for the day, so a rule never redoes what you undid (AU-5).
// The Automations engine does not exist yet; this is the Budget side of it, using the same plan / run / undo shape.
import { dispatch, planBillPaid, planBillTask, planTripSpend, planEvening, modeFor } from '../../engines/budget/automations.js';
import { paceAlert } from '../../engines/budget/pace.js';
import { scoped } from '../../engines/budget/month.js';

// deps: {bus, engine, notify({message, undo?, action?}), ownerHousehold, addTask?(task) (To-Do), clock?}
export function wireAutomations({ bus, engine, notify, ownerHousehold = false, addTask = null, clock = () => new Date() }) {
  const ledger = new Set(), offs = []; let eveningDone = '';
  const ctx = async () => ({ settings: await engine.settings(), ownerHousehold, ledger, today: engine.today() });
  const emit = (ruleId, ref) => { try { bus && bus.emit('automation.ran', { ruleId, ref: String(ref || '') }); } catch { /* not in the catalogue yet */ } };
  // run one rule: show what happened (Do it) or ask (Ask me)
  async function fire(ruleId, plan, run) {
    const r = await dispatch(ruleId, plan, await ctx(), run);
    if (r.state === 'done') { emit(ruleId, plan && (plan.ref || plan.note)); notify({ message: r.note, undo: r.undo }); }
    else if (r.state === 'proposed') notify({ message: (plan.ask || r.note) + '?', action: { label: 'Do it', run: async () => { const d = await r.accept(); emit(ruleId, plan.note); notify({ message: d.note, undo: d.undo }); } } });
    return r;
  }
  // AUT-B01 (and the live repeat/auto-pay): log repeating items and auto-pay bills that are due
  async function repeats() {
    const made = await engine.pendingRepeats(); if (!made) return null;
    return fire('AUT-B01', { note: `${made} repeating item${made === 1 ? '' : 's'} logged`, ask: `Log ${made} repeating item${made === 1 ? '' : 's'} now`, ref: 'materialize:' + engine.today() }, async () => { const m = await engine.runMaterialize(); return { undo: m.undo }; });
  }
  // AUT-011: a "Pay <bill>" task was ticked in To-Do: the bill is paid and the expense logged
  async function taskDone(ref) {
    const m = /^bill:(personal|shared):([^:]+):/.exec(String(ref || '')); if (!m) return null;
    const b = await engine.book(), bill = (b[m[1]].bills || []).find((x) => x.id === m[2]), plan = planBillPaid({ bill, scope: m[1], owner: null, me: engine.me, today: engine.today() });
    return fire('AUT-011', plan && { ...plan, ref: String(ref) }, async (p) => { const r = await engine.payBill(p.scope, p.billId); return { undo: r.undo }; });
  }
  // AUT-036: a grocery trip finished: one expense for it, once per trip
  async function tripFinished({ week, total, scope = 'shared', categoryName = 'Groceries' } = {}) {
    const b = await engine.book(), cats = b[scope].categories, category = cats.find((c) => c.name === categoryName) || cats.find((c) => /grocer/i.test(c.name)) || cats[0];
    const plan = planTripSpend({ week, total, scope, category, existing: b[scope].transactions }); if (plan && plan.txn) plan.ref = 'trip:' + week;
    return fire('AUT-036', plan, async (p) => { const r = await engine.addTxn({ ...p.txn, scope: p.scope, type: 'expense', who: p.scope === 'shared' ? engine.me : null, date: engine.today() }); return { undo: r.undo }; });
  }
  // AUT-B03: after a new expense, say if the month's pace will pass the limit (read only; Undo = stay quiet today)
  async function pace() {
    const d = await engine.derived({ limit: 1 }), f = d.month; if (!f.hasLimit) return null; const a = paceAlert({ limit: f.limit, spent: f.spent, today: engine.today() });
    return fire('AUT-B03', a.alert ? { note: a.text, ref: 'pace:' + (a.day || 'over') } : null, async () => ({ undo: async () => {} }));
  }
  // AUT-010: a bill is due within 3 days: a "Pay ..." task (needs the To-Do side: addTask from the door)
  async function billTasks() {
    if (!addTask) return [];
    const b = await engine.book(), out = [];
    for (const bill of scoped(b, 'bills')) { const plan = planBillTask({ bill, scope: bill._scope, today: engine.today() }); if (!plan) continue; out.push(await fire('AUT-010', { ...plan, ref: plan.task.auto.key }, async (p) => { const h = await addTask(p.task); return { undo: (h && h.undo) || (async () => {}) }; })); }
    return out;
  }
  // AUT-017: 20:00, overdue bills (a note; Undo = not again today)
  async function evening() {
    const d = clock(), key = engine.today(); if (d.getHours() < 20 || eveningDone === key) return null; eveningDone = key;
    const b = await engine.book(), plan = planEvening(b, key, scoped(b, 'bills')); return fire('AUT-017', plan && { ...plan, ref: 'evening' }, async () => ({ undo: async () => {} }));
  }
  const on = (type, fn) => { try { const off = bus && bus.on(type, fn); if (typeof off === 'function') offs.push(off); } catch { /* an event the catalogue lacks: the door calls the method instead */ } };
  on('tx.added', () => { pace().catch(() => {}); });
  on('task.done', (e) => { taskDone(e && (e.data ? e.data.ref : e.ref)).catch(() => {}); });
  const timer = typeof setInterval === 'function' ? setInterval(() => { evening().catch(() => {}); }, 60000) : null; if (timer && timer.unref) timer.unref();
  return { repeats, taskDone, tripFinished, pace, billTasks, evening, modeFor: async (id) => modeFor(id, (await engine.settings()), { ownerHousehold }), dispose() { offs.forEach((f) => f()); if (timer) clearInterval(timer); } };
}
