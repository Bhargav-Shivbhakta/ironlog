// Undo as a snapshot put back: `before` is the diary/recipes/meals the engine saw before a change; this builds the operations that return the store to it.
// Records the change created are soft-deleted, records it deleted are restored, records it edited get their old field values back.
import { plain } from './engine-state.js';
import { fv } from '../../data/store/fieldops.js';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export function revertOps(now, before, kinds = ['diary', 'recipes', 'meals']) {
  const ops = [];
  for (const kind of kinds) {
    const was = new Map((before[kind] || []).map((r) => [r.id, r])), cur = new Map((now[kind] || []).map((r) => [r.id, r]));
    for (const [id, r] of cur) {
      const old = was.get(id);
      if (!old) { ops.push({ op: 'softDelete', ref: { kind, id } }); continue; }
      const a = plain(old), b = plain(r), fields = {};
      for (const k of Object.keys(a)) if (!same(a[k], b[k])) fields[k] = a[k];
      for (const k of Object.keys(b)) if (!(k in a)) fields[k] = fv.del();
      if (Object.keys(fields).length) ops.push({ op: 'update', ref: { kind, id }, fields });
    }
    for (const id of was.keys()) if (!cur.has(id)) ops.push({ op: 'restore', ref: { kind, id } });
  }
  return ops;
}
