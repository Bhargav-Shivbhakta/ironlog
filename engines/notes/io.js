// Where a write goes: your own space, the household space, or a circle (a shared list for a buddy or a group). One record = one document; everything is kind `lists`.
// `rec.space` is 'me' | 'household' | 'circle:<cid>'. The store handles the first two; circles go through the `circles` port (a store-shaped object the door hands in).
import { clean } from './model.js';

export const KIND = 'lists';
export const spaceOwner = (space) => (space === 'household' ? null : undefined);
export const circleOf = (space) => (String(space).startsWith('circle:') ? String(space).slice(7) : null);
export function createIO({ store, circles = null }) {
  const ref = (r) => ({ kind: KIND, id: r.id, owner: spaceOwner(r.space) });
  const cw = (r) => { const cid = circleOf(r.space); if (!cid || !circles || !circles.write) { const e = new Error('Shared lists need a connection.'); e.code = 'unavailable'; throw e; } return cid; };
  const one = (op) => { const r = op.rec; if (circleOf(r.space)) return circles.write(cw(r), [{ op: op.op, id: r.id, data: op.data, fields: op.fields }]);
    if (op.op === 'create') return store.create(KIND, op.data, { id: r.id, owner: spaceOwner(r.space) }); if (op.op === 'update') return store.update(ref(r), op.fields); if (op.op === 'softDelete') return store.softDelete(ref(r)); if (op.op === 'restore') return store.restore(ref(r)); return store.hardDelete(ref(r)); };
  return {
    // ops: [{op:'create'|'update'|'softDelete'|'restore'|'hardDelete', rec, data?, fields?}]; same-space store ops go in one batch, circle ops in one call per circle
    async run(ops) {
      if (!ops.length) return; const st = ops.filter((o) => !circleOf(o.rec.space)), ci = ops.filter((o) => circleOf(o.rec.space));
      if (st.length === 1) await one(st[0]); else if (st.length) await store.batch(st.map((o) => (o.op === 'create' ? { op: 'create', kind: KIND, id: o.rec.id, owner: spaceOwner(o.rec.space), data: o.data } : o.op === 'update' ? { op: 'update', ref: ref(o.rec), fields: o.fields } : { op: o.op, ref: ref(o.rec) })));
      const by = new Map(); for (const o of ci) { const cid = cw(o.rec); (by.get(cid) || by.set(cid, []).get(cid)).push({ op: o.op, id: o.rec.id, data: o.data, fields: o.fields }); } for (const [cid, list] of by) await circles.write(cid, list);
    },
    one, clean,
    async query(space, where = [], o = {}) { if (circleOf(space)) return circles && circles.read ? circles.read(circleOf(space), where, o) : []; return store.query(KIND, where, { ...o, owner: spaceOwner(space) }); },
    watch(space, cb) { if (circleOf(space)) return circles && circles.watch ? circles.watch(circleOf(space), cb) : () => {}; return store.watch(KIND, [], cb, { owner: spaceOwner(space) }); },
  };
}
