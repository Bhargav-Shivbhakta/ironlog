// Edit history with bulk undo (rating gap 8): the last 50 changes to transactions (added, changed, deleted), newest first, kept in one
// owner-only settings record (settings/budgetLog). "Undo back to here" undoes every change from the newest down to the one picked, and is
// itself undone in one step (each step is replayed forward). `ops` = {remove(scope,id), restore(scope,id), update(scope,id,rec)}.
export const MAX = 50;
// one entry: {id, at, kind: 'add'|'edit'|'delete', scope, tx, label, before?, after?}
export const push = (list, e) => [e, ...(list || []).filter((x) => x.id !== e.id)].slice(0, MAX);
async function back(e, ops) { if (e.kind === 'add') await ops.remove(e.scope, e.tx); else if (e.kind === 'delete') await ops.restore(e.scope, e.tx); else await ops.update(e.scope, e.tx, e.before); }
async function forward(e, ops) { if (e.kind === 'add') await ops.restore(e.scope, e.tx); else if (e.kind === 'delete') await ops.remove(e.scope, e.tx); else await ops.update(e.scope, e.tx, e.after); }
// undo `list` from the newest down to entry `id` (inclusive) -> {done: [entries undone, newest first], list (what is left), redo()}
export async function undoTo(list, id, ops) {
  const i = (list || []).findIndex((x) => x.id === id); if (i < 0) return { done: [], list: list || [], redo: async () => {} };
  const done = list.slice(0, i + 1); for (const e of done) await back(e, ops);
  return { done, list: list.slice(i + 1), redo: async () => { for (const e of [...done].reverse()) await forward(e, ops); } };
}
