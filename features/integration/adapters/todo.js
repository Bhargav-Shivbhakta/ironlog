// What To-Do provides (contract.js PROVIDES.todo): make and close tasks for other apps, find the ones an app made, and tasks as Schedule blocks see them.
export function createTodoAdapter(h) {
  const T = () => h.engine('todo');
  const find = async (app, ref) => (await T()).tasks().find((t) => !t.deleted && t.from && t.from.app === app && t.from.ref === ref) || null;
  return {
    // {title, items: [string], tag, due, dueTime, from: {app, ref}} -> {id, undo}. The same app and ref twice makes one task.
    async add({ title, items = [], tag = '', due = null, dueTime = null, from = null, household = false, notes = '' }) {
      const t = await T(); if (from) { const old = await find(from.app, from.ref); if (old) return { id: old.id, existed: true, undo: async () => {} }; }
      const r = await t.addFull({ title, due, dueTime, ...(notes ? { notes } : {}), tags: tag ? [tag] : [], subtasks: items.map((x, i) => ({ id: 's' + i, title: x, done: false })), ...(from ? { from } : {}) }, { household });
      if (!r) throw new Error('Task not added'); const made = r.ids && r.ids[0]; return { id: made, undo: r.undo };
    },
    // Clock's focus session counted against a task: its focus minutes go up by `min`
    async focusMinutes(id, min) { const t = await T(), cur = t.byId(id), m = Math.round(+min); if (!cur || !(m > 0)) return { ok: false }; const r = await t.update(id, { focusMin: (cur.focusMin || 0) + m }, 'Focus time added'); return { ok: !!r, total: (t.byId(id) || cur).focusMin || 0 }; },
    async remove(id) { const r = await (await T()).remove(id); return { ok: !!r }; },
    find,
    async tick(id, done = true) { const t = await T(), cur = t.byId(id); if (!cur) return { ok: false }; if (!!cur.done === !!done) return { ok: true, same: true }; const r = await t.tick(id); return { ok: !!r, undo: r && r.undo }; },
    // tasks with a time on a day (Schedule draws them as blocks) and the ones tied to a block (AUT-005 / AUT-007)
    async timed(date) { return (await T()).tasks().filter((t) => !t.done && t.due === date && t.dueTime).map((t) => ({ id: t.id, title: t.title, start: t.dueTime, minutes: t.est || 30 })); },
    async forBlock(date, blockId) { return (await T()).tasks().filter((t) => (t.blockRefs || []).some((b) => b.blockId === blockId)).map((t) => ({ id: t.id, title: t.title, done: !!t.done })); },
    async list() { return (await T()).tasks().filter((t) => !t.deleted); },
    async fit() { return (await T()).fitProposal(); },
    async unplaced() { return (await T()).tasks().filter((t) => !t.done && !(t.blockRefs || []).length && t.est).map((t) => ({ id: t.id, title: t.title, minutes: t.est })); },
    async openToday() { const t = await T(); return t.todayOpen().map((x) => ({ id: x.id, title: x.title, from: x.from || null })); },
  };
}
