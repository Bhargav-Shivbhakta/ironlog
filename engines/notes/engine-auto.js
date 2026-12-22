import { htmlToText } from './text.js';
// Automations (17-automations): each has a mode, Do it / Ask me / Off, and an Undo. "Ask me" parks a proposal the person accepts or dismisses. The activity list keeps every change with its inverse for 30 days.
import { LIM } from './config.js';
import { AUTOMATIONS, IDS, modeOf, stockPlan, tripsToPack, suggestAssignee, upNextItems, newLines } from './automations.js';
import { plan as remPlan, dueNow } from './reminders.js';
import { msOf } from './dates.js';
import * as M from './model.js';

export function createAuto(c, api) {
  const { S, change, why, head, itemsOf, liveHeads, today, nowMin, me, nowMs, io, ids } = c, ports = () => c.d.ports || {}, pending = new Map(); let results = [];
  const mode = (id) => modeOf(S.settings, id);
  const note = (r) => { if (r) results.push(r); return r; };
  const lack = (n) => why('That needs ' + n + ', which is not connected here.');
  const toTask = (id, itemId, o) => { let made = null; return change(async () => { const h = head(id), d = h && !h.locked && api.taskDraft(id, itemId); if (!d) return why('Unlock it first.'); if (!ports().todo || !ports().todo.add) return lack('To-Do');
    const title = String(o.title != null ? o.title : d.title).trim(); if (!title) return why('Give the task a name.');
    made = await ports().todo.add({ title, notes: o.notes != null ? o.notes : d.notes, due: o.due || null, priority: o.priority || 0, who: o.who || null, household: !!o.household, from: { app: 'notes', ref: itemId ? id + ':' + itemId : id } });
    if (made && made.existed) return why('There is already a task for this in To-Do.'); return 'Made a task: ' + title; }).then((r) => { if (r && made && made.undo) r.undo = made.undo; return r; }); };
  // ---- activity ----
  c.logHist = async (listId, k, t, entries) => {
    const h = head(listId); if (!h || h.locked || h.template) return; const rec = { id: ids('h'), type: 'hist', listId, k, t: String(t).slice(0, 160), by: me(), at: nowMs(), s: Date.now() + (S.hseq = (S.hseq || 0) + 1) / 1e6, u: entries.slice(0, 400), space: h.space };
    S.recs.set(rec.id, rec);   // before the write: the watcher then knows it as ours and nothing is redrawn for it
    try { await io.run([{ op: 'create', rec, data: io.clean(rec) }]); } catch (e) { S.recs.delete(rec.id); throw e; }
    const mineH = [...S.recs.values()].filter((r) => r.type === 'hist' && r.listId === listId).sort((a, b) => b.at - a.at || (b.s || 0) - (a.s || 0)), old = mineH.filter((r, i) => i >= LIM.histMax || nowMs() - r.at > LIM.histDays * 864e5);
    if (old.length) { await io.run(old.map((r) => ({ op: 'hardDelete', rec: r }))); for (const r of old) S.recs.delete(r.id); }
  };
  const A = {
    activity: (listId) => [...S.recs.values()].filter((r) => r.type === 'hist' && (!listId || r.listId === listId)).sort((a, b) => b.at - a.at || (b.s || 0) - (a.s || 0)).map((r) => ({ id: r.id, text: r.t, k: r.k, by: r.by, at: r.at, undone: !!r.undone })),
    // take back an earlier change, even after the toast is gone
    undoActivity: (histId) => change(async () => { const r = S.recs.get(histId); if (!r || r.undone) return why('That change is already undone.'); await c.replay(r.u); await c.put(r, { undone: true }); return 'Undone: ' + r.t; }),
    autos: () => IDS.map((id) => ({ id, ...AUTOMATIONS[id], mode: mode(id), modes: AUTOMATIONS[id].mode === 'show' ? ['show', 'off'] : ['do', 'ask', 'off'] })),
    autoMode: mode,
    setAutoMode: async (id, m) => { if (!AUTOMATIONS[id]) return false; await c.settingsSave({ auto: { ...(S.settings.auto || {}), [id]: m } }); return true; },
    takeAutoResults: () => { const r = results; results = []; return r; },
    proposals: () => [...pending.values()].map(({ apply, ...p }) => p),
    accept: async (pid) => { const p = pending.get(pid); if (!p) return null; pending.delete(pid); return note(await p.apply()); },
    dismiss: (pid) => pending.delete(pid),
    // run everything that is due: weekly resets, trips, reminders; call on open and when the day changes
    autoTick: async ({ events = null } = {}) => {
      const out = []; if (mode('NOTES-RESET') !== 'off') { const due = api.resetsDue(); if (due.length) { if (mode('NOTES-RESET') === 'do') { const r = await api.applyResets(); if (r) out.push(note(r)); } else pending.set('reset', { id: 'reset', rule: 'NOTES-RESET', text: due.length + ' ' + (due.length === 1 ? 'list is' : 'lists are') + ' ready to untick', apply: () => api.applyResets() }); } }
      if (mode('NOTES-TRIP') !== 'off') { const ev = events || (ports().calendar && ports().calendar.trips ? await ports().calendar.trips(today(), today()) : []); for (const t of tripsToPack(ev, liveHeads(), today())) { const mk = () => api.newList({ title: t.title, items: t.items, due: t.due, remind: 'day', from: { app: 'calendar', ref: t.ref } });
        if (mode('NOTES-TRIP') === 'do') { const r = await mk(); if (r) out.push(note(r)); } else pending.set('trip:' + t.ref, { id: 'trip:' + t.ref, rule: 'NOTES-TRIP', text: 'Make a packing list for ' + t.title.replace(/^Packing for /, ''), apply: async () => note(await mk()) }); } }
      return out;
    },
    // a shopping list finished: its ticked items go to Grocery stock (once each)
    stockNow: (id) => change(async () => { const h = head(id), p = h && stockPlan(h, itemsOf(id)); if (!p) return why('Nothing to put away.'); if (!ports().grocery || !ports().grocery.stockIn) return lack('Grocery'); const r = await ports().grocery.stockIn(p.lines); const its = itemsOf(id).filter((i) => p.lines.some((l) => l.id === i.id)); await c.putMany(its.map((i) => [i, { stocked: true }])); S.lastStock = r; return p.text + ' in Grocery stock'; }, { log: { listId: id, k: 'stock' } }).then((r) => { if (r && S.lastStock && S.lastStock.undo) { const u = r.undo, g = S.lastStock.undo; r.undo = async () => { await u(); await g(); }; } return r; }),
    // note to task, list to Schedule block, recipe lines to a shopping list
    // o: what the person chose {title, notes, due, priority 0-3, who uid, household}; without it the list's own name and open items are used
    makeTask: (id, o = {}) => toTask(id, null, o), makeTaskFrom: (id, itemId, o = {}) => toTask(id, itemId, o),
    taskDraft: (id, itemId) => { const h = head(id), it = itemId && itemsOf(id).find((i) => i.id === itemId); if (!h) return null; if (it) return { title: it.t, notes: 'From ' + h.title };
      return { title: h.title, notes: (h.type === 'note' ? htmlToText(h.html) : itemsOf(id).filter((i) => !i.done).map((i) => i.t).join('\n')).slice(0, 2000) }; },
    makeBlock: (id, o = {}) => change(async () => { const h = head(id); if (!h || h.locked || h.type !== 'list') return why('Only a checklist can become a block.'); if (!ports().schedule || !ports().schedule.addBlock) return lack('Schedule'); const r = await ports().schedule.addBlock({ label: h.title, steps: itemsOf(id).map((i) => i.t), ...o }); S.lastBlock = r; return 'Added "' + h.title + '" to your Schedule'; }).then((r) => { if (r && S.lastBlock && S.lastBlock.undo) r.undo = S.lastBlock.undo; return r; }),
    addFromRecipe: async (id, recipeId) => { const h = head(id); if (!c.guard(h)) return change(async () => false); if (!ports().diet || !ports().diet.recipeLines) return change(async () => lack('Diet')); const lines = newLines(await ports().diet.recipeLines(recipeId), itemsOf(id)); return lines.length ? api.addItems(id, lines.join('\n')) : change(async () => why('Everything is already on the list.')); },
    suggestWho: (id, text) => { if (mode('NOTES-WHO') === 'off') return null; const ps = c.people().map((p) => p.id), all = liveHeads().flatMap((h) => itemsOf(h.id)); return suggestAssignee(text, all, { people: ps, me: me() }); },
    upNext: () => (mode('NOTES-UPNEXT') === 'off' ? [] : upNextItems(liveHeads(), itemsOf, { me: me(), today: today() })),
    // reminders for the push client (AUT-016); and the "due now" strip in the app
    reminders: () => (mode('AUT-016') === 'off' ? [] : remPlan(liveHeads(), itemsOf, { me: me(), today: today(), nowMin: nowMin(), pushText: S.settings.pushText, tz: c.d.tz || 'UTC' })),
    dueNow: () => dueNow(liveHeads(), itemsOf, { me: me(), today: today() }),
    syncReminders: async () => { const push = c.push; if (!push) return { ok: false, message: 'Reminders with the app closed need a connection.' }; const next = A.reminders(), keep = new Set(next.map((r) => r.id)), gone = (S.settings.pushIds || []).filter((x) => !keep.has(x)); if (gone.length) await push.cancel(gone); const r = await push.schedule(next); if (r.ok) await c.settingsSave({ pushIds: next.map((x) => x.id) }); return r; },
  };
  c.auto = { mode, onFinished: async (h) => {
    const m = mode('AUT-035N'), p = stockPlan(h, itemsOf(h.id)); if (!p || m === 'off') return;
    if (m === 'ask') { pending.set('stock:' + h.id, { id: 'stock:' + h.id, rule: 'AUT-035N', text: p.text + ' in Grocery stock?', apply: async () => { const r = await A.stockNow(h.id); return r; } }); return; }
    const r = await A.stockNow(h.id); if (r) note(r); } };
  void M; void msOf; void MS;
  return A;
}
const MS = 0;
