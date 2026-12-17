// The circle port: records that live in a shared space `circles/{cid}/{kind}/{id}` (Shape B, docs/product/sharing-model.md), written as the signed-in person.
// The store only knows personal and household paths, so apps that share into a circle (Notes lists, Training comments) get this small port instead:
//   write(cid, ops)        ops: [{op: 'create'|'update'|'softDelete'|'restore'|'hardDelete', id?, kind?, data?, fields?}]   kind defaults to 'lists'
//   read(cid, where, o)    -> [record]            o: {kind, includeDeleted, orderBy, limit, source}
//   watch(cid, cb, o)      -> unsubscribe         cb({records, changes: [{type, record, origin}], fromCache}) like store.watch; {ended: true, reason} when it stops
// Stamps are the same five as everywhere (owner is null: a circle record belongs to the circle). Every write but a hard delete also leaves a `changes` entry
// (what firestore.rules wants and what the circle owner's history reads). Membership and roles are the server's: the rules decide; `roleOf(cid)` only lets the
// client refuse a viewer's write before it is sent. Imports only data/store modules (A-11).
import { fv } from './fieldops.js';
import { newId } from './ids.js';
import { checkFields, createStamps, updateStamps, err } from './stamps.js';

// must equal circleKind() in firestore.rules (data/store/circles.test.js checks it)
export const CIRCLE_KINDS = ['tasks', 'taskLists', 'lists', 'listItems', 'notes', 'events', 'chores', 'choreLog', 'products', 'pantry', 'shopWeeks', 'shopLines', 'comments'];
export const MAX_CIRCLE_WATCHES = 10;
const WRITERS = ['owner', 'editor', 'coach'];
const CHANGE_OP = { create: 'create', update: 'update', softDelete: 'softDelete', restore: 'restored' };
const PER_BATCH = 100;                       // documents; a circle write costs 3 rule lookups however many documents (the same member and circle docs are read once)

export function createCirclePort({ store, bus = null, roleOf = null, ids = newId, kinds = CIRCLE_KINDS }) {
  const backend = store._backend, watches = new Set();
  const kindOk = (k) => { if (!kinds.includes(k)) throw err('invalid-argument', `${k} cannot live in a circle`); return k; };
  const cidOk = (cid) => { if (typeof cid !== 'string' || !cid || cid.includes('/')) throw err('invalid-argument', 'a circle id is needed'); return cid; };
  const rec = (d) => ({ id: d.id, ...d.data });

  function plan(cid, ops, me) {
    const out = [], refs = [];
    for (const o of ops) {
      const kind = kindOk(o.kind || 'lists'), base = `circles/${cid}/${kind}`;
      if (o.op === 'create') {
        checkFields(o.data); const id = o.id != null ? o.id : ids();
        out.push({ op: 'set', merge: false, path: `${base}/${id}`, data: { ...o.data, ...createStamps(me, null) } }); refs.push({ kind, id, owner: null, cid }); out.push(change(cid, me, kind, id, 'create'));
      } else if (o.op === 'hardDelete') {
        if (!o.id) throw err('invalid-argument', 'an id is needed'); out.push({ op: 'delete', path: `${base}/${o.id}` }); refs.push({ kind, id: o.id, owner: null, cid });
      } else {
        if (!o.id) throw err('invalid-argument', 'an id is needed');
        let fields;
        if (o.op === 'update') { checkFields(o.fields, { allowDotted: true }); fields = o.fields; } else if (o.op === 'softDelete') fields = { deleted: true }; else if (o.op === 'restore') fields = { deleted: false };
        else throw err('invalid-argument', `unknown operation ${o.op}`);
        out.push({ op: 'update', path: `${base}/${o.id}`, data: { ...fields, ...updateStamps(me) } }); refs.push({ kind, id: o.id, owner: null, cid }); out.push(change(cid, me, kind, o.id, CHANGE_OP[o.op]));
      }
    }
    return { out, refs };
  }
  const change = (cid, me, kind, docId, op) => ({ op: 'set', merge: false, path: `circles/${cid}/changes/${ids()}`, data: { kind, docId, op, before: null, ...createStamps(me, null) } });

  async function write(cid, ops) {
    cidOk(cid); if (!Array.isArray(ops) || !ops.length) return [];
    const me = store.me();
    if (roleOf) { const r = roleOf(cid); if (!WRITERS.includes(r)) throw err('permission-denied', r ? 'a viewer can only look at this circle' : 'you are not in this circle'); }
    const { out, refs } = plan(cid, ops, me);
    for (let i = 0; i < out.length;) {                   // a record and its history entry stay in one batch
      let j = Math.min(out.length, i + PER_BATCH); while (j < out.length && j > i + 1 && out[j].path.includes('/changes/')) j--;
      const r = backend.commit(out.slice(i, j)); await r.accepted; i = j;
    }
    if (bus) { const by = new Map(); for (const r of refs) (by.get(r.kind) || by.set(r.kind, []).get(r.kind)).push(r); for (const [kind, list] of by) for (let i = 0; i < list.length; i += 10) bus.emit(`${kind}.changed`, { refs: list.slice(i, i + 10), source: 'local' }, { source: 'local' }); }
    return refs;
  }
  const toQuery = (where, o) => ({ where: o.includeDeleted ? where : [...(where || []), ['deleted', '==', false]], orderBy: o.orderBy, limit: o.limit, after: o.after });
  async function read(cid, where = [], o = {}) { store.me(); cidOk(cid); return (await backend.query(`circles/${cid}/${kindOk(o.kind || 'lists')}`, toQuery(where, o), { source: o.source })).map(rec); }
  function watch(cid, cb, o = {}) {
    store.me(); cidOk(cid); const coll = `circles/${cid}/${kindOk(o.kind || 'lists')}`;
    if (watches.size >= MAX_CIRCLE_WATCHES) throw err('resource-exhausted', `at most ${MAX_CIRCLE_WATCHES} circle listeners; refusing the next one`);
    const w = {}; watches.add(w);
    const stop = () => { if (watches.delete(w)) w.off(); };
    w.off = backend.watch(coll, toQuery(o.where || [], o), (snap) => {
      const remote = snap.changes.filter((c) => c.origin === 'server').map((c) => ({ kind: o.kind || 'lists', id: c.id, owner: null, cid }));
      if (bus && remote.length) for (let i = 0; i < remote.length; i += 10) bus.emit(`${o.kind || 'lists'}.changed`, { refs: remote.slice(i, i + 10), source: 'remote' }, { source: 'remote' });
      try { cb({ records: snap.docs.map(rec), changes: snap.changes.map((c) => ({ type: c.type, record: rec(c), origin: c.origin })), fromCache: snap.fromCache }); } catch { /* a listener's own error does not stop the others */ }
    }, (e) => { stop(); try { cb({ ended: true, reason: (e && e.code) || 'error', records: [], changes: [] }); } catch { /* ignore */ } });
    return stop;
  }
  return { write, read, watch, kinds: () => kinds.slice(), fv };
}
