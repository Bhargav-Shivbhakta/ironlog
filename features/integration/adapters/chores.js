// What Chores provides (contract.js PROVIDES.chores): what is due, ticking, and the link from a chore to a Schedule block.
// A chore keeps the block it belongs to in `blockId` (the engine's old `links` pointed at the old Schedule's chore list, so a new field carries the new link).
import { weekday } from '../../../engines/time/civil.js';
import { normalizeChore } from '../../../engines/chores/infer.js';
import { quick } from './offline.js';

export function createChoresAdapter(h) {
  const C = () => h.engine('chores');
  const dueOn = async (date) => { const c = await C(), b = await c.board(h.me()); return [...b.mine, ...(b.others || [])].filter((x) => x.nd <= date || x.status === 'today' || x.status === 'overdue'); };
  return {
    // chores due on or before `date`, mine and the others', not done
    async due(date) { const c = await C(), s = await c.load(), by = Object.fromEntries(s.chores.map((x) => [x.id, x])); return (await dueOn(date || h.today())).filter((x) => !x.done).map((x) => ({ id: x.id, title: x.name, time: x.dueTime, who: x.who, late: x.daysLate || 0, minutes: x.minutes, blockId: (by[x.id] || {}).blockId || null })); },
    async forBlock(date, blockId) { const c = await C(), s = await c.load(), due = new Set((await dueOn(date)).map((x) => x.id)), done = new Set(s.history.filter((x) => x.date === date && x.choreId && !x.kind).map((x) => x.choreId)); return s.chores.filter((x) => x.blockId === blockId && (due.has(x.id) || done.has(x.id))).map((x) => ({ id: x.id, title: x.name, done: done.has(x.id) })); },
    async tick(id, done = true) { const c = await C(); if (done) { const r = await c.done(id, { who: h.me() }); return { ok: !!(r && r.ok), undo: r && r.ok ? () => c.undo(r.entry.id) : undefined }; } const s = await c.load(), e = s.history.filter((x) => x.choreId === id && x.date === h.today()).pop(); if (!e) return { ok: false }; await c.undo(e.id); return { ok: true }; },
    // a chore added from a Schedule day: it repeats on that weekday, is mine, and sits in the block it was put in
    async add({ title, date, blockId = '' }) { const c = await C(), r = await c.add({ name: title, assigned: [h.me()], freqType: 'specificDays', days: [weekday(date || h.today())] }); if (!r || !r.ok) throw new Error((r && r.message) || 'Chore not added'); if (blockId) await c.store.update({ kind: 'chores', id: r.id, owner: null }, { blockId }); return { id: r.id }; },
    async remove(id) { return (await C()).remove(id); },
    async linkToBlock(id, blockId) { const c = await C(); await c.store.update({ kind: 'chores', id, owner: null }, { blockId: blockId || null }); return { ok: true }; },
    async isDone(id, date) { const s = await (await C()).load(); return s.history.some((x) => x.choreId === id && x.date === (date || h.today())); },
    // for Schedule's agenda (AUT-022): what falls on each day
    async agenda(from, to) { return (await C()).day.agenda(from, to); },
    // Schedule's agenda source (AUT-022): chores that have a time, drawn in the day
    async sourceItems(date) { return (await this.due(date)).filter((x) => x.time).map((x) => ({ id: x.id, title: x.title, start: x.time, end: undefined })); },
    // To-Do's Up next source: what is due, ticked in one tap
    async upNext({ day }) { return (await this.due(day)).map((x) => ({ ref: x.id, title: x.title, sub: x.late ? x.late + ' days late' : 'Chore', min: x.time ? +x.time.slice(0, 2) * 60 + +x.time.slice(3) : 1020, act: 'tick' })); },
    // other apps' screens wait on this one, so it answers offline from the local cache
    async list() { const c = await C(); return quick(async () => (await c.load()).chores, async () => (await c.store.query('chores', [], { source: 'cache' })).filter((x) => !x.deleted).map(normalizeChore), { online: c.store.online ? c.store.online() : true }); },
    async lowSupplies() { const s = await (await C()).load(); return s.chores.filter((x) => (x.suppliesList || []).length).length; },
  };
}
