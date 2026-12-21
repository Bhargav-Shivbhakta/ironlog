// For a RELEASED app, the old Hub's voice "add task", voice "complete chore" and the title-bar Quick add write straight into the NEW app's
// data, as the new app would write it (CEO 2026-12-21): the new engines' own builders (engines/todo/model.js newTask / newTaskId,
// engines/chores/actions.js completeChore, fair.js weightOf, engine.js logId), the data store's stamps (owner, createdBy/At, updatedBy/At,
// deleted:false, v:1), create-only (a transaction reads first). The old Hub is signed in with the shared old login; the person is the
// Hub's open profile, matched to a household member by name. Their own record is written as themselves when that is the signed-in
// account, otherwise as a household partner with the edit-history entry the rules require (users/{uid}/changes, same batch).
// io = { db (compat Firestore), uid (signed in), FieldValue, today(), now() }. Pure of the DOM; app/old-writes.js wires it into the Hub (ESM, loaded with import()).
import { newTask, newTaskId, completion, reopening } from '../engines/todo/model.js';
import { completeChore, undoCompletion } from '../engines/chores/actions.js';
import { dueNow } from '../engines/chores/plan-lite.js';
import { normalizeLite } from '../engines/chores/infer-lite.js';
import { inSeason } from '../engines/chores/season-lite.js';
import { weightOf } from '../engines/chores/fair.js';
import { logId } from '../engines/chores/engine.js';

const stamps = (io, owner) => ({ owner, createdBy: io.uid, createdAt: io.FieldValue.serverTimestamp(), updatedBy: io.uid, updatedAt: io.FieldValue.serverTimestamp(), deleted: false, v: 1 });
const clean = (o) => { const r = {}; for (const [k, v] of Object.entries(o)) if (v !== undefined) r[k] = v; return r; };

// the household and the person the open profile names (by member display name, case-insensitive); never a guess
export async function whoIs(io, profile) {
  const me = await io.db.doc('users/' + io.uid).get(), hid = me.exists ? (me.data().householdId || '') : ''; if (!hid) return { error: 'no household' };
  const ms = await io.db.collection('households/' + hid + '/members').get(), list = []; ms.forEach((d) => list.push({ uid: d.id, name: String((d.data() || {}).displayName || '') }));
  const hit = list.find((m) => m.name.trim().toLowerCase() === String(profile || '').trim().toLowerCase());
  return hit ? { hid, uid: hit.uid, self: hit.uid === io.uid, members: list } : { error: 'unknown person', hid };
}

// one write as the new app makes it. Personal space of the person: as themselves when they are signed in, otherwise as the household
// partner with the edit-history entry the rules ask for (users/{uid}/changes, same batch). Household records (owner null): a member writes.
// mode 'create' (create-only: a transaction reads first) or 'update' (a patch; createdBy/At kept). `kind` names the record kind.
async function write(io, who, { path, kind, owner }, data, mode, op) {
  const ref = io.db.doc(path), id = path.split('/').pop();
  const body = mode === 'create' ? { ...data, ...stamps(io, owner) } : { ...data, updatedBy: io.uid, updatedAt: io.FieldValue.serverTimestamp() };
  if (owner === null || who.self) {
    return io.db.runTransaction(async (tx) => { const cur = await tx.get(ref); if (mode === 'create' && cur.exists) throw new Error('exists'); if (mode === 'update' && !cur.exists) throw new Error('missing');
      if (mode === 'create') tx.set(ref, body); else tx.update(ref, body); });
  }
  const cid = 'hub' + io.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36), b = io.db.batch();
  b.set(io.db.doc('users/' + owner + '/changes/' + cid), { ...stamps(io, owner), kind, docId: id, op: op || (mode === 'create' ? 'create' : 'update'), before: null });
  if (mode === 'create') b.set(ref, { ...body, lastChangeId: cid }); else b.update(ref, { ...body, lastChangeId: cid });
  return b.commit();
}
const taskRef = (who, id, shared) => (shared ? { path: 'households/' + who.hid + '/tasks/' + id, kind: 'tasks', owner: null } : { path: 'users/' + who.uid + '/tasks/' + id, kind: 'tasks', owner: who.uid });

// a task in the new To-Do: personal (the person's own space), shared (household, owner null), or given to the other member (household,
// with them as the assignee, as the new To-Do's "give" makes it). Returns {ok, id, undo} - undo() soft-deletes it again.
export async function addTask(io, { profile, title, due = null, dueTime = null, priority = 0, shared = false, notes = '', to = null }) {
  const who = await whoIs(io, profile); if (who.error) return { ok: false, error: who.error };
  let given = null; if (to) { given = who.members.find((m) => m.name.trim().toLowerCase() === String(to).trim().toLowerCase()); if (!given) return { ok: false, error: 'unknown person' }; }
  const house = shared || !!given;
  const t = clean(newTask({ title, due, time: dueTime, pri: priority, shared: house }, { today: io.today(), me: who.uid, defaultToday: false, order: io.now() })), id = newTaskId(io.now());
  delete t.shared; if (house) t.shared = true; if (notes) t.notes = String(notes).slice(0, 1000); if (given) { t.assignees = [given.uid]; t.givenBy = who.uid; }
  const at = taskRef(who, id, house); await write(io, who, at, t, 'create');
  return { ok: true, id, path: at.path, undo: () => write(io, who, at, { deleted: true }, 'update', 'softDelete') };
}

// the best match among named things: the exact name first, then names that contain the words (or are contained in them).
// One match -> it; several -> ask (never a guess); none -> null.
export function bestMatch(list, spoken, nameOf = (x) => x.name) {
  const n = String(spoken || '').trim().toLowerCase(); if (!n) return { none: true };
  const ex = list.filter((x) => String(nameOf(x) || '').trim().toLowerCase() === n); if (ex.length === 1) return { hit: ex[0] }; if (ex.length > 1) return { ask: ex };
  const part = list.filter((x) => { const m = String(nameOf(x) || '').trim().toLowerCase(); return m && (m.includes(n) || n.includes(m)); });
  return part.length === 1 ? { hit: part[0] } : part.length ? { ask: part } : { none: true };
}
const askText = (l, nameOf) => 'Which one: ' + l.slice(0, 3).map((x) => '"' + nameOf(x) + '"').join(', ').replace(/, ([^,]*)$/, ' or $1') + '?';

// voice "complete task": the person's open tasks in the new To-Do (their own and the household's), ticked as the new To-Do ticks
// (model.js completion; a repeating task makes its next one). Returns {ok, title, undo} or {ok:false, message}.
export async function completeTaskByTitle(io, { profile, title }) {
  const who = await whoIs(io, profile); if (who.error) return { ok: false, error: who.error };
  const open = [];
  for (const [col, shared] of [['users/' + who.uid + '/tasks', false], ['households/' + who.hid + '/tasks', true]]) (await io.db.collection(col).where('done', '==', false).get()).forEach((d) => { const v = d.data(); if (v && !v.deleted && !v.done) open.push({ id: d.id, shared, ...v }); });
  const m = bestMatch(open, title, (x) => x.title);
  if (m.none) return { ok: false, error: 'no task', message: "I couldn't find an open task like " + title + '.' };
  if (m.ask) return { ok: false, error: 'ask', message: askText(m.ask, (x) => x.title) };
  const t = m.hit, live = open; if ((t.dependsOn || []).some((id) => live.some((x) => x.id === id))) return { ok: false, error: 'blocked', message: '"' + t.title + '" waits on another task first.' };
  const { id: _i, shared: _s, ...rec } = t, r = completion({ id: t.id, ...rec }, { who: who.uid, today: io.today(), nowIso: new Date(io.now()).toISOString(), newId: () => newTaskId(io.now() + 1) });
  const at = taskRef(who, t.id, t.shared); await write(io, who, at, r.patch, 'update');
  let spawnAt = null; if (r.spawn) { const { id: _x, owner: _o, createdBy, createdAt, updatedBy, updatedAt, lastChangeId, v, ...sp } = r.spawn; spawnAt = taskRef(who, r.spawnId, t.shared); await write(io, who, spawnAt, clean(sp), 'create'); }
  return { ok: true, title: t.title, undo: async () => { await write(io, who, at, reopening({ ...t, ...r.patch }, []).patch, 'update'); if (spawnAt) await write(io, who, spawnAt, { deleted: true }, 'update', 'softDelete'); } };
}

// voice "complete chore": ONLY the chores the new Chores shows as due today (plan-lite.js dueNow on the season-active chores, the
// household hold included), as the old Hub searched only choresDueToday(); exact name first, then the one best match; several -> ask.
// The tick is completeChore's entry and chore change in one transaction. Returns {ok, chore, undo} or {ok:false, message}.
export async function completeChoreByName(io, { profile, name }) {
  const who = await whoIs(io, profile); if (who.error) return { ok: false, error: who.error };
  const col = 'households/' + who.hid + '/chores', all = []; (await io.db.collection(col).get()).forEach((d) => { const v = d.data(); if (v && !v.deleted) all.push({ id: d.id, ...v }); });
  const today = io.today(); let hold = null; try { const h = await io.db.doc('households/' + who.hid + '/settings/chores').get(); hold = h.exists ? (h.data() || {}).hold || null : null; } catch (e) { hold = null; }
  const due = dueNow(all.map((c) => ({ ...normalizeLite(c), id: c.id })).filter((c) => inSeason(c, today)), today, { hold }), raw = (id) => all.find((x) => x.id === id);
  // a chore called exactly that which is NOT due today (done already, or later) is left alone: no looser match stands in for it
  const exactAll = all.filter((x) => String(x.name || '').trim().toLowerCase() === String(name || '').trim().toLowerCase());
  if (exactAll.length && !exactAll.some((x) => due.some((y) => y.id === x.id))) return { ok: false, error: 'not due', message: '"' + exactAll[0].name + '" is not due today' + (exactAll[0].lastCompleted === today ? ' (already done)' : '') + ', so I left it.' };
  const m = bestMatch(due, name);
  if (m.ask) return { ok: false, error: 'ask', message: askText(m.ask, (x) => x.name) };
  if (m.none) { const any = bestMatch(all, name); return { ok: false, error: 'not due', message: any.hit ? '"' + any.hit.name + '" is not due today, so I left it.' : "I couldn't find a chore called " + name + ' due today.' }; }
  const c = raw(m.hit.id);
  const logs = [], taken = new Set(); (await io.db.collection('households/' + who.hid + '/choreLog').where('choreId', '==', c.id).get()).forEach((d) => { const v = d.data(); taken.add(d.id); if (v && !v.deleted) logs.push({ id: d.id, ...v }); });
  const eid = logId(c.id, today, taken);                                                  // an undone (soft-deleted) entry keeps its id: never reused
  const r = completeChore(c, logs, { today, who: who.uid, id: eid, date: today }); if (r.error) return { ok: false, error: r.error, message: r.message };
  const { id: _i, ...entry } = { ...r.entry, points: weightOf(c), at: null, took: null, via: 'hub-voice' };
  const choreRef = io.db.doc(col + '/' + c.id), logRef = io.db.doc('households/' + who.hid + '/choreLog/' + eid), F = ['lastCompleted', 'snoozedUntil', 'passedBy', 'rotationIndex', 'assignedTo'];
  const diff = (a, b) => { const o = {}; for (const k of F) if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) o[k] = a[k] === undefined ? null : a[k]; return o; };
  await io.db.runTransaction(async (tx) => {
    if ((await tx.get(logRef)).exists) throw new Error('exists');
    tx.set(logRef, { ...clean(entry), ...stamps(io, null) });
    tx.update(choreRef, { ...diff(r.chore, c), updatedBy: io.uid, updatedAt: io.FieldValue.serverTimestamp() });
  });
  // undo as the new Chores undoes (engine.js undo: undoCompletion from the entry's `before`, the entry soft-deleted)
  const undo = () => io.db.runTransaction(async (tx) => {
    const cur = await tx.get(choreRef), now = cur.exists ? { id: c.id, ...cur.data() } : c, back = undoCompletion(now, [], { ...r.entry, id: eid }).chore;
    tx.update(logRef, { deleted: true, updatedBy: io.uid, updatedAt: io.FieldValue.serverTimestamp() });
    tx.update(choreRef, { ...diff(back, now), updatedBy: io.uid, updatedAt: io.FieldValue.serverTimestamp() });
  });
  return { ok: true, chore: c.name, id: eid, undo };
}
