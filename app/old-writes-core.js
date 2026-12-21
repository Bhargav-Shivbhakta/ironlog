// For a RELEASED app, the old Hub's voice "add task", voice "complete chore" and the title-bar Quick add write straight into the NEW app's
// data, as the new app would write it (CEO 2026-12-21): the new engines' own builders (engines/todo/model.js newTask / newTaskId,
// engines/chores/actions.js completeChore, fair.js weightOf, engine.js logId), the data store's stamps (owner, createdBy/At, updatedBy/At,
// deleted:false, v:1), create-only (a transaction reads first). The old Hub is signed in with the shared old login; the person is the
// Hub's open profile, matched to a household member by name. Their own record is written as themselves when that is the signed-in
// account, otherwise as a household partner with the edit-history entry the rules require (users/{uid}/changes, same batch).
// io = { db (compat Firestore), uid (signed in), FieldValue, today(), now() }. Pure of the DOM; app/old-writes.js wires it into the Hub (ESM, loaded with import()).
import { newTask, newTaskId } from '../engines/todo/model.js';
import { completeChore } from '../engines/chores/actions.js';
import { weightOf } from '../engines/chores/fair.js';
import { logId } from '../engines/chores/engine.js';

const stamps = (io, owner) => ({ owner, createdBy: io.uid, createdAt: io.FieldValue.serverTimestamp(), updatedBy: io.uid, updatedAt: io.FieldValue.serverTimestamp(), deleted: false, v: 1 });
const clean = (o) => { const r = {}; for (const [k, v] of Object.entries(o)) if (v !== undefined) r[k] = v; return r; };

// the household and the person the open profile names (by member display name, case-insensitive); never a guess
export async function whoIs(io, profile) {
  const me = await io.db.doc('users/' + io.uid).get(), hid = me.exists ? (me.data().householdId || '') : ''; if (!hid) return { error: 'no household' };
  const ms = await io.db.collection('households/' + hid + '/members').get(), list = []; ms.forEach((d) => list.push({ uid: d.id, name: String((d.data() || {}).displayName || '') }));
  const hit = list.find((m) => m.name.trim().toLowerCase() === String(profile || '').trim().toLowerCase());
  return hit ? { hid, uid: hit.uid, self: hit.uid === io.uid } : { error: 'unknown person', hid };
}

// a task in the new To-Do: personal (the person's own space) or shared (household, owner null)
export async function addTask(io, { profile, title, due = null, dueTime = null, priority = 0, shared = false }) {
  const who = await whoIs(io, profile); if (who.error) return { ok: false, error: who.error };
  const t = clean(newTask({ title, due, time: dueTime, pri: priority, shared }, { today: io.today(), me: who.uid, defaultToday: false, order: io.now() })), id = newTaskId(io.now());
  delete t.shared; if (shared) t.shared = true;
  const path = shared ? 'households/' + who.hid + '/tasks/' + id : 'users/' + who.uid + '/tasks/' + id, ref = io.db.doc(path);
  const rec = { ...t, ...stamps(io, shared ? null : who.uid) };
  if (shared || who.self) await io.db.runTransaction(async (tx) => { if ((await tx.get(ref)).exists) throw new Error('exists'); tx.set(ref, rec); });
  else {                                                                                   // the partner's own space: record + its history entry, one batch
    const cid = 'hub' + id, b = io.db.batch();
    b.set(io.db.doc('users/' + who.uid + '/changes/' + cid), { ...stamps(io, who.uid), kind: 'tasks', docId: id, op: 'create', before: null });
    b.set(ref, { ...rec, lastChangeId: cid }); await b.commit();
  }
  return { ok: true, id, path };
}

// a chore done today in the new Chores: the chore by name (exact, then contained), completeChore's entry and chore change, one transaction
export async function completeChoreByName(io, { profile, name }) {
  const who = await whoIs(io, profile); if (who.error) return { ok: false, error: who.error };
  const col = 'households/' + who.hid + '/chores', all = []; (await io.db.collection(col).get()).forEach((d) => { const v = d.data(); if (v && !v.deleted) all.push({ id: d.id, ...v }); });
  const n = String(name || '').trim().toLowerCase();
  const c = all.find((x) => String(x.name || '').toLowerCase() === n) || all.find((x) => { const m = String(x.name || '').toLowerCase(); return m && (m.includes(n) || n.includes(m)); });
  if (!c) return { ok: false, error: 'no chore' };
  const today = io.today(), logs = []; (await io.db.collection('households/' + who.hid + '/choreLog').where('choreId', '==', c.id).get()).forEach((d) => { const v = d.data(); if (v && !v.deleted) logs.push({ id: d.id, ...v }); });
  const eid = logId(c.id, today, new Set(logs.map((h) => h.id)));
  const r = completeChore(c, logs, { today, who: who.uid, id: eid, date: today }); if (r.error) return { ok: false, error: r.error, message: r.message };
  const { id: _i, ...entry } = { ...r.entry, points: weightOf(c), at: null, took: null, via: 'hub-voice' };
  const choreRef = io.db.doc(col + '/' + c.id), logRef = io.db.doc('households/' + who.hid + '/choreLog/' + eid);
  const change = {}; for (const k of ['lastCompleted', 'snoozedUntil', 'passedBy', 'rotationIndex', 'assignedTo']) if (JSON.stringify(r.chore[k]) !== JSON.stringify(c[k])) change[k] = r.chore[k] === undefined ? null : r.chore[k];
  await io.db.runTransaction(async (tx) => {
    if ((await tx.get(logRef)).exists) throw new Error('exists');
    tx.set(logRef, { ...clean(entry), ...stamps(io, null) });
    tx.update(choreRef, { ...change, updatedBy: io.uid, updatedAt: io.FieldValue.serverTimestamp() });
  });
  return { ok: true, chore: c.name, id: eid };
}
