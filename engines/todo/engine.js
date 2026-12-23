// The To-Do engine on the store and the bus. ONE RECORD PER TASK (`tasks`, personal or household): a change writes only the fields that changed on that one record, never an array,
// so two phones and a laptop can edit at once without losing a task. Deleting is soft (30 days in the bin). Every change returns {msg, undo}.
// Pure rules are in the sibling files; this file reads, writes and announces. Dates are keys from `today()`; the clock is `nowMin()` (minutes since midnight).
import { addDays, isoOf, whenWords } from './dates.js';
import { RULES, DEFAULTS } from './config.js';
import { normalize, newTask, completion, reopening, newTaskId } from './model.js';
import { parse as parseText } from './parse.js';
import * as V from './views.js';
import * as L from './logic.js';
import * as A from './actions.js';
import { stats as statsOf } from './stats.js';
import { createMore } from './engine-more.js';
import { createAuto } from './engine-auto.js';
import { deviceZone } from '../time/civil.js';

const STAMPS = new Set(['id', 'createdAt', 'createdBy', 'updatedAt', 'updatedBy', 'v', 'owner', 'deleted', 'lastChangeId', 'before']);
const clean = (o) => { const r = {}; for (const [k, v] of Object.entries(o)) if (!STAMPS.has(k) && k[0] !== '_') r[k] = v === undefined ? null : v; return r; };
export { msOf } from '../time/civil.js';
import { msOf } from '../time/civil.js';
const same = (a, b) => JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b);
export const toFields = (old, nw) => { const out = {}; for (const k of new Set([...Object.keys(old), ...Object.keys(nw)])) { if (STAMPS.has(k) || k[0] === '_') continue; if (!same(old[k], nw[k])) out[k] = nw[k] === undefined ? null : nw[k]; } return out; };

// deps: {store, bus, today, nowMin, me, people: () => [{id, name, aliases?}], partnerId?: () => uid|null, hasHousehold?: () => bool, ports?, call?, kv?, nowMs?, tz?}
export function createTodo(d) {
  const { store, bus } = d, today = d.today, nowMin = d.nowMin || (() => 0), nowMs = d.nowMs || Date.now, me = () => (typeof d.me === 'function' ? d.me() : d.me);
  const people = d.people || (() => []), partnerId = d.partnerId || (() => null), emit = (t, x) => { try { return bus && bus.emit(t, x); } catch { return null; } };
  const S = { lists: [], templates: [], settings: null, loaded: false, partner: [], full: false, from: null }, M = new Map(); let allC = null, liveC = null;
  // tasks live in a Map by id (one lookup, one change); `S.tasks` and `live()` are arrays cached until something is added, removed, deleted or restored
  const bump = () => { allC = null; liveC = null; };
  Object.defineProperty(S, 'tasks', { get: () => allC || (allC = [...M.values()]), set: (a) => { M.clear(); for (const t of a) M.set(t.id, t); bump(); }, enumerable: true });
  const c = { S, store, bus, d, today, nowMin, nowMs, me, people, partnerId, emit };
  const nowIso = () => isoOf(nowMs());
  const ctx = () => ({ today: today(), nowMin: nowMin(), me: me(), tz: d.tz || deviceZone(), people: people(), lists: S.lists.map((l) => ({ id: l.id, name: l.name })), tasks: live().filter((t) => !t.done) });
  const live = () => liveC || (liveC = S.tasks.filter((t) => !t.deleted));
  const ref = (t) => ({ kind: 'tasks', id: t.id, owner: t.owner === undefined ? undefined : t.owner });
  const byId = (id) => M.get(id) || null;
  Object.assign(c, { nowIso, ctx, live, ref, byId, bump });

  // ---- load ----
  const tryQ = async (kind, where, o) => { try { return await store.query(kind, where, o); } catch (e) { if (['failed-precondition', 'permission-denied'].includes(e.code)) return []; throw e; } };
  // Open tasks plus tasks done in the last `RULES.doneDays` days: the rest of the history is read on demand (`loadOlder`), so opening never reads every task ever made.
  // If the store has no index for the date query it reads everything (the old behaviour) rather than showing nothing.
  const fromDate = () => addDays(today(), -RULES.doneDays);
  async function recentRead(opts) {
    const from = fromDate();
    try { const [open, recent] = await Promise.all([store.query('tasks', [['done', '==', false]], opts), store.query('tasks', [['completedOn', '>=', from]], opts)]); return [...open, ...recent]; }
    catch (e) { if (e.code === 'permission-denied') return []; if (e.code === 'failed-precondition') { S.full = true; return tryQ('tasks', [], opts); } throw e; }
  }
  async function load() {
    const gone = [['deleted', '==', true]], [mineT, hhT, mineL, hhL, tpl, set, binA, binB] = await Promise.all([recentRead({}), recentRead({ owner: null }), tryQ('taskLists', []), tryQ('taskLists', [], { owner: null }), tryQ('taskTemplates', []), store.get({ kind: 'settings', id: 'todo' }).catch(() => null),
      tryQ('tasks', gone, { includeDeleted: true }), tryQ('tasks', gone, { owner: null, includeDeleted: true })]);
    const cutoff = nowMs() - RULES.binDays * 86400000; S.from = fromDate();
    S.tasks = [...new Map([...mineT, ...hhT].map((r) => [r.id, r])).values(), ...[...binA, ...binB].filter((r) => msOf(r.updatedAt) >= cutoff)].map(normalize); S.lists = [...mineL, ...hhL].filter((l) => !l.deleted); S.templates = tpl.filter((t) => !t.deleted);
    S.settings = { ...DEFAULTS, ...(set || {}) }; S.loaded = true;
    if (partnerId()) S.partner = [...new Map((await recentRead({ owner: partnerId() })).map((r) => [r.id, r])).values()].map(normalize); else S.partner = [];
    return S;
  }
  // older finished tasks (the Done screen, search with "older", all-time totals): one read, once; `from` = a date to read back to (default: everything)
  let olderBusy = null;
  async function loadOlder(from = null) {
    if (S.full || (from && S.from && from >= S.from)) return 0; if (olderBusy) return olderBusy;
    olderBusy = (async () => {
      const where = from ? [['completedOn', '>=', from], ['completedOn', '<', S.from]] : [['completedOn', '<', S.from || '9999']], got = [];
      for (const opts of [{}, { owner: null }]) { try { got.push(...await store.query('tasks', where, opts)); } catch (e) { if (e.code === 'failed-precondition') { got.push(...await tryQ('tasks', [], opts)); } else if (e.code !== 'permission-denied') throw e; } }
      let n = 0; for (const r of got) if (!M.has(r.id)) { M.set(r.id, normalize(r)); n++; } bump(); if (!from) S.full = true; else S.from = from; return n;
    })();
    try { return await olderBusy; } finally { olderBusy = null; }
  }
  // the streak can run past the window: read one more month at a time while the oldest day in the window still has a done task (a few small reads, only for long streaks)
  async function settleStreak() {
    for (let i = 0, step = 30; i < 12 && !S.full; i++, step *= 2) { const first = S.from; const st = statsOf(live(), today()); if (!st.streak || addDays(today(), -st.streak) > first) return st.streak; await loadOlder(addDays(first, -step)); if (S.from === first) return st.streak; }
    return statsOf(live(), today()).streak;
  }
  const mine = () => { if (!S.loaded) throw new Error('To-Do: call load() first'); return S; };
  // keep the copy fresh when another device changes a record (the store tells us which)
  function watch(cb) {
    const offs = []; const apply = (res) => { if (res.ended) return; for (const ch of res.changes || []) { const r = normalize(ch.record), old = M.get(r.id); if (ch.type === 'removed') { if (old) M.set(r.id, { ...old, ...(ch.record && ch.record.id ? r : {}), deleted: true, deletedAt: old.deletedAt || nowIso() }); } else { if (!old && !S.full && r.done && r.completedOn && S.from && r.completedOn < S.from) continue; M.set(r.id, r); } } bump(); cb && cb(); };
    try { offs.push(store.watch('tasks', [], apply)); } catch { /* no session yet */ }
    try { offs.push(store.watch('tasks', [], apply, { owner: null })); } catch { /* no household */ }
    return () => offs.forEach((f) => f && f());
  }

  // ---- the journal: every write records how to take it back ----
  let J = [];
  // a done task always has completedOn (the windowed load and the deleted+completedOn index rely on it); an open one never has: whoever sets `done`, this keeps the pair true
  const dayOfDone = (doneAt) => (/^\d{4}-\d{2}-\d{2}/.test(String(doneAt || '')) ? String(doneAt).slice(0, 10) : today());
  const withCompleted = (cur, f) => { const done = f.done !== undefined ? !!f.done : !!cur.done, co = f.completedOn !== undefined ? f.completedOn : cur.completedOn;
    if (done && !co) return { ...f, completedOn: dayOfDone(f.doneAt !== undefined ? f.doneAt : cur.doneAt) }; if (!done && co) return { ...f, completedOn: null }; return f; };
  async function put(t, fields) {
    fields = withCompleted(t, fields);
    const old = {}, f = {}; for (const [k, v] of Object.entries(fields)) { if (!same(t[k], v)) { old[k] = t[k] === undefined ? null : t[k]; f[k] = v === undefined ? null : v; } }
    if (!Object.keys(f).length) return t; await store.update(ref(t), f); Object.assign(t, f); J.push({ op: 'update', id: t.id, old }); return t;
  }
  async function spaceOf(o) { const wantHh = o.household || (o.listId && (S.lists.find((l) => l.id === o.listId) || {}).owner === null); return wantHh && (d.hasHousehold ? d.hasHousehold() : true) ? null : undefined; }
  async function add(data, o = {}) {
    const id = o.id || (d.ids ? d.ids() : newTaskId(nowMs())), owner = o.owner !== undefined ? o.owner : await spaceOf({ household: data.shared || o.household, listId: data.listId }), rec = withCompleted({}, clean(data));
    delete rec.shared; if (data.shared) rec.shared = true;
    try { await store.create('tasks', rec, { id, owner }); } catch (e) { if (owner === null) { await store.create('tasks', rec, { id }); } else throw e; }
    const t = normalize({ ...rec, id, owner: owner === undefined ? me() : owner, deleted: false }); M.set(id, t); bump(); J.push({ op: 'create', id }); return t;
  }
  async function del(t) { await store.softDelete(ref(t)); t.deleted = true; bump(); J.push({ op: 'delete', id: t.id }); }
  async function undelete(t) { await store.restore(ref(t)); t.deleted = false; bump(); J.push({ op: 'restore', id: t.id }); }
  async function replay(entries) {
    for (const e of entries.slice().reverse()) {
      const t = byId(e.id); if (!t) continue;
      if (e.op === 'update') { await store.update(ref(t), e.old); Object.assign(t, e.old); }
      else if (e.op === 'create') { await store.softDelete(ref(t)); t.deleted = true; }
      else if (e.op === 'delete') { await store.restore(ref(t)); t.deleted = false; }
      else if (e.op === 'restore') { await store.softDelete(ref(t)); t.deleted = true; }
    }
    bump();
  }
  // run fn, return {msg, undo}; fn returns the message (or false for "nothing happened")
  async function change(fn) {
    mine(); const save = J; J = []; let msg;
    try { msg = await fn(); } finally { var made = J; J = save; }
    if (msg === false || msg == null) return null;
    const entries = made.slice(); return { msg, undo: async () => { await replay(entries); emit('tasks.changed', { refs: [], source: 'undo' }); }, ids: [...new Set(entries.map((e) => e.id))] };
  }
  Object.assign(c, { put, add, del, undelete, change, clean, toFields, mine, load });

  const more = createMore(c), auto = createAuto(c, more);
  const q = (fn) => (...a) => fn(live(), today(), ...a);

  // ---- reads ----
  // TODO-052: a hand-made order. Tasks the person has dragged carry `hand` (1, 2, 3 ...); in a list they come first, in that order, then the rest in the usual order. Done tasks stay below.
  const byHand = (L) => { if (!L.some((t) => t.hand > 0 && !t.done)) return L; const open = L.filter((t) => !t.done), h = open.filter((t) => t.hand > 0).sort((a, b) => a.hand - b.hand);
    return h.concat(open.filter((t) => !(t.hand > 0)), L.filter((t) => t.done)); };
  const filterOf = (f) => (f && f.saved ? (S.settings.filters.find((x) => x.id === f.saved) || {}).q : null);
  const api = {
    load, loadOlder, settleStreak, full: () => S.full, olderThan: () => S.from, watch, state: mine, ctx, settings: () => mine().settings, byId, tasks: () => live().slice(), lists: () => S.lists.slice(), templates: () => S.templates.slice(), partnerTasks: () => S.partner.slice(),
    parse: (text, o = {}) => parseText(text, { ...ctx(), ...o }),
    view: (name, f) => byHand(V.viewTasks(live(), name || S.settings.view, today(), f)), todayOpen: (f) => byHand(V.todayOpen(live(), today(), f)), doneToday: (f) => V.doneToday(live(), today(), f),
    grouped: (f) => V.grouped(live(), today(), f).map((g) => ({ ...g, tasks: byHand(g.tasks) })), upcoming: (f, n) => V.upcomingDays(live(), today(), f, n), counts: () => V.counts(live(), today()),
    smartLists: () => V.BUILTIN.map((b) => ({ ...b, n: V.runFilter(live(), b.q, { today: today(), me: me() }).length })), runFilter: (q0) => V.runFilter(live(), q0, { today: today(), me: me() }), filterOf,
    eisenhower: () => V.eisenhower(live(), today()), board: (by) => V.board(live(), today(), by, S.lists), sections: (listId) => V.sections(live(), listId),
    search: (text) => V.search(live(), text, (id) => (S.lists.find((l) => l.id === id) || {}).name || ''), recents: () => mine().settings.recents.slice(),
    stats: () => statsOf(live(), today()), often: () => L.often(L.view(live().filter((t) => t.owner !== null), live().filter((t) => t.owner === null)), 6),
    blocker: (id) => { const t = byId(id); return t ? L.openDeps(t, live())[0] || null : null; }, deps: (id) => { const t = byId(id); return t ? (t.dependsOn || []).map(byId).filter(Boolean) : []; }, waiting: (id) => A.waiting(live(), id),
    chain: () => L.longest(live()), load7: () => L.load(L.view(live(), []), today(), 7), levelOf: (id) => L.level(live(), id), owner: (t) => { const a = t.assignees || []; return a.length ? (a.includes(me()) ? 'mine' : 'theirs') : t.owner === null ? 'shared' : 'mine'; },
    bin: () => S.tasks.filter((t) => t.deleted).sort((a, b) => msOf(b.updatedAt) - msOf(a.updatedAt)).slice(0, RULES.binMax),
    ...more.reads, ...auto.reads,
  };

  // ---- writes ----
  const msgDate = (t) => (t.due ? ' · ' + whenWords(t.due, today(), t.dueTime) : '');
  Object.assign(api, {
    // a typed or spoken line: parse, then add. `o.parsed` lets the caller (the preview) pass what the person saw.
    add: (text, o = {}) => change(async () => {
      const p = o.parsed || parseText(text, { ...ctx(), ignore: o.ignore }), title = String(p.title || '').trim(); if (!title) return false;
      const list = o.listId !== undefined ? o.listId : p.listId || mine().settings.lastList || null;
      const t = await add(newTask(p, { today: today(), me: me(), listId: list, defaultToday: o.defaultToday != null ? o.defaultToday : S.settings.defaultToday, assignee: o.assignee }), { household: !!p.shared || o.household });
      emit('task.added', { ref: t.id }); return 'Added "' + t.title + '"' + msgDate(t);
    }),
    addFull: (data, o = {}) => change(async () => { const title = String(data.title || '').trim(); if (!title) return false; const t = await add({ ...newTask({ title }, { today: today(), me: me() }), ...data, title, addedOn: today() }, o); emit('task.added', { ref: t.id }); return 'Added "' + t.title + '"' + msgDate(t); }),
    addMany: (items, o = {}) => change(async () => { let n = 0; for (const it of items) { const t = await add(it.task || it, o); n++; emit('task.added', { ref: t.id }); } return n === 0 ? false : 'Added ' + n + ' task' + (n === 1 ? '' : 's'); }),
    update: (id, fields, msg) => change(async () => { const t = byId(id); if (!t) return false; if ('title' in fields && !String(fields.title).trim()) return false; await put(t, fields); return msg || 'Saved changes to "' + t.title + '"'; }),
    // tick: a task that waits on another says so (and nothing changes); a repeating task makes its next one
    tick: (id, who = me()) => change(async () => {
      const t = byId(id); if (!t || t.deleted) return false;
      if (!t.done) { const b = L.openDeps(t, live())[0]; if (b) { api._blocked = b; return false; } const r = completion(t, { who, today: today(), nowIso: nowIso(), newId: () => (d.ids ? d.ids() : newTaskId(nowMs())) }); await put(t, r.patch);
        if (r.spawn) await add(r.spawn, { id: r.spawnId, owner: t.owner }); emit('task.done', { ref: t.id }); await auto.afterTick(t); return 'Done: ' + t.title; }
      const r = reopening(t, live()); await put(t, r.patch); if (r.remove) await del(byId(r.remove)); emit('task.reopened', { ref: t.id }); await auto.afterUntick(t); return 'Not done: ' + t.title;
    }),
    move: (id, due, time) => change(async () => { const t = byId(id); if (!t) return false; await put(t, { due: due || null, ...(time !== undefined ? { dueTime: time || null } : {}) }); await auto.afterMove(t); return 'Moved to ' + (due ? whenWords(due, today(), time, true) : 'someday') + ': ' + t.title; }),
    // give to someone: the task moves into the household space (both can see and change it) with them as the assignee; taking it back clears the assignee
    give: (id, to) => change(async () => {
      let t = byId(id); if (!t) return false; const who = to === undefined ? partnerId() : to; if (!who && to !== null) return false; const name = (people().find((p) => p.id === who) || {}).name || 'them';
      if (to !== null && t.owner !== null && (d.hasHousehold ? d.hasHousehold() : true)) {
        const old = t, nt = await add({ ...clean(old), assignees: [who], givenBy: me(), movedFrom: old.id }, { owner: null }); await del(old);
        for (const x of live()) if ((x.dependsOn || []).includes(old.id)) await put(x, { dependsOn: x.dependsOn.map((z) => (z === old.id ? nt.id : z)) }); t = nt; emit('task.handedOver', { ref: t.id, to: who }); return 'Given to ' + name + ': ' + t.title;
      }
      await put(t, A.givePatch(t, to === null ? null : who, me())); if (to !== null) emit('task.handedOver', { ref: t.id, to: who }); return to === null ? 'Taken back: ' + t.title : 'Given to ' + name + ': ' + t.title;
    }),
    remove: (id) => change(async () => { const t = byId(id); if (!t) return false; await del(t); for (const x of live()) if ((x.dependsOn || []).includes(id)) await put(x, { dependsOn: x.dependsOn.filter((z) => z !== id) }); return 'Deleted "' + t.title + '"'; }),
    restore: (id) => change(async () => { const t = byId(id); if (!t || !t.deleted) return false; try { await undelete(t); } catch (e) { if (e && e.code === 'not-found') { api._why = 'This task is not on this device yet. Connect and try again.'; return false; } throw e; } return 'Restored "' + t.title + '"'; }),
    // drag to reorder, or Move up / down: ids = the rows in the order they should now appear; one write per task that changed, one Undo
    reorder: (ids) => change(async () => { const list = ids.map(byId).filter((t) => t && !t.deleted && !t.done); if (list.length < 2) return false; let n = 0;
      for (const [i, t] of list.entries()) if ((t.hand || 0) !== i + 1) { await put(t, { hand: i + 1 }); n++; } return n ? 'Order saved' : false; }),
    toList: (id, listId) => change(async () => { const t = byId(id); if (!t || t.deleted) return false; if ((t.listId || null) === (listId || null)) return false; await put(t, { listId: listId || null }); return 'Moved to ' + (listId ? S.lists.find((l) => l.id === listId)?.name || 'the list' : 'no list') + ': ' + t.title; }),
    bulk: (action, ids, arg) => change(async () => {
      const list = ids.map(byId).filter((t) => t && !t.deleted); if (!list.length) return false; const n = list.length, s = n === 1 ? '' : 's';
      if (action === 'done') { for (const t of list) if (!t.done) { const r = completion(t, { who: me(), today: today(), nowIso: nowIso() }); await put(t, r.patch); if (r.spawn) await add(r.spawn, { id: r.spawnId, owner: t.owner }); await auto.afterTick(t); } return 'Completed ' + n + ' task' + s; }
      if (action === 'delete') { for (const t of list) await del(t); return 'Deleted ' + n + ' task' + s; }
      if (action === 'move') { for (const t of list) await put(t, { due: arg || null }); return 'Moved ' + n + ' task' + s + ' to ' + (arg ? whenWords(arg, today(), null, true) : 'someday'); }
      if (action === 'list') { for (const t of list) await put(t, { listId: arg || null }); return 'Moved ' + n + ' task' + s + ' to ' + (arg ? S.lists.find((l) => l.id === arg)?.name || 'the list' : 'no list'); }
      return false;
    }),
    // steps, links, blocks
    addStep: (id, title, parent = null) => change(async () => { const t = byId(id); if (!t || !String(title).trim()) return false; await put(t, { subtasks: A.addStep(t.subtasks, title, 's' + nowMs().toString(36) + (t.subtasks.length), parent) }); return 'Added step to "' + t.title + '"'; }),
    // steps inside steps: Indent puts a step inside the one above, Outdent takes it out a level (Undo for both)
    indentStep: (id, stepId) => change(async () => { const t = byId(id); const n = t && A.indentStep(t.subtasks, stepId); if (!n) return false; await put(t, { subtasks: n }); return 'Moved the step inside the one above'; }),
    outdentStep: (id, stepId) => change(async () => { const t = byId(id); const n = t && A.outdentStep(t.subtasks, stepId); if (!n) return false; await put(t, { subtasks: n }); return 'Moved the step out a level'; }),
    tickStep: (id, stepId) => change(async () => { const t = byId(id); if (!t) return false; await put(t, { subtasks: A.tickStep(t.subtasks, stepId) }); return 'Saved changes to "' + t.title + '"'; }),
    delStep: (id, stepId) => change(async () => { const t = byId(id); if (!t) return false; const s = t.subtasks.find((x) => x.id === stepId); await put(t, { subtasks: A.delStep(t.subtasks, stepId) }); return 'Deleted step "' + (s ? s.title : '') + '"'; }),
    link: (id, needsId) => change(async () => { const r = A.linkDep(live(), id, needsId); if (!r.ok) { api._why = r.why; return false; } const t = byId(id); await put(t, { dependsOn: r.dependsOn }); return 'Linked "' + t.title + '"'; }),
    unlink: (id, needsId) => change(async () => { const t = byId(id); if (!t) return false; const n = byId(needsId); await put(t, { dependsOn: A.unlinkDep(t, needsId) }); return 'Unlinked "' + (n ? n.title : '') + '"'; }),
    block: (id, b) => change(async () => { const t = byId(id); if (!t) return false; await put(t, { blockRefs: A.toggleBlock(t.blockRefs, b) }); return 'Saved changes to "' + t.title + '"'; }),
    ...more.writes, ...auto.writes,
  });
  api.lastWhy = () => api._why; api.lastBlocker = () => api._blocked;
  Object.assign(c, { api });
  return api;
}
