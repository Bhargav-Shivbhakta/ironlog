// The Chores engine: stores through data/ (one record per chore in `chores`, one per completion in `choreLog`, both household) and announces on the bus.
// Pure logic is in the sibling modules; this file reads, writes and announces. Settings: household `settings/chores` (rotation, hold, setup), personal `settings/chores` (reminders, hidden fair view).
// A person is an opaque id (Identity's member id); `nameOf` gives the words. Dates are 'YYYY-MM-DD' from `today()`; `hhmm()` is the time of day on the device.
import { addDays, weekStartOf } from '../time/civil.js';
import { CFG } from './config.js';
import { normalizeChore } from './infer.js';
import { statusFor, nextDueFor, doneToday, isSnoozed, statusPillInfo, dueSorter, freqLabel, isCompletion, fmtShort } from './rules.js';
import { buildSmartPlan, roomHealthData, computeStats, personStats, workload, dueNow, byList } from './plan.js';
import { completeChore, undoCompletion, snoozeChore, snoozeToDate, unsnoozeChore, confirmIssue, takeOver, declinePass, recalcLastCompleted, validateChoreInput } from './actions.js';
import { weightOf, loads, nextTurn, isFair, newRotation } from './fair.js';
import { applySkip } from './fit.js';
import { createMore } from './engine-more.js';
import { createExt } from './engine-ext.js';
import { inSeason, backOn } from './season.js';

const STAMPS = new Set(['id', 'createdAt', 'createdBy', 'updatedAt', 'updatedBy', 'v', 'owner', 'deleted', 'before']);
const clean = (o) => JSON.parse(JSON.stringify(o));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// the fields that differ between the stored chore and the new one (a removed field is written as null)
export function toFields(old, nw) {
  const out = {};
  for (const k of new Set([...Object.keys(old), ...Object.keys(nw)])) { if (STAMPS.has(k)) continue; const a = old[k] === undefined ? null : old[k], b = nw[k] === undefined ? null : nw[k]; if (!same(a, b)) out[k] = b; }
  return out;
}
export const logId = (choreId, date, taken) => { let id = `${choreId}_${date}`, n = 1; while (taken.has(id)) id = `${choreId}_${date}_${++n}`; return id; };

// deps: {store, bus, today, hhmm?, now?, me, people, nameOf?, kv, sync?: () => ({templatesByProfile}), deps?: {freeSlots, routines, grocery, training, calendar, budget}}
export function createChores(d0) {
  // me, people and today may be given as a plain value or a function (a door passed a string: "who is not a function")
  const fn = (v, fb) => (typeof v === 'function' ? v : v != null ? () => v : fb);
  const d = { ...d0, me: fn(d0.me, () => null), people: fn(d0.people, () => []), today: fn(d0.today, () => new Date().toISOString().slice(0, 10)) }; // utc-ok: only when nobody gives a day
  const { store, bus, kv } = d, hhmm = d.hhmm || (() => '00:00'), now = d.now || Date.now, nameOf = d.nameOf || ((x) => x);
  const ext = d.deps || {}, syncOf = d.sync || (() => ({}));
  const ref = (id) => ({ kind: 'chores', id, owner: null });
  const safeEmit = (type, data) => { try { return bus && bus.emit(type, data); } catch { return null; } };   // events the catalogue does not have yet (chore.cantDo, chore.assigned: request R-6) never break an action
  const emit = (type, data) => bus && bus.emit(type, data);
  const hh = async () => (await store.get({ kind: 'settings', id: 'chores', owner: null })) || {};
  const mine = async () => (await store.get({ kind: 'settings', id: 'chores' })) || {};

  async function load(o = {}) {
    const days = o.days || 90, from = addDays(d.today(), -days);
    const [rows, history, h, my] = await Promise.all([store.query('chores', []), store.query('choreLog', [['date', '>=', from]]), hh(), mine()]);
    const chores = rows.map(normalizeChore).sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
    const sync = { ...syncOf(), hold: h.hold || null };
    const act = chores.filter((c) => inSeason(c, d.today()));   // a seasonal chore out of season rests: not due, not late, not counted (S.chores keeps it for lookups)
    return { chores, active: act, history: history.sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id)), rotation: h.rotation || newRotation(), hold: h.hold || null, hh: h, my, sync };
  }
  const chore = async (id) => { const c = await store.get(ref(id)); return c && !c.deleted ? normalizeChore(c) : null; };
  async function writeChore(old, nw, extra = []) {
    const fields = toFields(old, nw);
    if (Object.keys(fields).length || extra.length) await store.batch([...extra, ...(Object.keys(fields).length ? [{ op: 'update', ref: ref(old.id), fields: clean(fields) }] : [])]);
    return nw;
  }
  const strip = ({ id, ...rest }) => clean(rest);

  // ---- the board: what the widget draws ----
  async function board(who, o = {}) {
    const S = await load(), today = d.today(), people = d.people(), sync = S.sync, nowHM = hhmm();
    const sorter = dueSorter(today, sync), st = (c) => statusFor(c, today, sync);
    const row = (c) => { const rest = !inSeason(c, today), status = rest ? 'resting' : st(c), nd = rest ? null : nextDueFor(c, today); return { id: c.id, name: c.name, room: c.room || c.category, minutes: c.estimatedMinutes, effort: c.effort || 2, who: (c.assignedTo || [])[0] || null, assignedTo: c.assignedTo || [], status, nd, daysLate: status === 'overdue' ? Math.round((Date.parse(today) - Date.parse(nd)) / 86400000) : 0,
      dueTime: c.dueTime || null, plannedAt: c.plannedAt && c.plannedAt.date === today ? c.plannedAt.start : null, pill: rest ? { text: 'Resting until ' + fmtShort(backOn(c, today)), cls: 'plan' } : statusPillInfo(c, status, today, nowHM), season: c.season || null, weather: c.weather || null, proof: !!c.proof, links: c.links || [], sync: c.scheduleSync || null, passedBy: c.passedBy || null, moved: isSnoozed(c, today) ? c.snoozedUntil : null, freq: freqLabel(c), done: doneToday(c, today), steps: c.steps || (c.instructions ? c.instructions.split(' \u2192 ') : []), supplies: c.suppliesList || (c.supplies ? [c.supplies] : []), note: c.notes || null }; };
    const due = dueNow(S.active, today, sync).sort(sorter), own = (c, p) => (c.assignedTo || []).indexOf(p) !== -1;
    const doneList = S.history.filter((h) => isCompletion(h) && h.date === today).map((h) => ({ ...h, chore: S.chores.find((c) => c.id === h.choreId) || null }));
    const moved = S.active.filter((c) => isSnoozed(c, today) && !doneToday(c, today));
    const mineList = due.filter((c) => own(c, who)), others = due.filter((c) => !own(c, who));
    const stats = computeStats(S.active, S.history, who, today, sync), plan = o.fit ? buildSmartPlan(S.active, o.fit, who, today, sync) : null;
    const wk0 = weekStartOf(today, 'mon'), week = Object.fromEntries(people.map((p) => [p, S.history.filter((h) => isCompletion(h) && h.date >= wk0 && byList(h).indexOf(p) !== -1).length]));
    return { today, who, people, mine: mineList.map(row), others: others.map(row), done: doneList, moved: moved.map(row), plan: plan && { rows: plan.tasks.map(row), used: plan.used, minutes: o.fit },
      counts: { late: mineList.filter((c) => st(c) === 'overdue').length, today: mineList.filter((c) => st(c) === 'today').length, done: doneList.length, left: mineList.length }, stats, week, workload: workload(S.active, people, today, sync), rooms: roomHealthData(S.active, today, sync),
      all: S.chores.map(row), rotation: S.rotation, hold: S.hold, people_stats: Object.fromEntries(people.map((p) => [p, personStats(p, S.chores, S.history, today)])) };
  }

  // ---- doing things ----
  // o: {who, when: 'now'|'earlier'|'yesterday', date, note, rating, doneBy, took, confirmDuplicate, via}
  async function done(id, o = {}) {
    const S = await load(), c = S.chores.find((x) => x.id === id); if (!c) return { error: 'missing' };
    const today = d.today(), who = o.who || d.me(), date = o.date || (o.when === 'yesterday' ? addDays(today, -1) : today);
    const own = S.history.filter((h) => h.choreId === id);
    if (date === today && own.some((h) => !h.kind && h.date === today)) return { error: 'already', message: '"' + c.name + '" is already marked done today' };   // a second phone, or a stale date
    const eid = logId(id, date, new Set(own.map((h) => h.id)));
    let next = null;
    if (isFair(S.rotation) && c.rotationEnabled && (c.rotationMembers || []).length > 1) next = nextTurn(c.rotationMembers, loads(S.history, S.chores, c.rotationMembers, addDays(today, -(CFG.fair.weeks * 7 - 1)), today), who);
    const r = completeChore(c, own, { today, who, id: eid, date, doneBy: o.doneBy, rating: o.rating, note: o.note, confirmDuplicate: o.confirmDuplicate, nextAssignee: next });
    if (r.error || r.confirm) return r;
    const entry = { ...r.entry, points: weightOf(c), at: o.when === 'earlier' || date !== today ? null : hhmm(), took: o.took || null, via: o.via || 'user' };
    await writeChore(c, r.chore, [{ op: 'create', kind: 'choreLog', id: eid, data: strip(entry) }]);
    emit('chore.done', { choreId: id, date });
    return { ok: true, chore: r.chore, entry: { ...entry, id: eid }, text: '"' + c.name + '" done' + (date !== today ? ' for ' + date : '') };
  }
  async function undo(entryId) {
    const e = await store.get({ kind: 'choreLog', id: entryId, owner: null }); if (!e || e.deleted) return { error: 'missing' };
    const c = await chore(e.choreId);
    if (!c) { await store.softDelete({ kind: 'choreLog', id: entryId, owner: null }); return { ok: true }; }
    let nw;
    if (e.before) nw = undoCompletion(c, [], e).chore;
    else { const rest = (await store.query('choreLog', [['choreId', '==', e.choreId]])).filter((h) => h.id !== entryId); nw = recalcLastCompleted(c, rest); }
    await writeChore(c, nw, [{ op: 'softDelete', ref: { kind: 'choreLog', id: entryId, owner: null } }]);
    emit('chore.undone', { choreId: e.choreId, date: e.date });
    return { ok: true, chore: nw };
  }
  async function patchChore(id, fn, event) {
    const c = await chore(id); if (!c) return { error: 'missing' };
    const nw = fn(c); if (nw.error) return nw;
    const out = nw.chore || nw; await writeChore(c, out, nw.event ? [{ op: 'create', kind: 'choreLog', id: nw.event.id, data: strip(nw.event) }] : []);
    if (event) event(c, out); return { ok: true, before: c, chore: out, event: nw.event || null, message: nw.message };
  }
  const later = (id, { days, date }) => patchChore(id, (c) => (date ? snoozeToDate(c, date, d.today()) : snoozeChore(c, days, d.today())), (c) => emit('chore.snoozed', { choreId: c.id }));
  const back = (id) => patchChore(id, (c) => unsnoozeChore(c));
  // reason: one of REASONS; assignee: pass to; days: how long it is put off (default 1)
  const cantDo = (id, o) => patchChore(id, (c) => confirmIssue(c, { reason: o.reason, assignee: o.assignee || null, who: o.who || d.me(), today: d.today(), id: 'event-' + now().toString(36) + '-' + id, days: o.days }), (c, out) => { safeEmit('chore.cantDo', { ref: c.id, reason: o.reason }); if (o.assignee) { emit('chore.passed', { choreId: c.id }); safeEmit('chore.assigned', { choreId: c.id, to: o.assignee }); } else emit('chore.snoozed', { choreId: c.id }); void out; });
  const take = (id, who) => patchChore(id, (c) => takeOver(c, who || d.me(), d.today()), (c) => safeEmit('chore.assigned', { choreId: c.id, to: who || d.me() }));
  const decline = (id) => patchChore(id, (c) => declinePass(c));
  const skip = (id) => patchChore(id, (c) => applySkip(c, d.today()), (c) => emit('chore.snoozed', { choreId: c.id }));
  async function plan(minutes, who) { const S = await load(); return buildSmartPlan(S.active, minutes, who || d.me(), d.today(), S.sync); }

  // ---- chores: add, edit, delete, restore, link ----
  async function add(v) {   // v: the form {name, assigned, freqType, n, days, ...rest}; the checks of the live form first
    const S = await load(), bad = validateChoreInput({ days: [], syncBlocks: [], ...v }, S.chores); if (bad) return { error: bad.field, message: bad.msg };
    const { assigned, n, syncProfile, syncBlocks, ...rest } = v;
    const c = normalizeChore({ ...rest, assignedTo: assigned, ...(v.freqType === 'everyNDays' ? { freqDays: Number(n) } : {}), lastCompleted: null, notes: v.notes || null });
    if (syncProfile && syncBlocks && syncBlocks.length) c.scheduleSync = { profile: syncProfile, keyword: syncBlocks };
    const r = await store.create('chores', clean(c), v.id ? { id: v.id } : {}); return { ok: true, id: r.id };
  }
  async function edit(id, fields) { const S = await load(), c = S.chores.find((x) => x.id === id); if (!c) return { error: 'missing' };
    if (fields.name) { const bad = validateChoreInput({ name: fields.name, assigned: fields.assignedTo || c.assignedTo, freqType: fields.freqType || c.freqType, n: fields.freqDays !== undefined ? fields.freqDays : c.freqDays, days: fields.days || c.days || [], syncBlocks: [] }, S.chores, id); if (bad) return { error: bad.field, message: bad.msg }; }
    await writeChore(c, { ...c, ...fields }); return { ok: true }; }
  const remove = async (id) => { await store.softDelete(ref(id)); return { ok: true }; };
  const restore = async (id) => { await store.restore(ref(id)); return { ok: true }; };
  async function link(id, profile, scheduleChoreId, on = true) {
    const c = await chore(id); if (!c) return { error: 'missing' };
    let links = (c.links || []).filter((l) => !(l.profile === profile && l.scheduleChoreId === scheduleChoreId)); if (on) links = [...links, { profile, scheduleChoreId }];
    await writeChore(c, { ...c, links }); return { ok: true };
  }

  const core = { load, board, done, undo, later, back, cantDo, take, decline, skip, plan, add, edit, remove, restore, link, chore, writeChore, patchChore, hh, mine, safeEmit, emit, strip, clean, ref, syncOf, ext, nameOf, d, hhmm, now, kv, store, bus };
  const ext2 = createExt(core), more = createMore(core, ext2.rules), { rules: _r, ...extApi } = ext2;
  return { ...core, ...more, ...extApi };
}
