// A small unit of change with its own Undo: every write remembers how to put the old record back (rule: Undo on every action, grocery-ten M5).
const RESERVED = ['id', 'owner', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt', 'lastChangeId', 'deleted', 'v'];
export const strip = (r) => Object.fromEntries(Object.entries(r).filter(([k]) => !RESERVED.includes(k)));
// the Grocery settings are the household's (DATA-MODEL 3.3), every other kind here is a household kind already
const own = (kind) => (kind === 'settings' ? { owner: null } : {});
export function createJournal(store, keep = 40) {
  const stack = [];
  function tx(label) {
    const inv = [];
    const t = {
      // set (merge) a record; undo puts the old one back, or removes the new one
      async put(kind, id, data) {
        data = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined));
        const prev = await store.get({ kind, id, ...own(kind) }); await store.create(kind, data, { id, ...own(kind) });
        inv.push(() => (prev && !prev.deleted ? store.create(kind, { ...strip(prev), ...Object.fromEntries(Object.keys(data).filter((k) => !(k in prev)).map((k) => [k, null])) }, { id, ...own(kind) }) : store.softDelete({ kind, id, ...own(kind) })));
      },
      // change onHand by a number; undo changes it back
      async inc(kind, id, field, n) { if (!n) return; if (!(await store.get({ kind, id }))) await store.create(kind, { [field]: 0 }, { id }); await store.increment({ kind, id }, field, n); inv.push(() => store.increment({ kind, id }, field, -n)); },
      async del(kind, id) { const prev = await store.get({ kind, id }); if (!prev || prev.deleted) return; await store.softDelete({ kind, id }); inv.push(() => store.restore({ kind, id })); },
      done(msg, extra = {}) { const entry = { label, msg, undo: async () => { for (const f of inv.slice().reverse()) await f(); } }; stack.push(entry); if (stack.length > keep) stack.shift(); return { msg, canUndo: true, ...extra, undo: entry.undo }; },
    };
    return t;
  }
  // several actions as one Undo
  const group = async (label, fn) => { const m = stack.length, r = await fn(); const inner = stack.slice(m).map((e) => e.undo), n = inner.length; const undo = async () => { for (const f of inner.slice().reverse()) await f(); }; stack.splice(m, n, { label, msg: label, undo }); return { ...r, undo }; };
  return { tx, group, canUndo: () => stack.length > 0, async undo() { const e = stack.pop(); if (!e) return null; await e.undo(); return e.msg; }, size: () => stack.length };
}
