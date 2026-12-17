// The Up next sources that To-Do can make by itself: its own tasks, and the Schedule blocks, Calendar events and Chores it can read straight from the store.
// Every other app (Diet, Training, Water, Grocery, Budget, Skin) hands in its own source through `portSource`; the contract is in features/todo/README.md.
import { toMin, addDays, weekday, isoOf } from './dates.js';

// the task source: needs the engine (tick, later, give back)
export function taskSource(todo, { nameOf = (id) => id, me = null } = {}) {
  const item = (t, day, mine) => ({ k: 'todo:' + t.id, ref: t.id, title: t.title, sub: t.listName || undefined, min: t.dueTime ? toMin(t.dueTime) : null, act: todo.blocker(t.id) ? null : 'tick', from: mine && t.givenBy && t.givenBy !== me ? nameOf(t.givenBy) : undefined, day, blocked: !!todo.blocker(t.id), est: t.est || null });
  return {
    app: 'todo', label: 'To-Do', icon: 'circle-check-big',
    items: ({ day, today }) => todo.tasks().filter((t) => !t.done && t.due === day || (!t.done && day === today && t.due && t.due < today)).map((t) => item({ ...t, listName: todo.listName(t.listId) }, day, true)),
    partnerItems: ({ day, partner }) => todo.partnerTasks().filter((t) => !t.done && !t.deleted && t.due === day && t.dueTime).map((t) => ({ k: 'p:todo:' + t.id, ref: t.id, title: t.title, min: toMin(t.dueTime), act: null })).concat([]).map((x) => ({ ...x, who: partner.name })),
    async act(x) { const r = await todo.tick(x.ref); return r ? { ok: true, undo: r.undo } : { ok: false, message: todo.lastBlocker() ? 'Waiting on "' + todo.lastBlocker().title + '". Finish it first.' : 'That did not work.' }; },
    async later(x, to) { const r = await todo.later(x.ref, to); return r ? { ok: true, undo: r.undo } : { ok: false }; },
  };
}
// schedule blocks of a weekday from `routines` ({weekday} -> blocks[{id,start,end,activity}]) and `blockDone` ({date}_{blockId}); ticking writes blockDone
export function scheduleSource({ store, moveBlock = null }) {
  return {
    app: 'schedule', label: 'Schedule', icon: 'calendar-clock',
    async items({ day, nowMin }) {
      const r = await store.get({ kind: 'routines', id: String(weekday(day)) }).catch(() => null); if (!r || !r.blocks) return [];
      const done = new Set((await store.query('blockDone', [['date', '==', day]]).catch(() => [])).filter((x) => x.done).map((x) => x.blockId));
      return r.blocks.filter((b) => !done.has(b.id) && !b.link).map((b) => ({ k: 'schedule:' + day + ':' + b.id, ref: day + ':' + b.id, title: b.activity || b.title || 'Block', min: toMin(b.start), until: toMin(b.end), act: 'tick', day, blockId: b.id, past: toMin(b.end) < nowMin }));
    },
    async act(x) { const id = x.day + '_' + x.blockId; await store.create('blockDone', { date: x.day, blockId: x.blockId, done: true, source: 'manual', at: isoOf(Date.now()) }, { id }); return { ok: true, undo: () => store.create('blockDone', { date: x.day, blockId: x.blockId, done: false, source: 'manual', at: isoOf(Date.now()) }, { id }) }; },
    ...(moveBlock ? { later: (x, to) => moveBlock({ blockId: x.blockId, date: x.day }, to) } : {}),
  };
}
// events with a time from `events` ({start:{date,time}, end}); repeating events are not expanded here (the Calendar engine does that when it exists)
export function calendarSource({ store }) {
  return {
    app: 'calendar', label: 'Calendar', icon: 'calendar-days',
    async items({ day }) { const rows = await store.query('events', [['start.date', '==', day]]).catch(() => []); return rows.filter((e) => e.start && e.start.time).map((e) => ({ k: 'calendar:' + e.id, ref: e.id, title: e.title, min: toMin(e.start.time), until: e.end && e.end.time ? toMin(e.end.time) : null, act: null, day, place: e.place || null })); },
  };
}
// any other app: it hands in {items(ctx), act?, later?, partnerItems?, available?, open?}; this only fills in the label and icon
export const portSource = (app, port, meta = {}) => ({ app, label: meta.label, icon: meta.icon, ...port });
export { addDays };
