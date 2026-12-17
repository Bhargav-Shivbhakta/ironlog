// Field values and write semantics shared by every backend (the in-memory fake and the Firestore adapter map to these).
// Sentinels are plain objects so the store never imports the Firestore SDK (A-11).
export const fv = {
  serverTime: () => ({ __fv: 'serverTime' }),
  increment: (n) => ({ __fv: 'increment', n }),
  arrayUnion: (...items) => ({ __fv: 'arrayUnion', items }),
  arrayRemove: (...items) => ({ __fv: 'arrayRemove', items }),
  del: () => ({ __fv: 'delete' }),
};
export const isFv = (v) => v && typeof v === 'object' && typeof v.__fv === 'string';
const isPlain = (v) => v && typeof v === 'object' && !Array.isArray(v) && !isFv(v);
const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function resolve(old, v, ctx) {
  switch (v.__fv) {
    case 'serverTime': return ctx.serverTime();
    case 'increment': return (typeof old === 'number' ? old : 0) + v.n;
    case 'arrayUnion': { const a = Array.isArray(old) ? [...old] : []; for (const i of v.items) if (!a.some((x) => same(x, i))) a.push(clone(i)); return a; }
    case 'arrayRemove': return (Array.isArray(old) ? old : []).filter((x) => !v.items.some((i) => same(x, i)));
    default: throw new Error(`unknown field value ${v.__fv}`);
  }
}
function put(target, key, value, ctx, merge) {
  if (isFv(value)) { if (value.__fv === 'delete') delete target[key]; else target[key] = resolve(target[key], value, ctx); }
  else if (merge && isPlain(value)) { if (!isPlain(target[key])) target[key] = {}; for (const [k, v] of Object.entries(value)) put(target[key], k, v, ctx, true); }
  else target[key] = isPlain(value) ? build(value, ctx) : clone(value);
}
function build(obj, ctx) { const o = {}; for (const [k, v] of Object.entries(obj)) put(o, k, v, ctx, false); return o; }

// set(data) replaces; set(data, {merge:true}) merges maps field by field (arrays and scalars are replaced).
export function applySet(existing, data, merge, ctx) {
  if (!merge) return build(data, ctx);
  const doc = clone(existing) || {};
  for (const [k, v] of Object.entries(data)) put(doc, k, v, ctx, true);
  return doc;
}
// update({'a.b': 1, c: 2}): dotted keys address nested fields; the document must exist.
export function applyUpdate(existing, fields, ctx) {
  if (!existing) { const e = new Error('no document to update'); e.code = 'not-found'; throw e; }
  const doc = clone(existing);
  for (const [path, v] of Object.entries(fields)) {
    const parts = path.split('.'); let t = doc;
    for (const p of parts.slice(0, -1)) { if (!isPlain(t[p])) t[p] = {}; t = t[p]; }
    put(t, parts.at(-1), v, ctx, false);
  }
  return doc;
}
export const getPath = (doc, path) => path.split('.').reduce((o, p) => (o == null ? undefined : o[p]), doc);
