'use strict';
// Copy ONE app's data from the old Home Hub paths into the new kinds (docs/RELEASE.md). Never moves, overwrites or deletes:
//   read   the old documents of this app from the old account's tree (read only; the old app keeps using them)
//   plan   convert in memory (src/migration), keep only this app's new paths, look up what already exists
//   write  create the missing records, each with the signed-in writer's stamps (rules D-4) and `migratedFrom`; an id that is already
//          there is skipped: "already copied" (same migratedFrom) or "in the way" (made in the new app: kept as it is, reported)
//   verify read the new records back: every planned record is there with the same content, and the old-vs-new counts and totals match
// Every Firestore call goes through `sessions[uid].db`, a signed-in client (compat API: doc, collection, batch), so the security rules
// check each write as that person: a personal record is written by its owner, a household record by a household member.
// Output: counts and pass/fail only, never values (P-9). Spaces are shown as owner / partner / household, not uids.
const { sink } = require('../../src/migration/util');
const { makeCtx } = require('../../src/migration/convert');
const { APPS, NOT_READY, NEVER } = require('./apps');

const STAMPS = ['createdBy', 'createdAt', 'updatedBy', 'updatedAt'];
const MAX_KEYS = 60, MAX_BYTES = 900 * 1024;                     // rules smallDoc(); Firestore's 1 MiB document limit, with room
const BATCH = { personal: 100, household: 8 };                   // records per transaction; household writes use rule lookups (members, plan): keep them small

// plain JSON values: Firestore timestamps -> ISO strings, undefined dropped, so what is written and what is compared are the same
function plain(v) {
  if (v === undefined) return undefined;
  if (v === null || typeof v !== 'object') return typeof v === 'number' && !Number.isFinite(v) ? null : v;
  if (typeof v.toDate === 'function') { try { return v.toDate().toISOString(); } catch { return null; } }
  if (v instanceof Date) return v.toISOString();
  if (Array.isArray(v)) return v.map((x) => { const y = plain(x); return y === undefined ? null : y; });
  const o = {}; for (const k of Object.keys(v)) { const y = plain(v[k]); if (y !== undefined) o[k] = y; } return o;
}
const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.keys(x).sort().reduce((o, key) => { o[key] = x[key]; return o; }, {}) : x));
const bodyOf = (d) => { const o = plain(d) || {}; for (const k of [...STAMPS, 'migratedTime']) delete o[k]; return o; };

function appOf(name) {
  if (APPS[name]) return APPS[name];
  throw new Error(NOT_READY[name] ? 'not ready: ' + NOT_READY[name] : 'unknown app "' + name + '" (apps: ' + Object.keys(APPS).join(', ') + ')');
}

// ---- read the old documents (relative paths, as the converters expect) ----
async function readOld(db, oldUid, app, names) {
  const docs = {}, base = 'users/' + oldUid + '/';
  for (const src of app.read(names)) {
    if (src.doc) { const s = await db.doc(base + src.doc).get(); if (s.exists) docs[src.doc] = plain(s.data()); }
    else { const q = await db.collection(base + src.col).get(); q.forEach((s) => { docs[src.col + '/' + s.id] = plain(s.data()); }); }
  }
  return docs;
}

// ---- convert and plan ----
function spaceOf(path, cfg) {
  const m = /^(users|households)\/([^/]+)\/([^/]+)\/([^/]+)$/.exec(path); if (!m) return null;
  if (m[1] === 'households') return { scope: 'household', key: 'household', kind: m[3], id: m[4], col: m[1] + '/' + m[2] + '/' + m[3] };
  const who = Object.keys(cfg.people).find((n) => cfg.people[n] === m[2]);
  return { scope: 'personal', uid: m[2], key: m[2] === cfg.oldUid ? 'owner' : 'partner' + (who ? '' : '?'), kind: m[3], id: m[4], col: m[1] + '/' + m[2] + '/' + m[3] };
}
async function convertApp(name, old, cfg) {
  const app = appOf(name), ctx = makeCtx({ ...cfg, pivot: cfg.oldUid }), s = sink(cfg.time);
  const B = app.load ? await app.load() : app.needsBlocks ? await require('../../src/migration/convert-schedule').loadBlocks() : null;      // an engine's own (ESM) import code
  app.convert(JSON.parse(JSON.stringify(old)), ctx, s, B);        // a converter works on its own copy: nothing it does can change the old data verify compares with
  const out = {}, refused = [];
  for (const p of Object.keys(s.out)) {
    if (NEVER.test(p) || !app.writes.test(p)) continue;                        // other apps' kinds and functions-only paths: never written here
    const sp = spaceOf(p, cfg); if (!sp || (sp.scope === 'household' && p.split('/')[1] !== cfg.hid)) { refused.push(p); continue; }
    if (sp.kind === 'settings' && !(app.settingsIds || []).includes(sp.id)) continue;
    out[p] = s.out[p];
  }
  return { app, ctx, B, out, reported: s.reported, refused };
}

async function plan(name, sessions, cfg, { checkExisting = true } = {}) {
  const app = appOf(name), reader = sessions[cfg.oldUid]; if (!reader) throw new Error('the old account must be signed in');
  const old = await readOld(reader.db, cfg.oldUid, app, Object.keys(cfg.people));
  const c = await convertApp(name, old, cfg);
  const items = [], cols = {};
  for (const p of Object.keys(c.out)) {
    const sp = spaceOf(p, cfg), rec = c.out[p];
    const t0 = plain(rec.createdAt), t = typeof t0 === 'string' ? t0 : typeof t0 === 'number' && t0 > 0 ? new Date(t0).toISOString() : null;
    const data = Object.assign(plain(Object.assign({}, rec)), { migratedTime: t });       // the old record's own time; createdAt becomes the copy time (rules: request.time)
    for (const k of STAMPS) delete data[k];
    // the two other fields every record the data store creates carries (data/store/stamps.js createStamps): `deleted: false` (every app
    // query and the sync ask for deleted == false, so a record without it would be invisible in the new app) and the version `v: 1`
    data.deleted = data.deleted === true; data.v = 1;
    const keys = Object.keys(data).length + STAMPS.length, bytes = Buffer.byteLength(JSON.stringify(data));
    const writer = sp.scope === 'household' ? cfg.oldUid : sp.uid;
    items.push({ path: p, ...sp, writer, data, tooBig: keys > MAX_KEYS || bytes > MAX_BYTES, badId: !/^[^/]{1,700}$/.test(sp.id) || sp.id === '.' || sp.id === '..' || /^__.*__$/.test(sp.id) });
    (cols[sp.col] = cols[sp.col] || { writer, ids: null });
  }
  // what is already there (one list per collection, read by the person who may read it)
  if (checkExisting) for (const col of Object.keys(cols)) {
    const s = sessions[cols[col].writer]; if (!s) continue;
    const got = {}; (await s.db.collection(col).get()).forEach((d) => { got[d.id] = d.data(); }); cols[col].ids = got;
  }
  for (const it of items) {
    const there = cols[it.col].ids; if (!there) { it.state = 'unknown'; continue; }
    const cur = there[it.id];
    it.state = it.tooBig ? 'tooBig' : it.badId ? 'badId' : !cur ? 'copy' : cur.migratedFrom === it.data.migratedFrom ? 'already' : 'inTheWay';
  }
  return { name, app: c.app, ctx: c.ctx, B: c.B, old, out: c.out, items, reported: c.reported, refused: c.refused, gaps: c.app.gaps || [] };
}

function table(p) {
  const rows = {};
  for (const it of p.items) { const k = it.kind + ' | ' + it.key; const r = rows[k] = rows[k] || { copy: 0, already: 0, inTheWay: 0, tooBig: 0, badId: 0, unknown: 0 }; r[it.state]++; }
  return Object.keys(rows).sort().map((k) => ({ kind: k.split(' | ')[0], space: k.split(' | ')[1], ...rows[k] }));
}

// ---- write ----
// Create-only (release review M2): each chunk is ONE transaction that reads every target first and writes only those still missing, so a
// record made meanwhile (in a released app, by another device, between the plan and the COPY prompt) is never replaced, day kinds
// included (the rules would let a set over a day record through as a "late create"). A record that appeared is kept and counted.
async function write(p, sessions, ts, { log = () => {} } = {}) {
  const todo = p.items.filter((it) => it.state === 'copy'), done = { written: 0, batches: 0, appeared: 0, already: 0 };
  const unknown = p.items.filter((it) => it.state === 'unknown'); if (unknown.length) throw new Error('sign in every person whose records are copied (' + [...new Set(unknown.map((i) => i.key))].join(', ') + ')');
  const order = p.app.order || []; todo.sort((a, b) => (order.indexOf(a.kind) + 1 || 99) - (order.indexOf(b.kind) + 1 || 99));      // e.g. To-Do lists before tasks
  const groups = {}; for (const it of todo) (groups[it.writer + '|' + it.scope] = groups[it.writer + '|' + it.scope] || []).push(it);
  for (const g of Object.keys(groups)) {
    const [writer, scope] = g.split('|'), s = sessions[writer]; if (!s) throw new Error('not signed in: ' + (writer === p.ctx.pivot ? 'owner' : 'partner'));
    const list = groups[g], size = BATCH[scope];
    for (let i = 0; i < list.length; i += size) {
      const part = list.slice(i, i + size); let r;
      try {
        r = await s.db.runTransaction(async (tx) => {
          const out = { written: 0, appeared: 0, already: 0 }, refs = part.map((it) => s.db.doc(it.path)), snaps = [];
          for (const ref of refs) snaps.push(await tx.get(ref));                       // all reads before any write (transaction rule)
          part.forEach((it, k) => {
            const cur = snaps[k];
            if (cur.exists) { if ((cur.data() || {}).migratedFrom === it.data.migratedFrom) out.already++; else out.appeared++; return; }
            tx.set(refs[k], Object.assign({}, it.data, { createdBy: writer, updatedBy: writer, createdAt: ts(), updatedAt: ts() }));
            out.written++;
          });
          return out;
        });
      } catch (e) {
        const k = [...new Set(part.map((x) => x.kind + ' (' + x.key + ')'))].join(', ');
        throw Object.assign(new Error('write refused for ' + k + ': ' + (e.code || e.message) + '. ' + done.written + ' records were written before this; run again to continue (copied records are skipped).'), { done });
      }
      done.written += r.written; done.appeared += r.appeared; done.already += r.already; done.batches++; log(done.written + ' / ' + todo.length);
    }
  }
  return done;
}

// ---- verify ----
async function verify(name, sessions, cfg) {
  const p = await plan(name, sessions, cfg);
  const missing = p.items.filter((it) => it.state === 'copy' || it.state === 'unknown').length;
  const read = {}, cols = [...new Set(p.items.map((it) => it.col))], planned = new Set(p.items.map((it) => it.path));
  for (const col of cols) {
    const it = p.items.find((x) => x.col === col), s = sessions[it.writer];
    // only THIS app's planned records: another app's copies can share a collection (e.g. settings/schedule and settings/budget)
    (await s.db.collection(col).get()).forEach((d) => { const v = d.data(); if (v && v.migratedFrom && planned.has(col + '/' + d.id)) read[col + '/' + d.id] = v; });
  }
  let same = 0, differ = 0; for (const it of p.items) { const got = read[it.path]; if (!got || got.migratedFrom !== it.data.migratedFrom) continue; if (canon(bodyOf(got)) === canon(bodyOf(it.data))) same++; else differ++; }
  const stamped = Object.keys(read).filter((k) => STAMPS.every((f) => read[k][f] != null) && read[k].createdBy === read[k].updatedBy).length;
  const newDocs = {}; for (const k of Object.keys(read)) newDocs[k] = plain(read[k]);
  const rows = [
    { name: 'Planned records found in the new app', old: p.items.filter((i) => !i.tooBig && !i.badId).length, new: p.items.filter((i) => !i.tooBig && !i.badId).length - missing },
    { name: 'Copied records identical to the conversion (content)', old: same + differ, new: same },
    { name: 'Copied records with writer stamps', old: Object.keys(read).length, new: stamped },
    { name: 'Records the new app already had (kept, not copied)', old: 0, new: p.items.filter((i) => i.state === 'inTheWay').length, info: true },
    { name: 'Records too big or with an unusable id (not copied)', old: 0, new: p.items.filter((i) => i.tooBig || i.badId).length, info: true },
    ...p.app.checks(p.old, newDocs, cfg, p.reported, p.ctx, p.B),
    ...(await require('./field-check').fieldCheck(name, p.old, newDocs, { ...p.ctx, noLogin: cfg.noLogin })),
    ...(p.app.view ? await p.app.view(p.old, newDocs, p.ctx).catch((e) => [{ name: 'App view: the app\'s own read code fails on the copied records (' + String(e && e.message || e).slice(0, 80) + ')', old: 'readable', new: 'error', pass: false }]) : []),       // what the new app shows, through its own read code
  ].map((r) => ({ ...r, pass: r.info ? true : r.pass !== undefined ? r.pass : r.old === r.new }))
    // health and money sums are compared, never printed (P-9; copiers review 2 fix 7): a safety net for any row that names one
    .map((r) => (/calor|kcal|\bml\b|money|cents|amount/i.test(r.name) && r.old !== 'hidden' ? { ...r, name: r.name + ' (not printed)', old: 'hidden', new: r.pass ? 'match' : 'differ' } : r));
  return { rows, pass: rows.every((r) => r.pass), reported: p.reported, gaps: p.gaps };
}
module.exports = { readOld, convertApp, plan, write, verify, table, plain, canon, appOf, BATCH, MAX_KEYS };
