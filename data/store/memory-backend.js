// In-memory stand-in for Firestore with the same backend interface (used in tests and when no emulator runs).
// It models what the Firestore SDK does for us: a device cache that answers first, writes that are accepted
// locally at once and reach the server later, a queue that survives going offline, and live updates between devices.
//
// Backend interface (also implemented by firestore-backend.js):
//   get(path)                       -> {exists, id, path, data, fromCache}
//   query(coll, q, {source})        -> [{id, path, data}]              (cache first; 'server' forces a server read)
//   watch(coll, q, onSnap, onErr)   -> unsubscribe;  onSnap({docs, changes, fromCache})
//        change = {type:'added'|'modified'|'removed', id, path, data, origin:'local'|'server'|'ack'}
//   commit(ops)                     -> {accepted: Promise, acked: Promise}   ops: {op:'set'|'update'|'delete', path, data, merge}
//   online() / setOnline(b) / onOnline(cb) / pendingCount() / stats() / fv
import { applySet, applyUpdate, fv } from './fieldops.js';
import { run, matches, sorter } from './query.js';

const parent = (path) => path.slice(0, path.lastIndexOf('/'));
const idOf = (path) => path.slice(path.lastIndexOf('/') + 1);
const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

export function createMemoryServer({ clock = Date.now } = {}) {
  const docs = new Map(); const devices = new Set(); let last = 0; let failures = [];
  const stamp = () => (last = Math.max(clock(), last + 1));
  const server = {
    docs, stats: { reads: 0, writes: 0 }, devices,
    deny: null,                                   // (op) => error code string to refuse that write, e.g. 'permission-denied'
    failNext(code, times = 1) { failures = Array(times).fill(code); },
    read: (path) => clone(docs.get(path)),
    list: (coll) => [...docs].filter(([p]) => parent(p) === coll).map(([p, d]) => ({ id: idOf(p), path: p, data: clone(d) })),
    commit(ops, from) {
      if (failures.length) { const e = new Error('server unavailable'); e.code = failures.shift(); throw e; }
      for (const o of ops) { const code = server.deny?.(o); if (code) { const e = new Error(`${code}: ${o.path}`); e.code = code; throw e; } }
      const t = stamp(); const ctx = { serverTime: () => t }; const next = new Map();
      for (const o of ops) {                      // all or nothing
        const cur = next.has(o.path) ? next.get(o.path) : docs.get(o.path);
        if (o.op === 'delete') next.set(o.path, null);
        else next.set(o.path, o.op === 'set' ? applySet(cur, o.data, o.merge, ctx) : applyUpdate(cur, o.data, ctx));
      }
      for (const [p, d] of next) { if (d === null) docs.delete(p); else docs.set(p, d); server.stats.writes++; }
      for (const dev of devices) dev._fromServer([...next].map(([p, d]) => [p, clone(d)]), dev === from ? 'ack' : 'server');
    },
  };
  return server;
}

export function createMemoryBackend({ server, clock = Date.now, online = true } = {}) {
  const cache = new Map(); const byColl = new Map(); /* coll -> Map(path -> data): queries read one collection, not the whole cache */ const queue = []; const watchers = new Set(); const onlineCbs = new Set();
  const stats = { reads: 0, writes: 0 }; let isOnline = online; let flushing = false;
  const pending = new Set();                      // paths with local writes not yet acknowledged

  function snapshotFor(w, origin, fromCache, force = false) {
    const docs = inColl(w.coll, w.q);
    const prev = w.last; const changes = [];
    for (const d of docs) {
      const o = prev.get(d.id);
      if (!o) changes.push({ type: 'added', ...d, origin });
      else if (JSON.stringify(o.data) !== JSON.stringify(d.data)) changes.push({ type: 'modified', ...d, origin });
    }
    for (const [id, o] of prev) if (!docs.some((d) => d.id === id)) changes.push({ type: 'removed', ...o, origin });
    w.last = new Map(docs.map((d) => [d.id, d]));
    if (changes.length || w.first || force) deliver(w, docs, changes, fromCache);
  }
  function deliver(w, docs, changes, fromCache) { w.first = false; w.cb({ docs: docs.map((d) => ({ ...d, pending: pending.has(d.path) })), changes, fromCache }); }
  // A write is applied to each listener as Firestore does it: only the changed documents are matched, compared and copied (re-reading the whole window on
  // every write made one new event take 121 ms). A listener with a limit or a cursor, or one still waiting for its first answer, reads its query again.
  function apply(w, paths, origin, fromCache) {
    if (w.first || w.q.limit || w.q.after) return snapshotFor(w, origin, fromCache);
    const m = byColl.get(w.coll), changes = [];
    for (const path of paths) {
      const id = idOf(path), stored = m?.get(path), old = w.last.get(id);
      if (stored !== undefined && matches(stored, w.q.where)) {
        if (old && JSON.stringify(old.data) === JSON.stringify(stored)) continue;
        const d = { id, path, data: clone(stored) }; w.last.set(id, d); changes.push({ type: old ? 'modified' : 'added', ...d, origin });
      } else if (old) { w.last.delete(id); changes.push({ type: 'removed', ...old, origin }); }
    }
    if (changes.length) deliver(w, [...w.last.values()].sort(sorter(w.q.orderBy)), changes, fromCache);
  }
  const notify = (colls, origin) => { for (const w of [...watchers]) { const paths = colls.get(w.coll); if (paths && watchers.has(w)) apply(w, paths, origin, !isOnline); } };

  // one collection's documents, filtered and ordered on the stored data, and only the answer is copied (was: copy every document, then filter)
  function inColl(coll, q) { const m = byColl.get(coll); return m ? run([...m].map(([p, d]) => ({ id: idOf(p), path: p, data: d })), q).map((r) => ({ ...r, data: clone(r.data) })) : []; }
  function cset(p, d) { cache.set(p, d); const c = parent(p); let m = byColl.get(c); if (!m) byColl.set(c, (m = new Map())); m.set(p, d); }
  function cdel(p) { cache.delete(p); const m = byColl.get(parent(p)); if (m) m.delete(p); }
  function cachePut(entries, origin) {
    const colls = new Map();                      // coll -> the paths that changed in it
    for (const [p, d] of entries) { if (d === null) cdel(p); else cset(p, d); const c = parent(p); (colls.get(c) || colls.set(c, new Set()).get(c)).add(p); }
    notify(colls, origin);
  }

  async function flush() {
    if (flushing || !isOnline) return; flushing = true;
    try {
      while (queue.length && isOnline) {
        const item = queue[0];
        try { server.commit(item.ops, dev); }
        catch (e) {
          if (e.code === 'permission-denied' || e.code === 'invalid-argument' || e.code === 'not-found') {   // refused: roll the local copy back
            queue.shift(); for (const o of item.ops) pending.delete(o.path);
            cachePut(item.ops.map((o) => [o.path, server.read(o.path) ?? null]), 'server');
            item.reject(e); continue;
          }
          break;                                   // temporary: keep the queue, try again on retry()/reconnect
        }
        queue.shift(); for (const o of item.ops) if (!queue.some((q) => q.ops.some((x) => x.path === o.path))) pending.delete(o.path);
        item.resolve();
      }
    } finally { flushing = false; }
  }

  const dev = {
    fv, stats: () => ({ ...stats }),
    _fromServer(entries, origin) {                 // live update from the server (own acks and other devices)
      if (!isOnline) return;
      const wanted = entries.filter(([p]) => cache.has(p) || [...watchers].some((w) => w.coll === parent(p)));
      if (origin === 'server') stats.reads += wanted.length;
      // a local write still waiting in the queue stays on top of the server copy
      const behind = queue.slice(origin === 'ack' ? 1 : 0);
      cachePut(wanted.filter(([p]) => !behind.some((q) => q.ops.some((o) => o.path === p))), origin);
    },
    online: () => isOnline,
    onOnline: (cb) => { onlineCbs.add(cb); return () => onlineCbs.delete(cb); },
    pendingCount: () => queue.length,
    async setOnline(b) {
      if (b === isOnline) return; isOnline = b;
      if (b) { await flush(); for (const w of [...watchers]) await resync(w); }
      for (const cb of onlineCbs) cb(b);
    },
    retry: flush,

    async get(path, { source = 'cache' } = {}) {
      if (source === 'server' && isOnline) { const d = server.read(path); stats.reads++; if (d) cset(path, d); return { exists: !!d, id: idOf(path), path, data: clone(d), fromCache: false }; }
      if (cache.has(path)) return { exists: true, id: idOf(path), path, data: clone(cache.get(path)), fromCache: true };
      if (!isOnline) return { exists: false, id: idOf(path), path, data: undefined, fromCache: true };
      const d = server.read(path); stats.reads++;
      if (d) cset(path, d);
      return { exists: !!d, id: idOf(path), path, data: clone(d), fromCache: false };
    },
    async query(coll, q = {}, { source = 'cache' } = {}) {
      if (source === 'server' && isOnline) { const rows = run(server.list(coll), q); stats.reads += Math.max(1, rows.length); for (const r of rows) cset(r.path, clone(r.data)); return rows; }
      return inColl(coll, q);
    },
    watch(coll, q, cb) {
      const w = { coll, q: q || {}, cb, last: new Map(), first: true }; watchers.add(w);
      queueMicrotask(async () => { if (!watchers.has(w)) return; snapshotFor(w, 'server', true); if (isOnline) await resync(w); });
      return () => watchers.delete(w);
    },
    watchDoc(path, cb) {
      return dev.watch(parent(path), {}, (snap) => { const d = snap.docs.find((x) => x.id === idOf(path)); cb({ exists: !!d, id: idOf(path), path, data: d?.data, fromCache: snap.fromCache }); });
    },
    commit(ops) {
      for (const o of ops) if (o.data && JSON.stringify(o.data).length > 1_000_000) throw new Error('document too large');
      const ctx = { serverTime: () => clock() }; const entries = [];
      for (const o of ops) {                       // apply locally at once
        const cur = entries.find(([p]) => p === o.path)?.[1] ?? cache.get(o.path);
        if (o.op === 'delete') entries.push([o.path, null]);
        else entries.push([o.path, o.op === 'set' ? applySet(cur, o.data, o.merge, ctx) : applyUpdate(cur, o.data, ctx)]);
        pending.add(o.path); stats.writes++;
      }
      cachePut(entries, 'local');
      let resolve, reject; const acked = new Promise((a, b) => { resolve = a; reject = b; }); acked.catch(() => {});
      queue.push({ ops: clone(ops), resolve, reject });
      queueMicrotask(flush);
      return { accepted: Promise.resolve(), acked };
    },
  };

  async function resync(w) {                       // after reconnect: pull what the server has for this query
    const rows = run(server.list(w.coll), w.q); stats.reads += Math.max(1, rows.length);
    const gone = [...w.last.values()].filter((o) => !rows.some((r) => r.id === o.id) && !pending.has(o.path));
    cachePut([...rows.filter((r) => !pending.has(r.path)).map((r) => [r.path, r.data]), ...gone.map((g) => [g.path, null])], 'server');
    snapshotFor(w, 'server', false, true);
  }
  server.devices.add(dev);
  return dev;
}
