// Where a write goes: your own space, the household space, or a circle (a shared list for a buddy or a group). One record = one document.
// Heads, notes and history are kind `lists`; each list item is its own record of kind `listItems` (so a list has no size cap).
// `rec.space` is 'me' | 'household' | 'circle:<cid>'. The store handles the first two; circles go through the hub's circle port (`h.circles()`, data/store/circles.js), given as the port or a function returning it.
import { clean } from './model.js';

export const KIND = 'lists', ITEMS = 'listItems', KINDS = [KIND, ITEMS];
export const kindOf = (rec) => (rec && rec.type === 'item' ? ITEMS : KIND);
export const spaceOwner = (space) => (space === 'household' ? null : undefined);
export const circleOf = (space) => (String(space).startsWith('circle:') ? String(space).slice(7) : null);
export function createIO({ store, circles = null }) {
  const port = () => { try { return typeof circles === 'function' ? circles() : circles; } catch { return null; } };
  const ref = (r) => ({ kind: kindOf(r), id: r.id, owner: spaceOwner(r.space) });
  const cw = (r) => { const p = port(), cid = circleOf(r.space); if (!cid || !p || !p.write) { const e = new Error('Shared lists need a connection.'); e.code = 'unavailable'; throw e; } return cid; };
  const cop = (o) => ({ op: o.op, id: o.rec.id, kind: kindOf(o.rec), data: o.data, fields: o.fields });
  const one = (op) => { const r = op.rec; if (circleOf(r.space)) return port().write(cw(r), [cop(op)]);
    if (op.op === 'create') return store.create(kindOf(r), op.data, { id: r.id, owner: spaceOwner(r.space) }); if (op.op === 'update') return store.update(ref(r), op.fields); if (op.op === 'softDelete') return store.softDelete(ref(r)); if (op.op === 'restore') return store.restore(ref(r)); return store.hardDelete(ref(r)); };
  return {
    // ops: [{op:'create'|'update'|'softDelete'|'restore'|'hardDelete', rec, data?, fields?}]; same-space store ops go in one batch, circle ops in one call per circle
    async run(ops) {
      if (!ops.length) return; const st = ops.filter((o) => !circleOf(o.rec.space)), ci = ops.filter((o) => circleOf(o.rec.space));
      if (st.length === 1) await one(st[0]); else if (st.length) await store.batch(st.map((o) => (o.op === 'create' ? { op: 'create', kind: kindOf(o.rec), id: o.rec.id, owner: spaceOwner(o.rec.space), data: o.data } : o.op === 'update' ? { op: 'update', ref: ref(o.rec), fields: o.fields } : { op: o.op, ref: ref(o.rec) })));
      const by = new Map(); for (const o of ci) { const cid = cw(o.rec); (by.get(cid) || by.set(cid, []).get(cid)).push(cop(o)); } for (const [cid, list] of by) await port().write(cid, list);
    },
    one, clean, port,
    // both kinds, merged: heads and items of one space
    async query(space, where = [], o = {}) {
      const cid = circleOf(space), p = port();
      if (cid) { if (!p || !p.read) return []; return (await Promise.all(KINDS.map((k) => p.read(cid, where, { ...o, kind: k })))).flat(); }
      return (await Promise.all(KINDS.map((k) => store.query(k, where, { ...o, owner: spaceOwner(space) })))).flat();
    },
    watch(space, cb) {
      const cid = circleOf(space), p = port(); if (cid) { if (!p || !p.watch) return () => {}; const offs = KINDS.map((k) => p.watch(cid, cb, { kind: k })); return () => offs.forEach((f) => f && f()); }
      const offs = KINDS.map((k) => store.watch(k, [], cb, { owner: spaceOwner(space) })); return () => offs.forEach((f) => f && f());
    },
  };
}
