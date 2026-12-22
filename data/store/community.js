// The Skin community's Firestore calls (community/*, firestore.rules). It is public, shared data, so it does not go through the personal store: no offline
// cache of other people's text, every read from the server. The SDK is passed in (A-11). Same shape as features/skin/community-dev.js (made-up data).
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
