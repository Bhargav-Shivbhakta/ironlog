// History edit, delete, undo and the "recently deleted" bin, as plain logic. Port of gym/index.html (histOpsForRows, histCommit, histDeleteRows,
// histDeleteWeek, histTrash*, histRestoreTrash, histEdit*). An op is {table, id, before, after}: after null = delete, before null = it did not exist.
// Same document shapes as histview.js. The store adapter (engine.js) turns these into soft deletes and updates.
import { histCardioEntries, histLiftView, histPlural, histWeekEnd, histDateOf, cardioRows, timeAgo } from './histview.js';

export const UNDO_MS = 7000, UNDO_TOAST_MS = 3500;
export const TRASH_LIMIT = 50, TRASH_DAYS = 30, COMMIT_BATCH = 400;
const find = (data, table, id) => data[table].find((d) => d.id === id) || null;
const op = (table, id, before, after) => ({ table, id, before, after });
const cut = (rid) => { const c = rid.lastIndexOf('|'); return [rid.slice(0, c), parseInt(rid.slice(c + 1), 10)]; };

// Rows -> ops. A cardio row is one session of a day document: the rest of the day stays, an empty day is deleted.
export function opsForRows(table, rowIds, data) {
  if (table !== 'cardio') return rowIds.map((id) => { const d = find(data, table, id); return d ? op(table, id, d.data, null) : null; }).filter(Boolean);
  const byDoc = {};
  for (const rid of rowIds) { const [docId, i] = cut(rid); (byDoc[docId] = byDoc[docId] || new Set()).add(i); }
  return Object.keys(byDoc).map((docId) => {
    const doc = find(data, 'cardio', docId); if (!doc) return null;
    const remaining = histCardioEntries(doc.data).filter((e, i) => !byDoc[docId].has(i));
    return op('cardio', docId, doc.data, remaining.length ? { date: doc.data.date || docId, entries: remaining } : null);
  }).filter(Boolean);
}
// The writes of an op list in order, in chunks of 400: dir 'apply' writes `after`, 'revert' writes `before`; null deletes.
export function commitPlan(ops, dir) {
  const writes = ops.map((o) => ({ table: o.table, id: o.id, value: dir === 'revert' ? o.before : o.after }));
  const batches = []; for (let i = 0; i < writes.length; i += COMMIT_BATCH) batches.push(writes.slice(i, i + COMMIT_BATCH));
  return batches.map((b) => b.map((w) => ({ ...w, delete: w.value == null })));
}
// The words for deleting selected rows. f: filters (needed to find a single cardio row).
export function deleteWords(table, rowIds, data, f) {
  if (rowIds.length === 1) {
    const id = rowIds[0];
    if (table === 'daily') return { msg: 'Delete the daily log for ' + id + '?', toast: 'Daily log deleted' };
    if (table === 'lift') {
      const w = histLiftView(find(data, 'lift', id).data), sets = w.exercises.reduce((s, e) => s + (e.sets || []).length, 0);
      return { msg: 'Delete the ' + (w.day || '') + ' ' + (w.mode === 'period' ? '(Period) ' : '') + 'workout on ' + (w.date || id.split(':')[0]) + '? (' + histPlural(w.exercises.length, 'exercise') + ', ' + histPlural(sets, 'set') + ')', toast: 'Workout deleted' };
    }
    const row = cardioRows(data, f).find((r) => r.rowId === id);
    return { msg: 'Delete this ' + ((row && row.e.machine) || 'cardio') + ' session' + (row && row.e.duration ? ' (' + row.e.duration + ' min)' : '') + ' on ' + (row ? row.date : '') + '?', toast: 'Cardio session deleted' };
  }
  const noun = { daily: ['daily log', 'daily logs'], lift: ['workout', 'workouts'], cardio: ['cardio session', 'cardio sessions'] }[table];
  return { msg: 'Delete ' + rowIds.length + ' selected ' + noun[1] + '?', toast: histPlural(rowIds.length, noun[0], noun[1]) + ' deleted' };
}
// Delete a whole week (Mon-Sun key wk): everything in all three tables, filters ignored.
export function deleteWeek(wk, data) {
  const end = histWeekEnd(wk), inWeek = (table, d) => { const x = histDateOf(table, d); return x >= wk && x <= end; };
  const daily = data.daily.filter((d) => inWeek('daily', d)), lift = data.lift.filter((d) => inWeek('lift', d)), cardio = data.cardio.filter((d) => inWeek('cardio', d));
  const ops = [].concat(daily.map((d) => op('daily', d.id, d.data, null)), lift.map((d) => op('lift', d.id, d.data, null)), cardio.map((d) => op('cardio', d.id, d.data, null)));
  return {
    ops, counts: { daily: daily.length, lift: lift.length, cardio: cardio.reduce((s, d) => s + histCardioEntries(d.data).length, 0) },
    trashItems: [].concat(daily.map((d) => ({ table: 'daily', docId: d.id, data: d.data })), lift.map((d) => ({ table: 'lift', docId: d.id, data: d.data })), cardio.map((d) => ({ table: 'cardio', docId: d.id, data: d.data }))),
  };
}

// ---- recently deleted: a copy of every real delete, kept 30 days / 50 items. A single cardio session keeps just its entry, so restoring
// it does not overwrite what was logged that day since. ----
export function trashItemsForRows(table, rowIds, data) {
  if (table !== 'cardio') return rowIds.map((id) => { const d = find(data, table, id); return d ? { table, docId: id, data: d.data } : null; }).filter(Boolean);
  return rowIds.map((rid) => {
    const [docId, idx] = cut(rid), doc = find(data, 'cardio', docId); if (!doc) return null;
    const entry = histCardioEntries(doc.data)[idx]; if (!entry) return null;
    return { table: 'cardio', docId, data: { date: doc.data.date || docId }, cardioEntry: entry };
  }).filter(Boolean);
}
// items: [{id, deletedAt, ...}] -> ids to delete for good: past the 50 newest, or older than 30 days
export function trashOverflow(items, now) {
  const sorted = items.slice().sort((a, b) => b.deletedAt - a.deletedAt), cutoff = now - TRASH_DAYS * 86400000;
  return sorted.filter((d, i) => i >= TRASH_LIMIT || d.deletedAt < cutoff).map((d) => d.id);
}
export function trashLabel(item) {
  if (item.table === 'daily') return 'Daily log · ' + (item.data.date || item.docId);
  if (item.table === 'lift') {
    const w = item.data, sets = (w.exercises || []).reduce((s, e) => s + (e.sets || []).length, 0);
    return (w.day || 'Workout') + ' · ' + (w.date || item.docId.split(':')[0]) + ' · ' + histPlural((w.exercises || []).length, 'exercise') + ', ' + histPlural(sets, 'set');
  }
  if (item.cardioEntry) return (item.cardioEntry.machine || 'Cardio') + ' · ' + (item.data.date || item.docId) + (item.cardioEntry.duration ? ' · ' + item.cardioEntry.duration + ' min' : '');
  return 'Cardio day · ' + (item.data.date || item.docId) + ' · ' + histPlural((item.data.entries || []).length, 'session');
}
export const trashRow = (item, now) => ({ id: item.id, label: trashLabel(item), ago: timeAgo(item.deletedAt, now) });
// What to write to restore an item. existingCardioDay: the day's current cardio document (or null) so the session is added to it.
export function restoreWrite(item, existingCardioDay) {
  if (item.cardioEntry) {
    const entries = existingCardioDay && Array.isArray(existingCardioDay.entries) ? existingCardioDay.entries.slice() : [];
    entries.push(item.cardioEntry);
    return { table: 'cardio', id: item.docId, value: { date: item.data.date || item.docId, entries } };
  }
  return { table: item.table, id: item.docId, value: item.data };
}

// ---- the 7-second undo toast: one slot; a new delete replaces the last ----
export function createUndoSlot() {
  let slot = null;
  return {
    set(msg, ops, now) { slot = { msg, ops: ops || null, until: now + (ops ? UNDO_MS : UNDO_TOAST_MS) }; return slot; },
    take(now) { const s = slot; slot = null; return s && s.ops && now <= s.until ? s.ops : null; },
    peek: () => slot,
  };
}

// ---- edits: each returns {ops, toast}, or a message string when the input is not valid ----
// d: the stored daily doc, form: {weight, waist, steps, sleep, water, notes} strings
export function editDaily(id, d, form) {
  const water = parseFloat(form.water) || 0;
  const next = { ...d, weight: parseFloat(form.weight) || null, waist: parseFloat(form.waist) || null, steps: parseInt(form.steps) || null, sleep: parseFloat(form.sleep) || null, water, notes: form.notes || '' };
  return { ops: [op('daily', id, d, next)], toast: 'Daily log updated' };
}
// rows: per exercise (in order), a list of {set: original index, w, r} strings. Both blank drops the set; one blank is an error.
export function editLift(id, raw, rows) {
  const w = histLiftView(raw), exercises = [];
  for (let ei = 0; ei < w.exercises.length; ei++) {
    const e = w.exercises[ei], sets = [];
    for (const row of rows[ei] || []) {
      const orig = (e.sets || [])[row.set] || {}, wr = String(row.w).trim(), rr = String(row.r).trim();
      if (wr === '' && rr === '') continue;
      if (wr === '' || rr === '') return e.name + ' set ' + (row.set + 1) + ' needs both weight and reps (or clear both to remove it).';
      sets.push({ ...orig, weight: parseFloat(wr), reps: parseInt(rr) });
    }
    if (sets.length) exercises.push({ ...e, sets });
  }
  if (!exercises.length) return 'That would leave no sets — use the delete button on the row instead.';
  return { ops: [op('lift', id, raw, { ...raw, exercises })], toast: 'Workout updated' };
}
export function editCardio(rowId, doc, form) {
  const [docId, idx] = cut(rowId), entries = histCardioEntries(doc.data), e = entries[idx];
  const machine = String(form.machine || '').trim();
  if (!machine) return 'Machine name is required.';
  const next = entries.slice(); next[idx] = { ...e, machine, duration: parseFloat(form.duration) || null, speed: parseFloat(form.speed) || null, incline: parseFloat(form.incline) || null, notes: form.notes || '' };
  // hand-typed watch fields: changed only when the form carries them
  for (const k of ['distance', 'elevation', 'activeCal', 'totalCal', 'avgHr']) if (k in form) next[idx][k] = parseFloat(form[k]) || null;
  for (const k of ['avgPace', 'effort']) if (k in form) next[idx][k] = String(form[k] ?? '').trim() || null;
  return { ops: [op('cardio', docId, doc.data, { date: doc.data.date || docId, entries: next })], toast: 'Cardio session updated' };
}
