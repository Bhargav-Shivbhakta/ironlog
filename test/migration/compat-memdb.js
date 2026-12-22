'use strict';
// An in-memory stand-in for the compat Firestore SDK the old Hub holds (doc, collection where/orderBy/limit, transaction, batch;
// dotted field paths in update; FieldValue sentinels). Test helper only; no security rules.
const DEL = { __del: true };
const FieldValue = { serverTimestamp: () => '<ts>', delete: () => DEL, increment: (n) => ({ __inc: n }), arrayUnion: (...v) => v, arrayRemove: () => [] };
const copy = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const CMP = { '==': (a, b) => a === b, '>=': (a, b) => a >= b, '<=': (a, b) => a <= b, '>': (a, b) => a > b, '<': (a, b) => a < b, 'array-contains': (a, b) => (a || []).includes(b), in: (a, b) => b.includes(a) };
function memDb(store) {
  const snap = (p) => ({ id: p.split('/').pop(), exists: store.has(p), data: () => copy(store.get(p)) });
  const apply = (cur, d, dotted) => {
    for (const [k, v] of Object.entries(d)) {
      const path = dotted ? k.split('.') : [k], last = path.pop(); let o = cur;
      for (const seg of path) o = o[seg] = o[seg] || {};
      if (v === DEL) delete o[last]; else o[last] = v && v.__inc !== undefined ? (o[last] || 0) + v.__inc : copy(v);
    }
    return cur;
  };
  const set = (p, d, o) => store.set(p, apply(o && o.merge ? copy(store.get(p)) || {} : {}, d, false));
  const update = (p, d) => { if (!store.has(p)) throw new Error('missing ' + p); store.set(p, apply(copy(store.get(p)), d, true)); };
  const writer = (ops) => ({ set: (r, d, o) => ops.push(() => set(r.path, d, o)), update: (r, d) => ops.push(() => update(r.path, d)), delete: (r) => ops.push(() => store.delete(r.path)) });
  const col = (c, where = [], lim = 0) => ({
    where: (k, op, v) => col(c, where.concat([[k, op, v]]), lim), orderBy: () => col(c, where, lim), limit: (n) => col(c, where, n),
    get: async () => {
      let kids = [...store.keys()].filter((k) => k.startsWith(c + '/') && k.split('/').length === c.split('/').length + 1 && where.every(([f, op, v]) => CMP[op]((store.get(k) || {})[f], v)));
      if (lim) kids = kids.slice(0, lim);
      return { size: kids.length, docs: kids.map(snap), forEach: (f) => kids.forEach((k) => f(snap(k))) };
    },
  });
  const doc = (p) => ({ path: p, id: p.split('/').pop(), get: async () => snap(p), set: async (d, o) => set(p, d, o), update: async (d) => update(p, d) });
  return {
    doc, collection: (c) => col(c),
    runTransaction: async (fn) => { const ops = [], out = await fn({ get: async (r) => snap(r.path), ...writer(ops) }); ops.forEach((f) => f()); return out; },
    batch: () => { const ops = []; return { ...writer(ops), commit: async () => ops.forEach((f) => f()) }; },
  };
}
module.exports = { memDb, FieldValue };
