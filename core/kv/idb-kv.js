// Device key-value store on IndexedDB: the same four methods as data/sync/kv.js (get, set, del, keys), values stored as JSON
// so both stores behave alike. If IndexedDB is missing or refuses to open (private mode, blocked), it falls back to memory
// and says so in `degraded`, so the shell still runs and can tell the person their layout will not be kept.
import { memoryKv } from '../../data/sync/kv.js';

const req = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });

export function idbKv({ name = 'home-hub-device', storeName = 'kv', idb = globalThis.indexedDB } = {}) {
  let dbp = null, fallback = null;
  const api = { degraded: false };
  const open = () => dbp || (dbp = new Promise((ok, no) => {
    if (!idb) return no(new Error('no indexedDB'));
    const r = idb.open(name, 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(storeName)) r.result.createObjectStore(storeName); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
    r.onblocked = () => no(new Error('indexedDB blocked'));
  }));
  async function run(mode, fn) {
    if (fallback) return null;
    try { const db = await open(); const t = db.transaction(storeName, mode); const out = fn(t.objectStore(storeName)); await new Promise((ok, no) => { t.oncomplete = ok; t.onerror = () => no(t.error); t.onabort = () => no(t.error); }); return out; }
    catch (e) { fallback = memoryKv(); api.degraded = true; return null; }
  }
  Object.assign(api, {
    async get(k) { let r = null; await run('readonly', (s) => { r = req(s.get(k)); }); if (fallback) return fallback.get(k); const v = await r; return v === undefined ? undefined : JSON.parse(v); },
    async set(k, v) { const s = JSON.stringify(v); await run('readwrite', (st) => { st.put(s, k); }); if (fallback) return fallback.set(k, v); },
    async del(k) { await run('readwrite', (st) => { st.delete(k); }); if (fallback) return fallback.del(k); },
    async keys(prefix = '') { let r = null; await run('readonly', (s) => { r = req(s.getAllKeys()); }); if (fallback) return fallback.keys(prefix); return (await r).filter((k) => String(k).startsWith(prefix)); },
    close() { dbp && dbp.then((d) => d.close()).catch(() => {}); },
  });
  return api;
}
