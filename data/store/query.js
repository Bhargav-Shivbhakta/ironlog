import { getPath } from './fieldops.js';
// Query = { where: [[field, op, value]], orderBy: [[field, 'asc'|'desc']], limit, after }
// the query a store read sends: the caller's filters plus "not deleted" unless o.includeDeleted (store.js and circles.js share it)
export const toQuery = (where, o) => ({ where: o.includeDeleted ? where : [...(where || []), ['deleted', '==', false]], orderBy: o.orderBy, limit: o.limit, after: o.after });
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
// primitives compare directly; only objects and arrays pay for JSON.stringify (every query carries ['deleted','==',false], so this ran once per document per query)
const prim = (a, b) => a === null || b === null || typeof a !== 'object' || typeof b !== 'object';
const ops = {
  '==': (a, b) => (prim(a, b) ? a === b : JSON.stringify(a) === JSON.stringify(b)), '!=': (a, b) => (prim(a, b) ? a !== b : JSON.stringify(a) !== JSON.stringify(b)),
  '>': (a, b) => a != null && a > b, '>=': (a, b) => a != null && a >= b, '<': (a, b) => a != null && a < b, '<=': (a, b) => a != null && a <= b,
  in: (a, b) => b.some((x) => JSON.stringify(x) === JSON.stringify(a)), 'array-contains': (a, b) => Array.isArray(a) && a.some((x) => JSON.stringify(x) === JSON.stringify(b)),
};
export function matches(doc, where = []) {
  return where.every(([f, op, v]) => { const fn = ops[op]; if (!fn) throw new Error(`unsupported operator ${op}`); return fn(getPath(doc, f), v); });
}
// the result order: the orderBy fields, then the id (so paging by cursor is stable)
export const sorter = (order = []) => (a, b) => { for (const [f, dir] of order) { const c = cmp(getPath(a.data, f), getPath(b.data, f)); if (c) return dir === 'desc' ? -c : c; } return cmp(a.id, b.id); };
// docs: [{id, data}] -> filtered, ordered, limited (id breaks ties so paging by cursor is stable)
export function run(docs, q = {}) {
  let out = docs.filter((d) => matches(d.data, q.where));
  out.sort(sorter(q.orderBy));
  if (q.after) { const i = out.findIndex((d) => d.id === q.after); if (i >= 0) out = out.slice(i + 1); }
  return q.limit ? out.slice(0, q.limit) : out;
}
