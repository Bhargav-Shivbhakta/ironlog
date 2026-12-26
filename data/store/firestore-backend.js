// The Firestore adapter: the ONLY file that talks to the Firestore SDK (A-11). The SDK module is passed in
// (`sdk` = the vendored build of firebase/firestore, core/vendor/firebase-<version>.js), so this file imports nothing.
// Same interface as memory-backend.js (see the header there). NOT YET RUN against a real Firestore or the emulator:
// the emulator download was blocked in the build session. data/store/firestore-backend.emulator.test.js is ready for it.
import { isFv } from './fieldops.js';

const CACHE_BYTES = 100 * 1024 * 1024;   // architecture 07 §7.4
const isMap = (v) => v && typeof v === 'object' && !Array.isArray(v) && !isFv(v) && typeof v.toMillis !== 'function';

export function createFirestoreBackend({ sdk, app, db, net, cacheBytes = CACHE_BYTES }) {
  const fs = db || sdk.initializeFirestore(app, { localCache: sdk.persistentLocalCache({ cacheSizeBytes: cacheBytes, tabManager: sdk.persistentMultipleTabManager() }) });
  const stats = { reads: 0, writes: 0 }; let pendingN = 0, cleared = null;
  const network = net || { online: () => (typeof navigator === 'undefined' ? true : navigator.onLine), subscribe: (cb) => { if (typeof addEventListener === 'undefined') return () => {}; const f = () => cb(navigator.onLine); addEventListener('online', f); addEventListener('offline', f); return () => { removeEventListener('online', f); removeEventListener('offline', f); }; } };

  const toSdk = (v) => {
    if (isFv(v)) {
      switch (v.__fv) { case 'serverTime': return sdk.serverTimestamp(); case 'increment': return sdk.increment(v.n); case 'arrayUnion': return sdk.arrayUnion(...v.items); case 'arrayRemove': return sdk.arrayRemove(...v.items); case 'delete': return sdk.deleteField(); default: throw new Error(`unknown field value ${v.__fv}`); }
    }
    if (Array.isArray(v)) return v.map(toSdk);
    if (isMap(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, toSdk(x)]));
    return v;
  };
  const fromSdk = (v) => {   // Timestamps become milliseconds so the rest of the app sees plain numbers
    if (v && typeof v.toMillis === 'function') return v.toMillis();
    if (Array.isArray(v)) return v.map(fromSdk);
    if (isMap(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fromSdk(x)]));
    return v;
  };
  const row = (d) => ({ id: d.id, path: d.ref.path, data: fromSdk(d.data()) });
  const build = (coll, q = {}) => {
    const parts = [...(q.where || []).map(([f, op, v]) => sdk.where(f, op, v)), ...(q.orderBy || []).map(([f, d]) => sdk.orderBy(f, d)), ...(q.limit ? [sdk.limit(q.limit)] : [])];
    if (q.after) parts.push(sdk.startAfter(q.after));   // cursor by id: callers order by a field plus __name__ in practice
    return sdk.query(sdk.collection(fs, coll), ...parts);
  };

  return {
    fv: undefined, stats: () => ({ ...stats }), online: network.online, onOnline: network.subscribe, pendingCount: () => pendingN,
    async get(path, { source = 'cache' } = {}) {
      const ref = sdk.doc(fs, path);
      if (source !== 'server') { try { const c = await sdk.getDocFromCache(ref); if (c.exists()) return { exists: true, id: c.id, path, data: fromSdk(c.data()), fromCache: true }; } catch { /* not cached */ } }
      if (!network.online()) return { exists: false, id: ref.id, path, data: undefined, fromCache: true };
      const d = await sdk.getDocFromServer(ref); stats.reads++;
      return { exists: d.exists(), id: d.id, path, data: d.exists() ? fromSdk(d.data()) : undefined, fromCache: false };
    },
    async query(coll, q, { source = 'cache' } = {}) {
      const qq = build(coll, q);
      if (source === 'server' && network.online()) { const s = await sdk.getDocsFromServer(qq); stats.reads += Math.max(1, s.size); return s.docs.map(row); }
      return (await sdk.getDocsFromCache(qq)).docs.map(row);
    },
    watch(coll, q, cb, onErr) {
      return sdk.onSnapshot(build(coll, q), (snap) => {
        if (!snap.metadata.fromCache) stats.reads += Math.max(1, snap.docChanges().filter((c) => !c.doc.metadata.hasPendingWrites).length);
        cb({ docs: snap.docs.map((d) => ({ ...row(d), pending: d.metadata.hasPendingWrites })), fromCache: snap.metadata.fromCache,
          changes: snap.docChanges().map((c) => ({ type: c.type, ...row(c.doc), origin: c.doc.metadata.hasPendingWrites ? 'local' : 'server' })) });
      }, onErr);
    },
    watchDoc(path, cb, onErr) {
      return sdk.onSnapshot(sdk.doc(fs, path), (d) => cb({ exists: d.exists(), id: d.id, path, data: d.exists() ? fromSdk(d.data()) : undefined, fromCache: d.metadata.fromCache }), onErr);
    },
    commit(ops) {
      const batch = sdk.writeBatch(fs);
      for (const o of ops) {
        const ref = sdk.doc(fs, o.path);
        if (o.op === 'delete') batch.delete(ref);
        else if (o.op === 'set') batch.set(ref, toSdk(o.data), o.merge ? { merge: true } : {});
        else batch.update(ref, toSdk(o.data));
        stats.writes++;
      }
      pendingN++;
      const acked = batch.commit().then(() => { pendingN--; }, (e) => { pendingN--; throw e; });
      acked.catch(() => {});          // the store handles the failure; this only prevents an unhandled-rejection warning
      return { accepted: Promise.resolve(), acked };   // the SDK applies the write to its cache synchronously
    },
    // once per page: the store's sign-out and doors/session.js wait on the same promise (a second terminate would not wait for the first)
    clearCache() { return cleared || (cleared = (async () => { await sdk.terminate(fs); await sdk.clearIndexedDbPersistence(fs); })()); },
    // resolves when every write this device has queued (this visit's and earlier ones kept offline) is on the server (doors/unsent.js)
    waitForSent: () => sdk.waitForPendingWrites(fs),
    _db: fs,
  };
}

// The Skin community's calls (community/*, firestore.rules; engines/skin/community.js). Public, shared data, so it does not go through the personal store: no offline
// cache of other people's text, every read from the server. Same shape as features/skin/community-dev.js (made-up data).
export function createCommunityPort({ sdk, db, auth }) {
  const ref = (path) => sdk.doc(db, path);
  const plain = (d) => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v && typeof v.toMillis === 'function' ? v.toMillis() : v]));
  const user = () => auth.currentUser;
  return {
    uid: () => (user() ? user().uid : null),
    firstName: () => String((user() && user().displayName) || '').split(' ')[0].slice(0, 20),
    ts: () => sdk.serverTimestamp(),
    newId: () => sdk.doc(sdk.collection(db, 'community/routines/items')).id,
    async get(path) { const s = await sdk.getDocFromServer(ref(path)); return s.exists() ? { id: s.id, ...plain(s.data()) } : null; },
    async list(coll, where, limit = 50) {
      const q = sdk.query(sdk.collection(db, coll), ...where.map(([f, v]) => sdk.where(f, '==', v)), sdk.limit(limit));
      return (await sdk.getDocsFromServer(q)).docs.map((d) => ({ id: d.id, ...plain(d.data()) }));
    },
    // ops: [{set: path, data}, {update: path, data}, {del: path}], all or nothing
    async commit(ops) {
      const b = sdk.writeBatch(db);
      for (const o of ops) if (o.set) b.set(ref(o.set), o.data); else if (o.update) b.update(ref(o.update), o.data); else b.delete(ref(o.del));
      await b.commit();
    },
  };
}
