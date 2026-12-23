// The Notes and lists engine on the store and the bus. ONE RECORD PER LIST, NOTE AND ITEM (kind `lists`): a change writes only the fields that changed on that one record, so two phones and
// a laptop can tick, add and reorder at once and lose nothing. Deleting is soft (30 days in the Bin). Every write returns {msg, undo} (or null, then `lastWhy()` says why) and is
// also written to a 30-day activity list with its own inverse, so an Undo is still there after the toast is gone.
// Dates are keys from `today()`; the clock is `nowMin()`/`nowMs()`. Pure rules live in the sibling files; this file reads, writes and announces.
import { createMore } from './engine-more.js';
import { LIM, DEFAULTS } from './config.js';
import { msOf } from './dates.js';
import * as M from './model.js';
import { createIO, KIND } from './io.js';
import { createIndex, searchDocs, taskDoc } from './search.js';
import { createItems } from './engine-items.js';
import { createLife } from './engine-life.js';
import { createReads } from './engine-reads.js';
import { createShare } from './engine-share.js';
import { createLock } from './engine-lock.js';
import { createAuto } from './engine-auto.js';
import { createExtras } from './engine-extras.js';
import { SEC } from './lazies.js';
import { createFolders } from './engine-folders.js';

const same = (a, b) => JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b);
// deps: {store, bus, today, nowMin?, nowMs?, me, people?: () => [{id,name}], partnerId?, hasHousehold?, ports?, call?, circles?, tz?, ids?, iter?, enabled?: {ai,storage,voice,push}, device?: {resize, listen}}
export function createNotes(deps) {
  const d = { ...deps };
  // the group callables: built from `call` when the caller hands no client of its own (loaded on first use)
  if (!d.circleClient && d.call) { let p = null; d.circleClient = new Proxy({}, { get: (_, k) => (a) => (p || (p = import('./adapters.js').then((m) => m.createCircleClient({ call: d.call })))).then((cl) => cl[k](a)) }); }
  const { store, bus } = d, today = d.today, nowMin = d.nowMin || (() => 0), nowMs = d.nowMs || Date.now, me = () => (typeof d.me === 'function' ? d.me() : d.me);
  const emit = (t, x) => { try { return bus && bus.emit(t, x); } catch { return null; } };
  const S = { recs: new Map(), items: new Map(), settings: { ...DEFAULTS }, loaded: false, why: '', plain: new Map(), vault: null, dek: null, dekRaw: null, lockedAt: 0, circles: [], held: new Set() };
  const io = createIO({ store, circles: d.circles }), idx = createIndex(), c = { S, store, bus, d, io, idx, today, nowMin, nowMs, me, emit, KIND };
  const ids = d.ids || ((p) => M.newId(p, nowMs())), people = () => (d.people ? d.people() : []);
  Object.assign(c, { ids, people });
  const head = (id) => { const r = S.recs.get(id); return r && r.type !== 'item' && r.type !== 'hist' ? r : null; };
  const itemsOf = (id) => S.items.get(id) || [];
  const liveHeads = () => [...S.recs.values()].filter((r) => (r.type === 'list' || r.type === 'note') && !r.deleted);
  Object.assign(c, { head, itemsOf, liveHeads });

  // ---- load ----
  const tryQ = async (space, where, o) => { try { try { return await io.query(space, where, { ...o, source: 'server' }); } catch (e) { if (e && e.code === 'permission-denied') throw e; return await io.query(space, where, o); } } catch (e) { if (['failed-precondition', 'permission-denied', 'unavailable', 'unauthenticated'].includes(e.code)) return []; throw e; } };
  const cutoff = () => nowMs() - LIM.trashDays * 864e5;
  function take(space, r) {
    const rec = { ...r, space };
    if (rec.type === 'item') Object.assign(rec, M.normalizeItem(rec)); else if (rec.type !== 'hist') Object.assign(rec, M.normalizeHead(rec));
    rec._at = msOf(r.updatedAt); rec._by = r.updatedBy || null; S.recs.set(r.id, rec); return rec;
  }
  function reindex() {
    S.items = new Map(); for (const r of S.recs.values()) if (r.type === 'item' && !r.deleted) { const a = S.items.get(r.listId) || []; a.push(r); S.items.set(r.listId, a); }
    for (const a of S.items.values()) a.sort((x, y) => (x.order || 0) - (y.order || 0) || (x.id < y.id ? -1 : 1));
  }
  function rebuildSearch() {
    for (const h of liveHeads()) for (const dd of searchDocs(h, itemsOf(h.id))) idx.add({ ...dd, locked: false });
    for (const h of [...S.recs.values()]) if (h.locked) idx.remove(h.id);
  }
  async function load() {
    const gone = [['deleted', '==', true]], spaces = ['me', ...(d.hasHousehold && !d.hasHousehold() ? [] : ['household']), ...S.circles.map((x) => 'circle:' + x.cid)];
    S.recs = new Map(); const all = await Promise.all(spaces.flatMap((sp) => [tryQ(sp, []).then((a) => [sp, a]), tryQ(sp, gone, { includeDeleted: true }).then((a) => [sp, a.filter((r) => msOf(r.updatedAt) >= cutoff())])]));
    for (const [sp, a] of all) for (const r of a) take(sp, r);
    const set = await store.get({ kind: 'settings', id: 'notes' }).catch(() => null), vault = await store.get({ kind: 'settings', id: 'notesVault' }).catch(() => null);
    // "Switch person" is turned on for the whole household (CEO 2026-12-21), so it lives in the household's settings
    const hs = d.hasHousehold && !d.hasHousehold() ? null : await store.get({ kind: 'settings', id: 'notesHousehold', owner: null }).catch(() => null);
    S.settings = { ...DEFAULTS, ...(set || {}), switchPerson: !!(hs && hs.switchPerson) }; S.vault = vault && vault.ver ? vault : null; if ([...S.recs.values()].some((r) => r.autoSort && !r.deleted)) await SEC.get(); reindex(); rebuildSearch(); S.loaded = true; return S;
  }
  // keep the copy fresh when another device changes a record (the store says which)
  function watch(cb) {
    const offs = [], apply = (space) => (res) => {
      if (res.ended) return; let any = false;
      for (const ch of res.changes || []) { const r = ch.record; if ((ch.origin === 'local' || ch.origin === 'ack') && S.recs.has(r.id)) continue; /* our own write: the engine already has it */ if (ch.type === 'removed') { const o = S.recs.get(r.id); if (o) { S.recs.set(r.id, { ...o, deleted: true }); any = true; } } else { take(space, r); any = true; } }
      if (any) { reindexIf(res.changes.map((ch) => S.recs.get(ch.record.id)).filter(Boolean)); cb && cb(); emit('notes.changed', { refs: refsOf(res.changes.map((ch) => ch.record.id)), source: 'remote' }); }
    };
    for (const sp of ['me', 'household', ...S.circles.map((x) => 'circle:' + x.cid)]) { try { const o = io.watch(sp, apply(sp)); if (o) offs.push(o); } catch { /* no session or no household yet */ } }
    return () => offs.forEach((f) => f && f());
  }
  // the lists a set of record ids belong to (an item counts for its list); announced as notes.changed {refs, source}
  const refsOf = (ids) => { const out = new Set(); for (const i of ids) { const r = S.recs.get(i); if (r && r.type !== 'hist') out.add(r.type === 'item' ? r.listId : r.id); } return [...out]; };
  const mine = () => { if (!S.loaded) throw new Error('Notes: call load() first'); return S; };

  // ---- the journal: every write records how to take it back ----
  let J = [];
  const fieldsOf = (rec, fields) => { const old = {}, f = {}; for (const [k, v] of Object.entries(fields)) if (!same(rec[k], v)) { old[k] = rec[k] === undefined ? null : rec[k]; f[k] = v === undefined ? null : v; } return { old, f }; };
  // write several changes as ONE batch: [[rec, fields], ...]
  async function putMany(list) {
    const ops = [], jobs = []; for (const [rec, fields] of list) { const { old, f } = fieldsOf(rec, fields); if (Object.keys(f).length) { ops.push({ op: 'update', rec, fields: f }); jobs.push([rec, f, old]); } }
    if (!ops.length) return false; await io.run(ops); for (const [rec, f, old] of jobs) { Object.assign(rec, f); rec._at = nowMs(); rec._by = me(); J.push({ op: 'update', id: rec.id, old }); } reindexIf(jobs.map((j) => j[0])); return true;
  }
  const put = async (rec, fields) => { await putMany([[rec, fields]]); return rec; };
  // keep the search copy in step with just the records that changed (one document per item, one for the head)
  const reindexIf = (recs) => {
    reindex(); const heads = new Set();
    for (const r of recs) {
      if (r.type === 'hist') continue; const h = r.type === 'item' ? head(r.listId) : r; if (!h || h.locked) continue;
      if (r.type === 'item') { if (r.deleted) idx.remove(r.id); else idx.add({ id: r.id, kind: 'item', listId: h.id, listTitle: h.title, title: '', text: r.t, tags: [], at: 0, locked: false }); }
      else heads.add(h);
    }
    for (const h of heads) { if (h.deleted) { idx.remove(h.id); continue; } for (const dd of searchDocs(h, itemsOf(h.id))) idx.add({ ...dd, locked: false }); }
  };
  async function addMany(recs) {
    const ops = recs.map((r) => ({ op: 'create', rec: r, data: io.clean(r) })); await io.run(ops);
    for (const r of recs) { r._at = nowMs(); r._by = me(); S.recs.set(r.id, r); J.push({ op: 'create', id: r.id }); } reindexIf(recs); return recs;
  }
  async function delMany(recs) { if (!recs.length) return; await io.run(recs.map((rec) => ({ op: 'softDelete', rec }))); for (const r of recs) { r.deleted = true; r.updatedAt = nowMs(); J.push({ op: "delete", id: r.id }); } reindexIf(recs); }
  async function undelMany(recs) { if (!recs.length) return; await io.run(recs.map((rec) => ({ op: 'restore', rec }))); for (const r of recs) { r.deleted = false; J.push({ op: 'restore', id: r.id }); } reindexIf(recs); }
  async function replay(entries) {
    for (const e of entries.slice().reverse()) {
      const r = S.recs.get(e.id); if (!r) continue;
      if (e.op === 'update') { await io.run([{ op: 'update', rec: r, fields: e.old }]); Object.assign(r, e.old); }
      else if (e.op === 'create') { await io.run([{ op: 'softDelete', rec: r }]); r.deleted = true; }
      else if (e.op === 'delete') { await io.run([{ op: 'restore', rec: r }]); r.deleted = false; }
      else if (e.op === 'restore') { await io.run([{ op: 'softDelete', rec: r }]); r.deleted = true; }
    }
    reindex(); rebuildSearch();
  }
  // run fn, return {msg, undo}; fn returns the message (or false for "nothing happened"). `o.log` = {listId, k} writes it to the activity list.
  async function change(fn, o = {}) {
    mine(); const save = J; J = []; let msg; S.why = '';
    try { msg = await fn(); } finally { var made = J; J = save; }
    if (msg === false || msg == null) return null;
    const entries = made.slice(), r = { msg, undo: async () => { await replay(entries); emit('notes.changed', { refs: refsOf(entries.map((e) => e.id)), source: 'undo' }); }, ids: [...new Set(entries.map((e) => e.id))] };
    if (entries.length) emit('notes.changed', { refs: refsOf(entries.map((e) => e.id)), source: 'local' });
    if (o.log && S.settings.history !== false && entries.length) c.logHist(o.log.listId, o.log.k, o.log.t || msg, entries).catch(() => {});
    return r;
  }
  const why = (m) => { S.why = m; return false; };
  c.touchHead = async () => {}; Object.assign(c, { put, putMany, addMany, delMany, undelMany, replay, change, why, take, reindex, rebuildSearch, mine, load, watch, tryQ, cutoff, reindexIf });
  c.settingsSave = async (fields) => { Object.assign(S.settings, fields); await store.create('settings', io.clean(S.settings), { id: 'notes' }); return S.settings; };

  const parts = [createItems, createLife, createShare, createLock, createAuto, createExtras, createReads, createMore, createFolders];
  const api = { load, watch, state: mine, settings: () => mine().settings, lastWhy: () => S.why, head, itemsOf, search: idx, taskDocs: (tasks) => { for (const t of tasks) idx.add(taskDoc(t)); } };
  for (const f of parts) Object.assign(api, f(c, api));
  return api;
}
export { M, KIND, LIM };
