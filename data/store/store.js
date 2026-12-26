// data/store: the one place the database is called (A-11, D-2). Architecture 07, DATA-MODEL §3.
// Imports only the bus and the kind registry; session, permission, history entry and denied-write handling
// are plugged in once at start-up (architecture 02 §2.4a), so Data stays at the bottom of the layers.
import { fv } from './fieldops.js';
import { toQuery } from './query.js';
import { splitBatches } from './batch.js';
import { newId } from './ids.js';
import { createBudget } from './budget.js';
import { locate } from './paths.js';
import { createSlicer } from './slice.js';
import { checkFields, createStamps, updateStamps, err } from './stamps.js';

const MAX_LISTENERS = 20;
const breathe = createSlicer();
const HISTORY_FIELDS = 60;
const SYSTEM_DOC = /^(users\/[^/]+|households\/[^/]+|households\/[^/]+\/members\/[^/]+|users\/[^/]+\/account\/deletion)$/;
const rec = (d) => ({ id: d.id, ...d.data });
const ref = (kind, id, owner) => ({ kind, id, owner });

export function createStore({ backend, bus, ids = newId, telemetry = () => {} }) {
  let plugs = null, lastUid = null, pending = 0;
  const pendingCbs = new Set();
  const setPending = (n) => { pending = n; for (const cb of [...pendingCbs]) cb(n); };
  const watches = new Map();       // key -> {off, cbs:Set, kind, owner, coll}
  const seen = new Set();          // queries and single records the server has answered since the page was last shown
  // several screens and engines ask for the same record in the same moment (Schedule's free slots: hundreds of times): one server read answers them all.
  // A write forgets what is in flight, so a read asked after it is never answered by one sent before it.
  const asking = new Map();
  const absent = new Set();         // single records the server said do not exist: the cache cannot hold that, so without this every later read went back to the server
  const forget = () => { asking.clear(); absent.clear(); };
  bus?.on?.('app.visible', () => { seen.clear(); forget(); });
  function askServer(key, read) {
    const running = asking.get(key); if (running) return running.then(structuredClone);       // each caller gets its own copy
    const p = read().then((x) => { seen.add(key); return x; }); asking.set(key, p);
    const done = () => { if (asking.get(key) === p) asking.delete(key); }; p.then(done, done);
    return p;
  }
  const failureCbs = new Set();
  const stats = () => ({ ...backend.stats(), listeners: watches.size, pending });
  const budget = createBudget({ backend, listeners: () => watches.size, report: telemetry });

  // the household records this page has read (id -> kind), so the screens can tell which rows are the household's (features/view-only.js)
  const householdSeen = new Map(), householdTasks = new Map();       // tasks are kept whole: whom they are given to decides who may tick
  const mark = (kind, owner, rows) => { if (owner === null && kind !== 'settings') for (const r of rows) { householdSeen.set(r.id, kind); if (kind === 'tasks') householdTasks.set(r.id, r); } return rows; };
  function session() {
    const s = plugs?.session?.();
    if (!s?.uid) throw err('unauthenticated', 'no signed-in session (plug a session first)');
    return s;
  }
  // change: {op, fields, data}, for the one exception that depends on the record (a task given to me)
  const writable = (kind, id, change) => !plugs?.household || plugs.household(kind, id, { ...change, record: (other) => householdTasks.get(other ?? id) }) !== false;
  // Is this person allowed to touch that space? Own and household are open; the partner's goes through `permit`.
  function allow(action, loc, kind, change = {}) {
    // household records: the plug may say "view only" (firestore.rules householdMay is the server's word for it)
    if (loc.scope === 'household' && action === 'write' && plugs.household && !writable(kind, loc.path.slice(loc.path.lastIndexOf('/') + 1), change)) throw err('permission-denied', 'View only. Ask for full edit in Sharing.');
    if (loc.scope !== 'partner') return;
    // `ref` kinds name their one reader in the record itself; the server's rule checks it (firestore.rules pledgeProofShares). Never written by anyone else.
    if (loc.k.share === 'ref') { if (action === 'read') return; throw err('permission-denied', `${kind} is written by its owner only`); }
    if (loc.k.share !== 'S') throw err('permission-denied', `${kind} is never shared`);
    if (!plugs.permit || plugs.permit(action, kind, loc.owner, change) !== true) throw err('permission-denied', `no ${action} access to ${kind} of ${loc.owner}`);
  }

  // ---- writes: build units, split into batches, send --------------------------------------------------------
  async function unitFor(op, s) {
    const me = s.uid;
    if (op.op === 'create') {
      const loc0 = locate(op.kind, op.id ?? 'x', op.owner, s);
      checkFields(op.data);
      const explicit = op.id != null;
      if (loc0.k.id === 'fixed' && !explicit) throw err('invalid-argument', `${op.kind} needs an id (one record per day or plan)`);
      const id = explicit ? op.id : ids();
      const loc = locate(op.kind, id, op.owner, s); allow('write', loc, op.kind, { op: 'create', data: op.data });
      const data = { ...op.data, ...createStamps(me, loc.owner) };
      return finish(op, loc, id, { op: 'set', data, merge: loc.k.id === 'fixed' || explicit }, s, { op: 'create', before: null });
    }
    const r = op.ref; const loc = locate(r.kind, r.id, r.owner, s);
    if (op.op === 'hardDelete') {
      if (loc.scope === 'partner') throw err('permission-denied', 'only your own records can be deleted for good');
      return { loc, ref: { ...ref(r.kind, r.id, loc.owner), path: loc.path }, units: [{ op: 'delete', path: loc.path }], lookups: loc.scope === 'household' ? 1 : 0, docs: 1 };
    }
    allow('write', loc, r.kind, { op: op.op, fields: op.op === 'update' ? op.fields : op.op === 'softDelete' ? { deleted: true } : null });
    let fields;
    if (op.op === 'update') { checkFields(op.fields, { allowDotted: true }); fields = op.fields; }
    else if (op.op === 'softDelete') fields = { deleted: true };
    else if (op.op === 'restore') fields = { deleted: false };   // keeps createdAt/createdBy/v; only `deleted` and the update stamps change
    else if (op.op === 'increment') fields = { [op.field]: fv.increment(op.n) };
    else throw err('invalid-argument', `unknown operation ${op.op}`);
    const before = loc.scope === 'partner' ? await beforeOf(loc.path, fields) : null;
    return finish(op, loc, r.id, { op: 'update', data: { ...fields, ...updateStamps(me) } }, s, { op: op.op === 'softDelete' ? 'softDelete' : op.op === 'restore' ? 'restored' : 'update', before });
  }
  async function beforeOf(path, fields) {
    const cur = (await backend.get(path)).data || {}; const out = {};
    for (const k of Object.keys(fields).slice(0, HISTORY_FIELDS)) {
      let v = k.split('.').reduce((o, p) => (o == null ? undefined : o[p]), cur);
      if (typeof v === 'string' && v.length > 500) v = 'changed';
      out[k] = v === undefined ? null : v;
    }
    return out;
  }
  function finish(op, loc, id, main, s, meta) {
    const u = { loc, ref: { ...ref(op.kind ?? op.ref.kind, id, loc.owner), path: `${loc.coll}/${id}` }, units: [{ ...main, path: loc.path.replace(/\/[^/]*$/, `/${id}`) }], lookups: loc.scope === 'household' ? 1 : 0, docs: 1 };
    if (op.lookups != null) u.lookups = op.lookups;
    if (loc.scope === 'partner') {                    // the record and its history entry are one batch, alone (3.4)
      if (!plugs.historyEntry) throw err('permission-denied', 'partner writes need the history plug');
      const entryId = ids(); const kind = u.ref.kind;
      const entry = plugs.historyEntry({ op: meta.op, kind, docId: id, owner: loc.owner, by: s.uid, before: meta.before });
      main.data.lastChangeId = entryId;
      u.units.push({ op: 'set', merge: false, path: `users/${loc.owner}/changes/${entryId}`, data: { ...entry, kind, docId: id, op: meta.op, before: meta.before, ...createStamps(s.uid, loc.owner) } });
      Object.assign(u, { lookups: 11, docs: 2, alone: true });
    }
    return u;
  }

  async function run(opList) {
    const s = session(); const units = [];
    for (const op of opList) units.push(await unitFor(op, s));
    const refs = units.map((u) => u.ref);   // {kind, id, owner, path}
    for (const group of splitBatches(units)) {
      const ops = group.flatMap((u) => u.units);
      setPending(pending + 1);
      forget(); const res = backend.commit(ops);
      res.acked.then(() => setPending(pending - 1), (e) => { setPending(pending - 1); failed(e, group, ops); });
      await res.accepted;
    }
    emitLocal(refs);
    return refs;
  }
  function failed(e, group, ops) {
    const w = { code: e.code, kind: group[0].ref.kind, refs: group.map((u) => u.ref), ops };
    telemetry({ kind: 'writeFailed', code: e.code });
    for (const cb of failureCbs) cb({ ...w, error: e });
    try { plugs?.onDenied?.(w, e); } catch (x) { telemetry({ kind: 'onDeniedError', error: x }); }
  }
  function emitLocal(refs) {
    const byKind = new Map();
    for (const r of refs) (byKind.get(r.kind) || byKind.set(r.kind, []).get(r.kind)).push(r);
    for (const [kind, list] of byKind) for (let i = 0; i < list.length; i += 10) bus?.emit(`${kind}.changed`, { refs: list.slice(i, i + 10).map(({ kind: k, id, owner }) => ({ kind: k, id, owner })), source: 'local' }, { source: 'local' });
  }

  const one = async (op) => (await run([op]))[0];
  const refOf = (r) => ({ kind: r.kind, id: r.id, owner: r.owner });

  // ---- reads ---------------------------------------------------------------------------------------------------
  async function get(r, o = {}) {
    const wait = breathe(); if (wait) await wait;
    const s = session(); const loc = locate(r.kind, r.id, r.owner, s); allow('read', loc, r.kind);
    const found = (d) => (d.exists ? mark(r.kind, loc.owner, [rec(d)])[0] : null);
    const key = `${s.uid}|${loc.path}`;
    const note = (d) => { if (!d.exists && d.fromCache === false && !SYSTEM_DOC.test(loc.path)) absent.add(key); return d; };       // the account's own records can appear from the server side (a function), so they are asked again
    // strict: the server's own answer or an error, never the cache's "not here" (a new device offline would read an existing record as absent)
    if (o.source === 'server') { if (o.strict && !backend.online()) throw err('unavailable', 'offline: the server could not be asked'); const d = await backend.get(loc.path, { source: 'server' }); if (o.strict && d.fromCache !== false) throw err('unavailable', 'the server could not be asked'); return found(note(d)); }
    if (absent.has(key)) return null;
    // a cache read of a record the cache lacks goes on to the server: callers in the same moment share that one read
    const local = () => askServer(`${key}|cache`, async () => note(await backend.get(loc.path, { source: 'cache' })));
    if (o.source) return found(await local());
    // one record (a plan, settings): the same rule as a query. The server once per visit, so a change made on another device is seen; then the cache.
    if (!seen.has(key) && backend.online()) {
      try { return found(await askServer(key, async () => note(await backend.get(loc.path, { source: 'server' })))); }
      catch (e) { telemetry({ kind: 'firstReadFailed', code: e.code, coll: loc.path }); }
    }
    return found(await local());
  }
  async function query(kind, where = [], o = {}) {
    const wait = breathe(); if (wait) await wait;
    const s = session(); const loc = locate(kind, null, o.owner, s); allow('read', loc, kind);
    const q = toQuery(where, o);
    const out = (rows) => mark(kind, loc.owner, rows.map(rec));
    if (o.source) { if (o.strict && (o.source !== 'server' || !backend.online())) throw err('unavailable', 'offline: the server could not be asked'); return out(await backend.query(loc.coll, q, { source: o.source })); }
    // No source named: a new device's cache is empty (or partial), so each query asks the server once per
    // page visit, then reads the cache. Offline, or if the server can't answer, the cache answers.
    const key = `${s.uid}|${loc.coll}|${JSON.stringify(q)}`;
    if (!seen.has(key) && backend.online()) {
      try { return out(await askServer(key, () => backend.query(loc.coll, q, { source: 'server' }))); }
      catch (e) { telemetry({ kind: 'firstReadFailed', code: e.code, coll: loc.coll }); }
    }
    return out(await backend.query(loc.coll, q, { source: 'cache' }));
  }
  function watch(kind, where, cb, o = {}) {
    const s = session(); const loc = locate(kind, null, o.owner, s); allow('read', loc, kind);
    const q = toQuery(where || [], o); const key = `${loc.coll}|${JSON.stringify(q)}`;
    let w = watches.get(key);
    if (!w) {
      if (watches.size >= MAX_LISTENERS) { telemetry({ kind: 'listenerCap', coll: loc.coll }); throw err('resource-exhausted', `a page may hold ${MAX_LISTENERS} listeners; refusing the next one`); }
      w = { cbs: new Set(), kind, owner: loc.owner, key };
      w.off = backend.watch(loc.coll, q, (snap) => fan(w, snap), (e) => end(w, e.code || 'error'));
      watches.set(key, w); budget.noteListeners();
    }
    w.cbs.add(cb);
    return () => { w.cbs.delete(cb); if (!w.cbs.size && watches.get(key) === w) { w.off(); watches.delete(key); } };
  }
  function fan(w, snap) {
    const remote = snap.changes.filter((c) => c.origin === 'server').map((c) => ref(w.kind, c.id, w.owner));
    if (remote.length) absent.clear();
    if (remote.length) for (let i = 0; i < remote.length; i += 10) bus?.emit(`${w.kind}.changed`, { refs: remote.slice(i, i + 10), source: 'remote' }, { source: 'remote' });
    const out = { records: mark(w.kind, w.owner, snap.docs.map(rec)), changes: snap.changes.map((c) => ({ type: c.type, record: rec(c), origin: c.origin })), fromCache: snap.fromCache };
    for (const cb of [...w.cbs]) { try { cb(out); } catch (error) { telemetry({ kind: 'watchCallbackError', error }); } }
  }
  function end(w, reason) {
    if (watches.get(w.key) !== w) return;
    w.off(); watches.delete(w.key);
    for (const cb of [...w.cbs]) { try { cb({ ended: true, reason, records: [], changes: [] }); } catch { /* ignore */ } }
  }
  const closeAll = (reason) => { for (const w of [...watches.values()]) end(w, reason); };

  // ---- plugs and bus ---------------------------------------------------------------------------------------------
  function plug(p) {
    if (plugs) throw new Error('store.plug() may be called once');
    plugs = Object.freeze({ ...p });
    lastUid = p.session?.()?.uid ?? null;
    bus?.on('share.changed', (e) => { if (e.data.level === 'none') for (const w of [...watches.values()]) if (w.owner === e.data.owner && w.kind === e.data.kind) end(w, 'share-removed'); }, { order: 1 });
    bus?.on('session.changed', async (e) => {
      const uid = e.data.uid ?? null;
      if (uid === lastUid) return;
      const had = lastUid; lastUid = uid;
      if (had) { closeAll('signed-out'); await backend.clearCache?.(); }
    }, { order: 1 });
  }

  // Read-only access to the admin-written docs Identity needs (users/{uid}, households/{hid}, members).
  const system = {
    async getDoc(path) { session(); if (!SYSTEM_DOC.test(path)) throw err('permission-denied', 'not a system document'); const d = await backend.get(path); return d.exists ? { id: d.id, ...d.data } : null; },
    watchDoc(path, cb) { session(); if (!SYSTEM_DOC.test(path)) throw err('permission-denied', 'not a system document'); return backend.watchDoc(path, (d) => cb(d.exists ? { id: d.id, ...d.data } : null)); },
    watchShares(uid, cb, onError) { session(); return backend.watch(`users/${uid}/shares`, {}, (snap) => cb(snap.docs.map(rec)), onError); },   // the partner's share levels (R-9; the rules let a household partner read them)
    watchMembers(hid, cb) { session(); return backend.watch(`households/${hid}/members`, {}, (snap) => cb(snap.docs.map(rec))); },
    async listMembers(hid) { session(); return (await backend.query(`households/${hid}/members`, {}, { source: 'server' })).map(rec); },
    async setProfile(fields) {                       // the person edits only name and colour of their own users/{uid}
      const s = session(); const bad = Object.keys(fields).filter((k) => !['displayName', 'color'].includes(k));
      if (bad.length) throw err('permission-denied', `cannot change ${bad.join(', ')}`);
      forget(); const r = backend.commit([{ op: 'update', path: `users/${s.uid}`, data: fields }]); await r.accepted; return r.acked;
    },
  };

  return {
    plug, fv, budget, stats, system,
    me: () => session().uid,
    create: (kind, data, o = {}) => one({ op: 'create', kind, data, id: o.id, owner: o.owner }),
    update: (r, fields) => one({ op: 'update', ref: refOf(r), fields }),
    softDelete: (r) => one({ op: 'softDelete', ref: refOf(r) }),
    restore: (r) => one({ op: 'restore', ref: refOf(r) }),
    hardDelete: (r) => one({ op: 'hardDelete', ref: refOf(r) }),
    increment: (r, field, n = 1) => one({ op: 'increment', ref: refOf(r), field, n }),
    batch: (ops) => run(ops.map((o) => (o.op === 'create' ? o : { ...o, ref: refOf(o.ref) }))),
    get, query, watch, householdSeen,
    householdWritable: (kind, id) => writable(kind, id, {}), assigneeOk: (id, fields) => writable('tasks', id, { op: 'update', fields }),      // so a background write is not even tried when it would be refused
    onPending: (cb) => { pendingCbs.add(cb); return () => pendingCbs.delete(cb); },
    online: () => backend.online(), onOnline: (cb) => backend.onOnline(cb),
    // Send already-built backend writes again (Sync's "Retry" after a refusal). Same stamps, same ids.
    async resend(ops, meta = {}) {
      session(); setPending(pending + 1); forget(); const r = backend.commit(ops); await r.accepted;
      r.acked.then(() => setPending(pending - 1), (e) => { setPending(pending - 1); failed(e, [{ ref: meta.ref || { kind: meta.kind || 'unknown' } }], ops); });
    },
    onFailure: (cb) => { failureCbs.add(cb); return () => failureCbs.delete(cb); },
    _backend: backend,
  };
}
