// The dev build of the To-Do engine: the memory store, made-up people and tasks, made-up Up next sources and a pretend server. Real data uses the real store (register.js).
import { createStore } from '../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../data/store/memory-backend.js';
import { createTodo } from '../../engines/todo/index.js';
import { addDays } from '../../engines/todo/dates.js';
import { taskSource, portSource } from '../../engines/todo/sources.js';
import { PEOPLE, LISTS, AREAS, TASKS, TEMPLATES, UP, BLOCKS, longen, manyTasks } from './sample.js';

export async function createDevTodo({ bus, today, nowMin, kv, long = false, many = false, empty = false, keys = null, offlineSource = null }) {
  const server = createMemoryServer({}), backend = createMemoryBackend({ server }); let n = 0;
  const store = createStore({ backend, bus, ids: () => 'dev' + ++n + Math.random().toString(36).slice(2, 5) });
  store.plug({ session: () => ({ uid: 'alex', hid: 'home' }), permit: () => false });
  const todo = createTodo({ store, bus, today, nowMin, nowMs: (() => { let last = 0; return () => (last = Math.max(Date.now(), last + 1)); })(), me: 'alex', people: () => PEOPLE, partnerId: () => 'sam', tz: 'UTC', kv, ports: { schedule: { blocks: async () => BLOCKS.map((label) => ({ label })) } } });
  await todo.load(); todo.store = store;
  if (!empty) {
    const day = (o) => (o == null ? null : addDays(today(), o)), made = {}, items = many ? manyTasks(120) : TASKS;
    for (const l of LISTS) await todo.addList(long ? longen(l, 1).slice(0, 38) : l);
    const lid = (name) => (todo.lists().find((l) => l.name.startsWith(long ? longen(name, 1).slice(0, 38) : name)) || {}).id || null;
    for (const [name, area] of AREAS) await todo.setListArea(lid(name), long ? longen(area, 2).slice(0, 30) : area);     // areas above lists (gap 4)
    for (const [i, [title, off, x]] of items.entries()) {
      const r = await todo.addFull({ title: long ? longen(title, i) : title, due: day(off), dueTime: x.dueTime || null, listId: x.list ? lid(x.list) : null, tags: x.tags || [], priority: x.priority || 0, repeat: x.repeat || null, link: x.link || '', notes: x.notes || '',
        subtasks: (x.steps || []).map(([t, d], j) => ({ id: 'st' + j, title: t, done: d })), blockRefs: (x.blocks || []).map((label) => ({ label })), ...(x.done && off < 0 ? { done: true, completedOn: day(off) } : {}), ...(x.from ? { assignees: ['alex'], givenBy: x.from } : {}), ...(x.to ? { assignees: [x.to], givenBy: 'alex' } : {}) }, x.to || x.from ? { household: true } : {});
      const t = todo.tasks().filter((z) => z.title === (long ? longen(title, i) : title)).pop(); if (x.key) made[x.key] = t.id; if (x.after && made[x.after]) await todo.link(t.id, made[x.after]);
      if (x.done && !(off < 0)) { await todo.tick(t.id); if (x.by) { /* ticked by the other person, shown as such */ } }
    }
    for (const [name, list, off, its] of TEMPLATES) { const ids = []; for (const title of its) { await todo.addFull({ title, due: null }); ids.push(todo.tasks().filter((z) => z.title === title).pop().id); } await todo.saveTemplate(name, ids, { listId: lid(list) }); for (const id of ids) await todo.remove(id); void off; }
  }
  const up = (app) => portSource(app, { items: async ({ day }) => { if (offlineSource === app) throw new Error('offline'); const d = day === today() ? 0 : 1; return UP.filter((u) => u.app === app && u.day === d).map((u, i) => ({ ref: app + d + i, title: long ? longen(u.title, i) : u.title, sub: u.sub, min: u.min, until: u.until, act: u.act })); }, act: async () => ({ ok: true, undo: async () => {} }), later: async () => ({ ok: true }), partnerItems: async () => [] });
  const sources = { todo: taskSource(todo, { nameOf: (id) => (PEOPLE.find((p) => p.id === id) || {}).name || id, me: 'alex' }), ...Object.fromEntries(['schedule', 'water', 'diet', 'calendar', 'training'].map((a) => [a, up(a)])) };
  const call = async (name, p) => { await new Promise((r) => setTimeout(r, 30)); const k = keys || {};
    if (name === 'adapters.status') return { ai: !!k.ai, voice: !!k.voice, maps: !!k.maps, storage: !!k.storage, emailin: !!k.emailin, push: !!k.push };
    if (name === 'adapters.ai.breakDown') return { steps: ['Decide the dates', 'Compare options', 'Book it', 'Tell everyone'] };
    if (name === 'adapters.ai.splitDump') return { tasks: p.text.split(/\n|,/).map((s) => ({ title: s.trim() })).filter((x) => x.title) };
    if (name === 'adapters.storage.upload') return { path: 'dev/' + p.name }; if (name === 'adapters.emailin.address') return { address: 'tasks-demo@example.com' };
    if (name === 'push.status') return { enabled: true, vapidPublicKey: 'demo' }; if (name === 'push.schedule' || name === 'push.cancel' || name === 'push.subscribe') return { ok: true, scheduled: (p.reminders || []).length };
    if (name === 'circles.create') return { circleId: 'c1' }; if (name === 'circles.invite') return { code: 'DEMO-4821' }; return {};
  };
  return { engine: todo, store, sources, call, server };
}
