// What To-Do provides (contract.js PROVIDES.todo): make and close tasks for other apps, find the ones an app made, and tasks as Schedule blocks see them.
export function createTodoAdapter(h) {
  const T = () => h.engine('todo');
  const find = async (app, ref) => (await T()).tasks().find((t) => !t.deleted && t.from && t.from.app === app && t.from.ref === ref) || null;
  return {
    // {title, items: [string], tag, due, dueTime, from: {app, ref}} -> {id, undo}. The same app and ref twice makes one task.
    async add({ title, items = [], tag = '', due = null, dueTime = null, from = null, household = false, notes = '', priority = 0, assignees = [], est = 0, blockRefs = [] }) {
      const t = await T(); if (from) { const old = await find(from.app, from.ref); if (old) return { id: old.id, existed: true, undo: async () => {} }; }
      const r = await t.addFull({ title, due, dueTime, ...(notes ? { notes } : {}), ...(priority ? { priority } : {}), ...(assignees.length ? { assignees } : {}), ...(est ? { est } : {}), ...(blockRefs.length ? { blockRefs } : {}), tags: tag ? [tag] : [], subtasks: items.map((x, i) => ({ id: 's' + i, title: x, done: false })), ...(from ? { from } : {}) }, { household });
      if (!r) throw new Error('Task not added'); const made = r.ids && r.ids[0]; return { id: made, undo: r.undo };
    },
    // Clock's focus session counted against a task: its focus minutes go up by `min`
    async focusMinutes(id, min) { return (await T()).focusMinutes(id, min); },       // the engine's own: {ok, total, undo?}; one Undo, no event (Clock sent its own)
    async remove(id) { const r = await (await T()).remove(id); return { ok: !!r, undo: r && r.undo }; },
    // one task for an edit form, and the edit itself (name, day, time, minutes, priority, notes): a day change goes through To-Do's move, so its own rules run; one Undo takes back both
    async get(id) { const t = (await T()).byId(id); return t && !t.deleted ? { id: t.id, title: t.title, due: t.due || null, dueTime: t.dueTime || null, est: t.est || 0, priority: t.priority || 0, notes: t.notes || '', done: !!t.done } : null; },
    async edit(id, { title, due, dueTime, est, priority, notes } = {}) {
      const t = await T(), cur = t.byId(id); if (!cur || cur.deleted || (title !== undefined && !String(title).trim())) return { ok: false };
      const undos = [], f = {}; if (title !== undefined && title.trim() !== cur.title) f.title = title.trim(); if (est !== undefined && est !== (cur.est || 0)) f.est = est; if (priority !== undefined && priority !== (cur.priority || 0)) f.priority = priority; if (notes !== undefined && notes !== (cur.notes || '')) f.notes = notes; if (dueTime !== undefined && (dueTime || null) !== (cur.dueTime || null)) f.dueTime = dueTime || null;
      if (due !== undefined && (due || null) !== (cur.due || null)) { const r = await t.move(id, due, dueTime); if (!r) return { ok: false }; undos.push(r.undo); delete f.dueTime; }
      if (Object.keys(f).length) { const r = await t.update(id, f); if (!r) return { ok: false }; undos.push(r.undo); }
      return { ok: true, undo: async () => { for (const u of undos.reverse()) await u(); } };
    },
    find,
    async tick(id, done = true) { const t = await T(), cur = t.byId(id); if (!cur) return { ok: false }; if (!!cur.done === !!done) return { ok: true, same: true }; const r = await t.tick(id); return { ok: !!r, undo: r && r.undo }; },
    // tasks with a time on a day (Schedule draws them as blocks) and the ones tied to a block (AUT-005 / AUT-007)
    async timed(date) { return (await T()).tasks().filter((t) => !t.done && t.due === date && t.dueTime).map((t) => ({ id: t.id, title: t.title, start: t.dueTime, minutes: t.est || 30 })); },
    async forBlock(date, blockId) { return (await T()).tasks().filter((t) => (t.blockRefs || []).some((b) => b.blockId === blockId) && (!t.due || t.due <= date)).map((t) => ({ id: t.id, title: t.title, done: !!t.done })); },
    async list() { return (await T()).tasks().filter((t) => !t.deleted); },
    async fit() { return (await T()).fitProposal(); },
    async unplaced() { return (await T()).tasks().filter((t) => !t.done && !(t.blockRefs || []).length && !t.dueTime && t.est).map((t) => ({ id: t.id, title: t.title, minutes: t.est })); },
    async openToday() { const t = await T(); return t.todayOpen().map((x) => ({ id: x.id, title: x.title, from: x.from || null })); },
  };
}
