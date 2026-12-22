// The rest of the Training engine on the store: progress extras (medals, heatmap, session chart, energy ring, steps),
// history (rows, edit, delete, undo, recently deleted), CSV export/import, backup and restore, drafts and live-session state.
// Old documents are rebuilt from the new records (one per check-in, session or cardio session), so the pure ports work unchanged.
// Delete = soft delete (the store's `deleted` flag); "recently deleted" = soft-deleted records of the last 30 days; restore = undelete.
import { addDays } from '../time/civil.js';
import { computeMedals, medalShelf, heatmap, sessionTrend, MEDAL_SEEN_KEY } from './medals.js';
import { energyRing, energyWeight, bodyStats } from './energy.js';
import { stepsBreakdown, buildCardioEntry } from './cardio.js';
import * as V from './histview.js';
import * as X from './csv.js';
import * as H from './history-edit.js';
import * as B from './backup.js';
import { progressTotals, weightTrend, cardioTotals, cardioWeekly } from './analytics.js';
import { strip, cardioDays } from './read-goals.js';
import { createLiveStore, createDraftStore, createRestStore, isoInstant } from './session.js';

const KIND = { daily: 'checkins', lift: 'workouts', cardio: 'cardio' };

export function createTools({ store, bus, today, now = Date.now, unitFor = () => 'kg', kv, profileId = 'me', startWeight = null, historyDays = 400 }) {
  const emit = (type, data) => bus && bus.emit(type, data);
  const since = (days) => [['date', '>=', addDays(today(), -days)]];
  // The person's own start weight: their programme's, else their first logged weight, else none (no estimate rather than an invented one). `startWeight` given to the engine wins (tests).
  async function startOf() {
    if (startWeight != null) return startWeight;
    const r = await store.get({ kind: 'trainingPlan', id: 'plan' }).catch(() => null), j = r && !r.deleted && r.json ? (typeof r.json === 'string' ? JSON.parse(r.json) : r.json) : null;
    if (j && j.startWeight > 0) return +j.startWeight;
    const w = await store.query('checkins', [['weight', '>', 0]], { orderBy: [['date', 'desc']] });
    return w.length ? +w[w.length - 1].weight : null;
  }
  async function logs(days = historyDays) {
    const [daily, lifts, cardio] = await Promise.all([store.query('checkins', since(days)), store.query('workouts', since(days)), store.query('cardio', since(days))]);
    return { daily, lifts, cardioRecs: cardio, cardio: cardioDays(cardio).map((d) => ({ date: d.date, entries: d.entries.map(({ _id, ...e }) => e) })) };
  }

  // ---- progress extras ----
  async function progress() {
    const { daily, lifts, cardio } = await logs(36500), t = today();   // medals are lifetime totals
    const cats = computeMedals(daily, lifts, cardio, { unitFor });
    const seen = (await kv.get(MEDAL_SEEN_KEY)) || {}, shelf = medalShelf(cats, seen);
    await kv.set(MEDAL_SEEN_KEY, shelf.seenNow);     // a new tier is flagged once, then remembered
    return { medals: cats, shelf, heatmap: heatmap(daily, lifts, cardio, t), sessions: sessionTrend(lifts) };
  }
  // Progress numbers (TRN-162/168/169): totals, weight trend, cardio totals + weekly minutes/kcal. Nutrition averages are the Diet engine's (TRN-170).
  async function analytics() {
    const { daily, lifts, cardio } = await logs(36500), sw = await startOf();
    return { totals: progressTotals(daily, lifts), weightTrend: weightTrend(daily), cardio: { ...cardioTotals(cardio, sw), weekly: cardioWeekly(cardio, sw) } };
  }
  // what the Today target bars need besides the diary totals: today's check-in and the last 8 days of lifts and cardio days
  async function targetInputs() { const { daily, lifts, cardio } = await logs(8); return { log: daily.find((d) => d.date === today()) || null, lifts, cardioDays: cardio }; }
  const bodyRec = () => store.get({ kind: 'body', id: 'stats' });
  const getBodyStats = async () => bodyStats((await bodyRec()) || {});
  async function saveBodyStats(stats) { await store.create('body', stats, { id: 'stats' }); emit('body.statsChanged', {}); }
  // intake: kcal eaten today, from the Diet engine
  async function energy({ intake = 0 } = {}) {
    const t = today(), { daily, lifts, cardioRecs } = await logs(2), log = daily.find((d) => d.date === t) || null;
    const latest = (await store.query('checkins', [['weight', '>', 0]], { orderBy: [['date', 'desc']], limit: 1 }))[0];
    const stats = await getBodyStats(), sw = await startOf();
    return energyRing({ stats, today: t, weightKg: energyWeight(log, latest && latest.weight, sw), cardioEntries: cardioRecs.filter((c) => c.date === t), liftSec: lifts.filter((l) => l.date === t).reduce((s, l) => s + (l.sessionDurationSec || 0), 0), intake, steps: log && log.steps, startWeight: sw });
  }
  async function steps(date, totalSteps) { return stepsBreakdown(totalSteps, (await store.query('cardio', [['date', '==', date]])), await startOf()); }

  // ---- history ----
  const docsOf = (recs, table) => recs.map((r) => ({ id: r.id, data: strip(r) }));
  async function load(days = 36500) {   // History reaches every record, however old
    const { daily, lifts, cardioRecs } = await logs(days);
    return { daily: docsOf(daily), lift: docsOf(lifts), cardio: cardioDays(cardioRecs).map((d) => ({ id: d.date, data: { date: d.date, entries: d.entries } })) };
  }
  const rows = async (table, f = V.defaultFilters()) => { const d = await load(); return table === 'daily' ? V.dailyRows(d, f) : table === 'lift' ? V.liftRows(d, f) : V.cardioRows(d, f); };
  async function exportCsv(table, f = V.defaultFilters()) {
    const out = X.exportCsv(table, await load(), f, { unitFor, startWeight: await startOf(), profileId, today: today() });
    if (out) emit('backup.exported', { counts: { [table]: out.count } });
    return out;
  }
  // Strong / Hevy / this app's own export -> one workout record per day and workout name. Existing records for that date and day are kept: sets are added.
  async function importCsv(text, saveWorkout) {
    const res = X.importWorkouts(text); if (res.error) return res;
    for (const w of res.records) await saveWorkout({ date: w.date, mode: 'regular', day: w.day || 'Imported', exercises: w.exercises });
    emit('backup.imported', { counts: { workouts: res.records.length } });
    return { format: res.format, workouts: res.records.length };
  }

  // restore = the store's own `restore` op (keeps createdAt/createdBy/v, clears `deleted`, logs "restored"); `extra` fields are applied after it.
  async function undelete(kind, id, extra = {}) { const ref = { kind, id }; await store.restore(ref); if (Object.keys(extra).length) await store.update(ref, extra); return ref; }
  // an op's documents -> writes on records. dir 'revert' swaps before and after.
  async function applyOp(op, dir = 'apply') {
    const from = dir === 'revert' ? op.after : op.before, to = dir === 'revert' ? op.before : op.after, kind = KIND[op.table];
    if (op.table !== 'cardio') {
      if (to == null) return store.softDelete({ kind, id: op.id });
      if (from == null) return undelete(kind, op.id, to);
      return store.update({ kind, id: op.id }, to);
    }
    const had = new Map(((from && from.entries) || []).map((e) => [e._id, e])), want = new Map(((to && to.entries) || []).map((e) => [e._id, e]));
    for (const [id, e] of had) {
      if (!want.has(id)) await store.softDelete({ kind: 'cardio', id });
      else if (JSON.stringify(want.get(id)) !== JSON.stringify(e)) { const { _id, ...rest } = want.get(id); await store.update({ kind: 'cardio', id }, rest); }
    }
    for (const [id, e] of want) if (!had.has(id)) { const { _id, ...rest } = e; if (_id && await store.get({ kind: 'cardio', id })) await undelete('cardio', id, rest); else await store.create('cardio', { ...rest, date: to.date }); }
  }
  const undo = H.createUndoSlot();
  async function apply(ops, toast) {
    if (!ops.length) return false;
    for (const o of ops) await applyOp(o, 'apply');
    undo.set(toast, ops, now()); emit('training.planChanged', {});
    return { toast, ops };
  }
  const undoLast = async () => { const ops = undo.take(now()); if (!ops) return false; for (const o of ops) await applyOp(o, 'revert'); return true; };
  async function deleteRows(table, ids, f = V.defaultFilters()) {
    const d = await load(), ops = H.opsForRows(table, ids, d), words = H.deleteWords(table, ids, d, f);
    return ops.length ? { ...(await apply(ops, words.toast)), msg: words.msg } : false;
  }
  async function deleteWeek(wk) { const d = await load(), w = H.deleteWeek(wk, d); return w.ops.length ? apply(w.ops, 'Week of ' + wk + ' deleted (' + V.histPlural(w.ops.length, 'record') + ')') : false; }
  async function editDaily(id, form) { const d = (await load()).daily.find((x) => x.id === id); return d ? apply(H.editDaily(id, d.data, form).ops, 'Daily log updated') : false; }
  async function editLift(id, rowsByExercise) { const d = (await load()).lift.find((x) => x.id === id); if (!d) return false; const res = H.editLift(id, d.data, rowsByExercise); return typeof res === 'string' ? res : apply(res.ops, res.toast); }
  async function editCardio(rowId, form) {
    const d = await load(), docId = rowId.slice(0, rowId.lastIndexOf('|')), doc = d.cardio.find((x) => x.id === docId); if (!doc) return false;
    const res = H.editCardio(rowId, doc, form); return typeof res === 'string' ? res : apply(res.ops, res.toast);
  }

  // ---- recently deleted: soft-deleted records of the last 30 days (newest 50), restore = undelete ----
  async function trashItems() {
    const out = [];
    for (const [table, kind] of Object.entries(KIND)) {
      const recs = await store.query(kind, [['deleted', '==', true]], { includeDeleted: true });
      for (const r of recs) out.push({ id: kind + '/' + r.id, kind, rid: r.id, table, docId: r.id, deletedAt: r.updatedAt, data: strip(r), ...(table === 'cardio' ? { cardioEntry: strip(r), data: { date: r.date } } : {}) });
    }
    return out.sort((a, b) => b.deletedAt - a.deletedAt);
  }
  async function trash() {
    const all = await trashItems(), gone = new Set(H.trashOverflow(all, now()));
    for (const it of all) if (gone.has(it.id)) await store.hardDelete({ kind: it.kind, id: it.rid });
    return all.filter((i) => !gone.has(i.id)).map((i) => ({ ...H.trashRow(i, now()), item: i }));
  }
  async function restore(trashId) { const [kind, ...rest] = trashId.split('/'); await undelete(kind, rest.join('/')); return true; }
  async function purge(trashId) { const [kind, ...rest] = trashId.split('/'); await store.hardDelete({ kind, id: rest.join('/') }); }
  async function purgeAll() { for (const it of await trashItems()) await store.hardDelete({ kind: it.kind, id: it.rid }); }

  // ---- backup: the old file format is only READ (one-time import); the data export is CSV ----
  // text of a backup file. confirm(message) -> bool; entries for any profile id in the file are restored into this person's records.
  async function importBackup(text, confirm = () => true, ids = [profileId]) {
    const entries = B.readBackup(text, ids), plan = B.restorePlan(entries, Object.fromEntries(ids.map((i) => [i, i])));
    if (!confirm(plan.confirm)) return 0;
    for (const batch of plan.batches) for (const e of batch) for (const r of B.toRecords(e)) await store.create(r.kind, r.data, { id: r.id });
    emit('backup.imported', { counts: { records: entries.length } });
    return entries.length;
  }
  return { progress, analytics, targetInputs, getBodyStats, saveBodyStats, energy, steps, history: { load, rows, exportCsv, importCsv, deleteRows, deleteWeek, undo: undoLast, editDaily, editLift, editCardio, trash, restore, purge, purgeAll }, importBackup,
    live: createLiveStore(kv), drafts: createDraftStore(kv), rests: createRestStore(kv), buildCardioEntry };
}
