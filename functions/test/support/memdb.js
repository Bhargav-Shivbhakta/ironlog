'use strict';
// In-memory stand-in for the Firestore Admin SDK subset the functions use. The Firestore emulator can't be downloaded in this
// workspace (storage.googleapis.com blocked), so unit tests run on this fake. Same call shapes as firebase-admin:
//   db.doc(path) / db.collection(path).doc(id) -> {get,set,create,update,delete,collection,listCollections}; collection.listDocuments()
//   db.collection(path).where().orderBy().limit().get(), .add(); db.runTransaction(fn); db.batch(); db.recursiveDelete(ref)
// Semantics kept: create() fails if the doc exists; update() fails if missing; dotted keys in update() ("a.b"); transactions
// are serialised (JS is single-threaded, so reads+writes inside one tx callback are atomic).
const clone = (o) => (o === undefined ? undefined : JSON.parse(JSON.stringify(o)));
class Snap {
  constructor(ref, data) { this.ref = ref; this.id = ref.id; this.exists = data !== undefined; this._d = data; }
  data() { return clone(this._d); }
  get(f) { return f.split('.').reduce((o, k) => (o == null ? undefined : o[k]), this._d); }
}
function setPath(obj, path, val) {
  const ks = path.split('.'); let o = obj;
  for (let i = 0; i < ks.length - 1; i++) { if (typeof o[ks[i]] !== 'object' || o[ks[i]] === null) o[ks[i]] = {}; o = o[ks[i]]; }
  if (val && val.__delete) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = clone(val);
}
const deepMerge = (a, b) => { for (const [k, v] of Object.entries(b)) { if (v && v.__delete) delete a[k]; else if (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object') deepMerge(a[k], v); else a[k] = clone(v); } return a; };
const DELETE = { __delete: true };
class Doc {
  constructor(db, path) { this.db = db; this.path = path; this.id = path.split('/').pop(); this.parent = new Col(db, path.split('/').slice(0, -1).join('/')); }
  async get() { return new Snap(this, this.db.store.has(this.path) ? clone(this.db.store.get(this.path)) : undefined); }
  async set(data, opts) { this.db._set(this.path, data, opts); }
  async create(data) { if (this.db.store.has(this.path)) { const e = new Error('ALREADY_EXISTS'); e.code = 6; throw e; } this.db._set(this.path, data); }
  async update(data) { this.db._update(this.path, data); }
  async delete() { this.db.store.delete(this.path); }
  collection(name) { return new Col(this.db, `${this.path}/${name}`); }
  async listCollections() { const p = `${this.path}/`; const s = new Set(); for (const k of this.db.store.keys()) if (k.startsWith(p)) s.add(k.slice(p.length).split('/')[0]); return [...s].map((n) => this.collection(n)); }
}
class Query {
  constructor(db, path, filters = [], lim = null, order = null, group = null) { this._group = group; this.db = db; this.path = path; this.filters = filters; this.lim = lim; this.order = order; }
  where(f, op, v) { return new Query(this.db, this.path, [...this.filters, [f, op, v]], this.lim, this.order, this._group); }
  orderBy(f, dir = 'asc') { return new Query(this.db, this.path, this.filters, this.lim, [f, dir], this._group); }
  limit(n) { return new Query(this.db, this.path, this.filters, n, this.order, this._group); }
  async get() {
    const depth = this.path.split('/').length + 1; const out = [];
    for (const [k, v] of this.db.store) {
      if (this._group) { const sg = k.split('/'); if (sg.length % 2 !== 0 || sg[sg.length - 2] !== this._group) continue; } else
      if (!k.startsWith(`${this.path}/`) || k.split('/').length !== depth) continue;
      const snap = new Snap(new Doc(this.db, k), clone(v));
      if (this.filters.every(([f, op, val]) => cmp(snap.get(f), op, val))) out.push(snap);
    }
    if (this.order) { const [f, d] = this.order; out.sort((a, b) => ((a.get(f) > b.get(f)) - (a.get(f) < b.get(f))) * (d === 'desc' ? -1 : 1)); }
    const docs = this.lim ? out.slice(0, this.lim) : out;
    return { docs, empty: docs.length === 0, size: docs.length, forEach: (fn) => docs.forEach(fn) };
  }
}
const cmp = (a, op, b) => (op === '==' ? a === b : op === '<=' ? a !== undefined && a <= b : op === '>=' ? a !== undefined && a >= b : op === '<' ? a !== undefined && a < b : op === '>' ? a !== undefined && a > b : op === 'in' ? b.includes(a) : op === '!=' ? a !== b : op === 'array-contains' ? Array.isArray(a) && a.includes(b) : false);
class Col extends Query {
  constructor(db, path) { super(db, path); this.id = path.split('/').pop(); }
  doc(id) { return new Doc(this.db, `${this.path}/${id || this.db._autoId()}`); }
  async add(data) { const d = this.doc(); await d.create(data); return d; }
  // as firebase-admin: every document id in this collection, ALSO the "missing" ones (no fields) that only hold subcollections
  async listDocuments() { const p = `${this.path}/`; const s = new Set(); for (const k of this.db.store.keys()) if (k.startsWith(p)) s.add(k.slice(p.length).split('/')[0]); return [...s].map((id) => this.doc(id)); }
}
class MemDb {
  constructor() { this.store = new Map(); this.n = 0; this.failNextWrites = 0; }
  _autoId() { return `auto${++this.n}`; }
  doc(path) { return new Doc(this, path); }
  collection(path) { return new Col(this, path); }
  collectionGroup(name) { const q = new Query(this, ''); q._group = name; return q; }
  _chk() { if (this.failNextWrites > 0) { this.failNextWrites--; const e = new Error('UNAVAILABLE'); e.code = 14; throw e; } }
  _set(path, data, opts) { this._chk(); this.store.set(path, opts && opts.merge ? deepMerge(clone(this.store.get(path) || {}), data) : clone(data)); }
  _update(path, data) {
    this._chk(); if (!this.store.has(path)) { const e = new Error('NOT_FOUND'); e.code = 5; throw e; }
    const cur = clone(this.store.get(path)); for (const [k, v] of Object.entries(data)) setPath(cur, k, v); this.store.set(path, cur);
  }
  async runTransaction(fn) { // serialised like Firestore's retry-on-contention outcome: one transaction at a time
    const prev = this._tx || Promise.resolve(); let done; this._tx = new Promise((r) => { done = r; }); await prev.catch(() => {});
    try { return await this._runTx(fn); } finally { done(); }
  }
  async _runTx(fn) {
    const writes = [];
    const tx = {
      get: (r) => (r.get ? r.get() : r.get()),
      set: (r, d, o) => { writes.push(() => r.set(d, o)); }, create: (r, d) => { writes.push(() => r.create(d)); },
      update: (r, d) => { writes.push(() => r.update(d)); }, delete: (r) => { writes.push(() => r.delete()); },
    };
    const res = await fn(tx); for (const w of writes) await w(); return res;
  }
  batch() { const ops = []; const b = { set: (r, d, o) => { ops.push(() => r.set(d, o)); return b; }, update: (r, d) => { ops.push(() => r.update(d)); return b; }, delete: (r) => { ops.push(() => r.delete()); return b; }, commit: async () => { for (const o of ops) await o(); } }; return b; }
  async recursiveDelete(ref) { const p = ref.path; for (const k of [...this.store.keys()]) if (k === p || k.startsWith(`${p}/`)) this.store.delete(k); }
  // test helpers
  seed(path, data) { this.store.set(path, clone(data)); }
  read(path) { return clone(this.store.get(path)); }
  paths(prefix) { return [...this.store.keys()].filter((k) => k.startsWith(prefix)); }
}
module.exports = { MemDb, DELETE };
