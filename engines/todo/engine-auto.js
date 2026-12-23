// To-Do automations, the morning and evening cards, "Can't do it", fitting tasks into free time, reminders sync, suggestions and the Up next task source.
// Cross-app payloads carry ids only (event bus rule), so details come through `ports` the pages hand in:
//   budget {bill(id) -> {id,name,amount,due,paid}, pay(id) -> {ok}, unpay(id)}   schedule {freeSlots(date) -> [{date,start,end}], setBlock(date,blockId,done), moveBlock(ref,to) -> {ok,undo?}, blocks(date)}
//   grocery {trip() -> {week,date,lines:[{name,store}]}}   pantry {names(productIds) -> [name]}   calendar {occasion(id) -> {id,name,date,circle}}
import * as AU from './automations.js';
import * as D from './digest.js';
import * as R from './reminders.js';
import { deviceZone } from '../time/civil.js';
import { syncPush, ringNow as pushNow } from './push.js';
import * as SG from './suggest.js';
import { suggestRepeat } from './repeat.js';
import { daysBetween, whenWords, timeShort } from './dates.js';

export function createAuto(c, more) {
  const withQuiet = (r) => { const q = c.d && typeof c.d.quietHours === 'function' ? c.d.quietHours() : null; return q && q.from && q.to ? { ...(r || {}), quiet: { ...((r && r.quiet) || {}), on: q.on !== false, from: q.from, to: q.to } } : r; };
  const { S, store, today, nowMin, nowMs, me, emit, byId, put, add, change, live, d } = c, ports = d.ports || {}, pending = new Map(), activity = [];
  const mode = (id) => AU.modeOf(S.settings || {}, id), tz = d.tz || deviceZone();
  const note = (id, text, ref) => { activity.unshift({ id, text, at: c.nowMs() }); if (activity.length > 30) activity.pop(); emit('automation.ran', { ruleId: id, ref: String(ref || '') }); };
  async function exec(id, text, apply, ref) {
    const m = mode(id); if (m === 'off') return null;
    const run = async () => { const r = await change(apply); if (!r) return null; note(id, r.msg, ref); return { id, mode: 'do', msg: r.msg, undo: r.undo }; };
    if (m === 'ask') { pending.set(id + ':' + (ref || ''), { id, text, accept: run, ref }); return { id, mode: 'ask', proposal: { id: id + ':' + (ref || ''), text, why: AU.AUTOMATIONS[id].name } }; }
    return run();
  }
  const room = () => AU.room(live(), today());
  const reads = {
    autos: () => AU.IDS.map((id) => ({ id, ...AU.AUTOMATIONS[id], mode: mode(id), label: AU.MODE_LABEL[mode(id)] })), mode, pending: () => [...pending.values()].map((p) => ({ id: p.id, text: p.text, key: p.id + ':' + (p.ref || '') })), activity: () => activity.slice(),
    digest: () => (mode('DIGEST') === 'off' ? null : D.morning(live(), today(), { skipped: S.settings.skipDigest })),
    evening: () => D.evening(live(), today(), nowMin()), tooMuch: (freeMin) => D.tooMuch(live(), today(), freeMin), recap: () => D.recap(live(), today()),
    needsYou: async () => AU.needsYou(live(), today(), { bills: ports.budget && ports.budget.overdue ? await ports.budget.overdue() : [] }),
    suggestRepeat: (title) => (mode('REPEAT') === 'off' ? null : suggestRepeat(live(), title, today())),
    suggestOwner: (title) => (mode('OWNER') === 'off' ? null : SG.suggestOwner(live(), title, me())),
    suggestBlock: async (id, date = today()) => { const t = byId(id); if (!t || !ports.schedule || !ports.schedule.blocks) return null; return SG.suggestBlock(await ports.schedule.blocks(date), t); },
    blockLabels: async (date = today()) => (ports.schedule && ports.schedule.blocks ? (await ports.schedule.blocks(date)).map((b) => b.label || b.name || String(b)) : []),
    agenda: (day = today()) => AU.agendaItems(live(), day),
    cantDo: async (id) => { const t = byId(id); if (!t) return []; const slots = ports.schedule && ports.schedule.freeSlots ? await ports.schedule.freeSlots(today()) : []; const p = d.partnerId && d.partnerId() ? (d.people() || []).find((x) => x.id === d.partnerId()) : null; return D.cantDo(t, { today: today(), nowMin: nowMin(), freeSlots: slots, partner: p, me: me() }); },
    // quiet hours have one home, Settings › Notifications (fix 5): when the shell gives them (d.quietHours), they replace To-Do's old copy (urgent ones still ring)
    reminderPlan: () => R.plan(live(), { today: today(), nowMin: nowMin() }, withQuiet(S.settings.remind), tz), reminderMessage: (r) => R.message(r, byId(r.taskId), S.settings.remind, live().filter((t) => !t.done && t.due === today()).length),
  };
  const writes = {
    setAutoMode: (id, m) => more.settingsSave({ auto: { ...(S.settings.auto || {}), [id]: m } }),
    accept: async (key) => { const p = pending.get(key); if (!p) return null; pending.delete(key); return p.accept(); },
    dismiss: (key) => { pending.delete(key); },
    // the morning card: choice 'today' | 'spread' | 'pick' (pick: pass [{id, due}])
    acceptDigest: (choice, picks) => change(async () => {
      const dg = reads.digest(); if (!dg || !dg.overdue.length) return false; const over = dg.overdue.map(byId).filter(Boolean);
      const plan = choice === 'today' ? over.map((t) => ({ id: t.id, due: today() })) : choice === 'spread' ? D.spread(over, live(), today()) : (picks || []);
      for (const p of plan) await put(byId(p.id), { due: p.due }); return 'Moved ' + plan.length + (plan.length === 1 ? ' task' : ' tasks') + (choice === 'spread' ? ' across the week' : choice === 'today' ? ' to today' : '');
    }),
    skipDigest: () => more.settingsSave({ skipDigest: today() }),
    applyCantDo: (id, choiceId) => change(async () => {
      const t = byId(id); if (!t) return false; const ch = (await reads.cantDo(id)).find((x) => x.id === choiceId); if (!ch) return false; emit('task.cantDo', {}); 
      if (ch.skip) { const { nextDue } = await import('./repeat.js'); const nd = nextDue(t.due, t.repeat); if (nd) await put(t, { due: nd }); return 'Skipped this time: ' + t.title; }
      await put(t, ch.patch); return ch.id === 'pass' ? 'Asked to take it: ' + t.title : 'Moved: ' + t.title;
    }),
    applyFit: (items) => change(async () => { let n = 0; for (const x of items) { const t = byId(x.id); if (t) { await put(t, { due: x.date, dueTime: x.time }); n++; } } return n ? 'Set ' + n + ' time' + (n === 1 ? '' : 's') : false; }),
    fitProposal: async () => { const slots = ports.schedule && ports.schedule.freeSlots ? await ports.schedule.freeSlots(today()) : []; const f = D.fit(live(), today(), slots, nowMin()); return f.length && mode('AUT-052') !== 'off' ? { items: f, text: 'Fit ' + f.length + (f.length === 1 ? ' task' : ' tasks') + ' into free time' } : null; },
    moveEvening: () => change(async () => { const e = D.evening(live(), today(), 24 * 60); if (!e) return false; for (const id of e.ids) await put(byId(id), { due: e.to }); return 'Moved ' + e.ids.length + ' to tomorrow'; }),
    moveSome: (ids, to) => change(async () => { for (const id of ids) { const t = byId(id); if (t) await put(t, { due: to }); } return 'Moved ' + ids.length + (ids.length === 1 ? ' task' : ' tasks'); }),
    makeRepeat: (id, rule) => change(async () => { const t = byId(id); if (!t) return false; await put(t, { repeat: rule }); return 'Now repeats: ' + t.title; }),
    // Up next "Later": a task moves to a time or a day; a linked Schedule block moves with it (AUT-050: one change, not two)
    later: (id, to) => change(async () => {
      const t = byId(id); if (!t) return false; await put(t, { due: to.date, ...(to.time ? { dueTime: to.time } : {}) }); let moved = 0;
      if (mode('AUT-050') !== 'off' && ports.schedule && ports.schedule.moveBlock) for (const b of t.blockRefs || []) { if (!b.blockId) continue; const r = await ports.schedule.moveBlock({ blockId: b.blockId, date: today() }, to); if (r && r.ok !== false) moved++; }
      return 'Moved to ' + (to.date && to.date !== today() ? whenWords(to.date, today(), to.time, true) : to.time ? timeShort(to.time) : 'today') + ': ' + t.title + (moved ? ' and its block' : '');
    }),
    // reminders with the app closed: the records the server sends from (push.js); switched off, every waiting one is cancelled
    syncReminders: async () => {
      const on = !!(S.settings.pushOn && S.settings.remind && S.settings.remind.on);
      const nudge = on && mode('AUT-017') !== 'off' && nowMin() < 1200 && live().some((t) => !t.done && t.due && t.due <= today()) ? [{ id: 'nudge:' + today(), kind: 'nudge', date: today(), time: '20:00', tz, taskId: null, ref: null, priority: 1 }] : [];
      return syncPush({ store, uid: me(), tz, want: on ? [...reads.reminderPlan(), ...nudge] : [], message: reads.reminderMessage, snoozeMin: (S.settings.remind && S.settings.remind.snooze) || 60 });
    },
    ringNow: async (id, words) => { const t = byId(id); if (!t || !S.settings.pushOn) return false; const shown = S.settings.remind && S.settings.remind.showTitle;
      await pushNow({ store, uid: me(), tz, taskId: id, title: shown ? words : 'Place reminder', body: shown ? t.title : 'A task is waiting here', at: nowMs() }); return true; },
    // a button on a lock-screen notification
    onNotificationAction: async ({ ref, action, minutes }) => { const id = ref && ref.id; if (!id) return null; return action === 'done' ? c.api.tick(id) : action === 'snooze' ? more.writes.snooze(id, minutes || (S.settings.remind && S.settings.remind.snooze) || 60) : null; },
    // events from the other apps (ids only; details come through the ports)
    async onBillDue(billId) { const bill = ports.budget && ports.budget.bill ? await ports.budget.bill(billId) : null, r = bill && AU.billTask(bill, live(), today()); if (!r || room() < 1) return null; return exec('AUT-010', r.text, async () => { await add(r.task); return 'Added: ' + r.text; }, billId); },
    async onBillPaid(billId) { const t = live().find((x) => !x.done && x.from && x.from.app === 'budget' && x.from.ref === billId); if (!t) return null; const r = await c.api.tick(t.id); return r; },
    async onTripReady() { const trip = ports.grocery && ports.grocery.trip ? await ports.grocery.trip() : null, r = trip && AU.tripTask(trip, live(), today()); if (!r || room() < 1) return null; return exec('AUT-012', r.text, async () => { await add(r.task); return 'Added: ' + r.text; }, 'trip'); },
    async onTripDone(week) { const t = live().find((x) => !x.done && x.from && x.from.app === 'grocery' && x.from.ref === 'trip:' + week); return t ? c.api.tick(t.id) : null; },
    async onOccasion(id) { const o = ports.calendar && ports.calendar.occasion ? await ports.calendar.occasion(id) : null; if (!o) return []; const out = []; for (const r of AU.occasionTasks(o, live(), today())) { if (room() < 1) break; out.push(await exec('AUT-013', r.text, async () => { await add(r.task); return 'Added: ' + r.text; }, r.task.from.ref)); } return out.filter(Boolean); },
    async onLow(productIds) { const names = ports.pantry && ports.pantry.names ? await ports.pantry.names(productIds) : []; const r = AU.restockTask(names, live(), today()); if (!r || (r.task && room() < 1)) return null;
      return exec('AUT-032', r.text, async () => { if (r.update) { await put(byId(r.update.id), { subtasks: r.update.subtasks }); } else await add(r.task); return r.text; }, 'low'); },
    async onBlockTicked({ date, blockId, done, source }) { if (!done || source === 'auto:tasks') return null; const ts = AU.tasksForBlock(live(), blockId, date); if (!ts.length) return null;
      return exec('AUT-007', 'Block ticked: ' + ts.length + (ts.length === 1 ? ' task' : ' tasks') + ' done', async () => { for (const t of ts) await c.api.tick(t.id).catch(() => null); const r = ts.length; return 'Block ticked: ' + r + (r === 1 ? ' task' : ' tasks') + ' done'; }, blockId); },
  };
  // after a tick in To-Do: bill tasks pay the bill (AUT-011); linked blocks tick (AUT-005)
  async function afterTick(t) {
    if (t.from && t.from.app === 'budget' && ports.budget && ports.budget.pay && mode('AUT-011') !== 'off') {
      const b = ports.budget.bill ? await ports.budget.bill(t.from.ref) : null;
      if (!b || !b.paid) { const r = await exec('AUT-011', 'Mark the bill paid and log the expense?', async () => { const x = await ports.budget.pay(t.from.ref); if (x && x.ok === false) throw new Error(x.message || 'not paid'); return 'Paid ' + t.title.replace(/^Pay /, '') + (t.from.amount ? ' (' + t.from.amount + ')' : ''); }, t.from.ref).catch(() => null); if (r && r.undo) { const u = r.undo; r.undo = async () => { await ports.budget.unpay(t.from.ref); await u(); }; } c.api._last = r; }
    }
    if (mode('AUT-005') !== 'off' && ports.schedule && ports.schedule.setBlock) for (const b of AU.blocksToTick(t, live(), today())) { await ports.schedule.setBlock(b.date, b.blockId, true, 'auto:tasks'); note('AUT-005', 'Block ticked from To-Do', b.blockId); }
  }
  async function afterUntick(t) { if (mode('AUT-005') !== 'off' && ports.schedule && ports.schedule.setBlock) for (const b of (t.blockRefs || []).filter((x) => x.blockId)) await ports.schedule.setBlock(today(), b.blockId, false, 'auto:tasks'); }
  const afterMove = async () => {};
  // listen to the bus (ids only)
  function attach() {
    const bus = c.bus; if (!bus || !bus.on) return () => {}; const offs = [], on = (t, f) => { try { offs.push(bus.on(t, (e) => { Promise.resolve(f(e.data || {})).catch(() => {}); })); } catch { /* event not in the catalogue yet */ } };
    on('bill.paid', (x) => writes.onBillPaid(x.billId)); on('stock.low', (x) => writes.onLow([x.productId])); on('shop.weekCompleted', (x) => writes.onTripDone(x.week)); on('block.ticked', (x) => writes.onBlockTicked(x));
    on('occasion.upcoming', (x) => writes.onOccasion(x.id)); on('bill.due', (x) => writes.onBillDue(x.billId));
    return () => offs.forEach((t) => bus.off && bus.off(t));
  }
  const alias = { daysBetween };
  void alias;
  return { reads: { ...reads, attach }, writes, afterTick, afterUntick, afterMove };
}
