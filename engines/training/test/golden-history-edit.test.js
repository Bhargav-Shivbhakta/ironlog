// Golden: history tables, filters, CSV export, delete, week delete, trash, restore, edits equal the live gym/index.html code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLive, haveLive } from './live.js';
import * as V from '../histview.js';
import * as X from '../csv.js';
import { parseCsv } from '../csv.js';
import * as H from '../history-edit.js';
import { rng, keyOf, NAME_LIST } from './fixtures.js';

const opt = { skip: !haveLive };
let n = 0; const same = (a, b, m) => { n++; assert.deepEqual(JSON.parse(JSON.stringify(a ?? null)), JSON.parse(JSON.stringify(b ?? null)), m); };
const NOW = Date.parse('2026-06-15T12:00:00');
class FixedDate extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }

function makeData(seed) {
  const r = rng(seed), day = (i) => keyOf(Date.parse('2026-06-15T00:00:00Z') - i * 86400000), data = { daily: [], lift: [], cardio: [] };
  const used = new Set();
  for (let i = 0; i < 40; i++) {
    const date = day(Math.floor(r() * 70)); if (used.has('d' + date)) continue; used.add('d' + date);
    data.daily.push({ id: date, data: { date, day: r() < .5 ? ['Monday', 'Friday'][Math.floor(r() * 2)] : undefined, weight: r() < .8 ? 70 + Math.floor(r() * 50) / 10 : null, waist: 80, steps: 5000 + Math.floor(r() * 5000), sleep: 7, water: 2.5, energy: 6, hunger: 3, adherence: 70, notes: ['', 'felt good', '=SUM(A1)', 'said "hi", then left', '-5 is a note', 'line\nbreak', "@home"][Math.floor(r() * 7)], habits: { workout: r() < .5 } } });
  }
  for (let i = 0; i < 45; i++) {
    const date = day(Math.floor(r() * 70)), mode = r() < .2 ? 'period' : 'regular', dn = ['Monday', 'Wednesday', 'Friday'][Math.floor(r() * 3)], id = `${date}:${mode}:${dn}`;
    if (used.has(id)) continue; used.add(id);
    const exercises = Array.from({ length: Math.floor(r() * 4) }, () => { const nm = NAME_LIST[Math.floor(r() * 8)]; return { id: 'a-' + nm.length, name: nm, sets: Array.from({ length: Math.floor(r() * 4) }, () => ({ weight: 20 + Math.floor(r() * 8) * 5, reps: 5 + Math.floor(r() * 6), effort: r() < .5 ? [3, 6, 9, 5, 8][Math.floor(r() * 5)] : undefined })) }; });
    data.lift.push({ id, data: r() < .1 ? { date, day: dn, mode } : { date, day: dn, mode, exercises, sessionDurationSec: r() < .5 ? 3600 + Math.floor(r() * 1000) : undefined } });
  }
  for (let i = 0; i < 25; i++) {
    const date = day(Math.floor(r() * 70)); if (used.has('c' + date)) continue; used.add('c' + date);
    const mk = () => ({ machine: ['Treadmill walk', 'Outdoor run', 'Rowing machine', 'Bike'][Math.floor(r() * 4)], duration: [20, 45][Math.floor(r() * 2)], speed: 4, incline: 2, notes: r() < .3 ? 'easy, nice' : '', activeCal: r() < .3 ? 150 : undefined, effort: r() < .4 ? 6 : undefined });
    data.cardio.push({ id: date, data: r() < .15 ? { date, ...mk() } : { date, entries: Array.from({ length: 1 + Math.floor(r() * 3) }, mk) } });
  }
  return data;
}
const FILTERS = (r, seed) => ({ from: r() < .4 ? '2026-05-01' : '', to: r() < .4 ? '2026-06-10' : '', search: ['', 'monday', 'squat', 'run', 'good'][Math.floor(r() * 5)], sort: r() < .5 ? 'asc' : 'desc', day: r() < .3 ? 'Monday' : 'all', workout: r() < .3 ? NAME_LIST[0] : 'all' });
const unitFor = (id) => (id.length % 2 ? 'kg' : 'lb');
function liveCtx(data, f, extra = {}) {
  return loadLive(['DAY_NAMES', 'pad2', 'fmtDate', 'dayNameFor', 'exKey', 'EFFORT_LEVELS', 'effortBucket', 'effortLabelFor', 'estimateCardioKcal', 'estimateCardioKcalForSegments', 'estimateCardioSteps', 'segmentsForEntry', 'cardioKcalForEntry',
    'histCardioEntries', 'histDateOf', 'histLiftView', 'histUnit', 'histInRange', 'histCmp', 'histWeekKey', 'histWeekEnd', 'histPlural', 'histMatchesSearch', 'histDailyRows', 'histLiftRowsInRange', 'histLiftRows', 'histCardioRows', 'histGroupByWeek', 'histIsWeekOpen', 'histCsvCell', 'histExportCsv', 'populateHistoryFilters', 'histFindDoc', 'HIST_COL', 'histShortDate', 'histWeekLabel', 'histTimeAgo', 'histTrashLabel', 'histOp', 'histOpsForRows', 'histTrashItemsForRows', 'histCommit', 'histDeleteRows', 'histDeleteWeek', 'histRestoreTrash', 'histEditDaily', 'histEditLift', 'histEditCardio', 'HIST_UNDO_NOTE'], {
    histData: data, histFrom: f.from, histTo: f.to, histSearch: f.search, histSort: f.sort, historyDayFilter: f.day, historyWorkoutFilter: f.workout, histWeekOpen: { daily: {}, lift: {}, cardio: {} },
    unitForExercise: unitFor, activeProfile: { id: 'p1', program: { startWeight: 80 } }, todayStr: () => '2026-06-15', escHtml: (s) => s, Date: FixedDate, showHistToast() {}, setTimeout() {}, userCol: (name) => ({ col: name, doc: (id) => ({ col: name, id }) }),
    ...extra });
}

test('golden history view: rows, filters, sort, week groups, open state, dropdown options', opt, () => {
  const r = rng(61);
  for (let seed = 1; seed <= 40; seed++) {
    const data = makeData(seed), f = FILTERS(r, seed), els = {}, L = liveCtx(data, f, { document: { getElementById: (id) => (els[id] = els[id] || { innerHTML: '', onchange: null }) } });
    const strip = (rows) => rows.map((x) => ({ rowId: x.rowId, date: x.date, idx: x.idx }));
    same(strip(V.dailyRows(data, f)), strip(L.histDailyRows()), 'daily ' + seed); same(strip(V.liftRows(data, f)), strip(L.histLiftRows()), 'lift ' + seed); same(strip(V.cardioRows(data, f)), strip(L.histCardioRows()), 'cardio ' + seed);
    const lr = L.histLiftRows(), vr = V.liftRows(data, f);
    same(V.groupByWeek(vr).map((g) => [g.key, g.rows.map((x) => x.rowId)]), L.histGroupByWeek(lr).map((g) => [g.key, g.rows.map((x) => x.rowId)]));
    for (const d of ['2026-06-14', '2026-06-15', '2026-06-08', '2024-02-29']) { same(V.histWeekKey(d), L.histWeekKey(d)); same(V.histWeekEnd(V.histWeekKey(d)), L.histWeekEnd(L.histWeekKey(d))); }
    for (let i = 0; i < 4; i++) for (const open of [{}, { '2026-06-08': false, '2026-06-01': true }]) { L.histWeekOpen.lift = open; same(V.isWeekOpen(open, f, '2026-06-08', i), L.histIsWeekOpen('lift', '2026-06-08', i)); same(V.isWeekOpen(open, f, '2026-06-01', i), L.histIsWeekOpen('lift', '2026-06-01', i)); }
    const lifts = L.histLiftRowsInRange().map((x) => x.w); L.populateHistoryFilters(lifts);
    const o = V.liftFilterOptions(lifts, f), html = els['history-day-filter'].innerHTML + '|' + els['history-workout-filter'].innerHTML;
    same(html.match(/value="([^"]*)"/g).map((x) => x.slice(7, -1)), ['all', ...o.days, 'all', ...o.workouts], 'filters ' + seed);
    same(L.historyDayFilter, o.day); same(L.historyWorkoutFilter, o.workout);
    for (const k of [0, 1, 2]) same(V.histPlural(k, 'set'), L.histPlural(k, 'set')); same(V.histPlural(2, 'daily log', 'daily logs'), L.histPlural(2, 'daily log', 'daily logs'));
    for (const ts of [NOW, NOW - 30000, NOW - 5 * 60000, NOW - 3 * 3600000, NOW - 3 * 86400000, NOW - 86400000 * 29]) same(V.timeAgo(ts, NOW), L.histTimeAgo(ts));
  }
});
test('golden CSV: cell escaping and the three exports (text, row count, file name) with every filter', opt, () => {
  const r = rng(62), cells = ['', null, undefined, 0, 5, 'a', 'a,b', 'say "x"', 'l1\nl2', '=1+1', '+7', '-3', '-abc', '@x', '5', '-5', ' =x', '＝'];
  const L0 = liveCtx({ daily: [], lift: [], cardio: [] }, V.defaultFilters());
  // one intended difference (security review L2): the live app left a formula behind a leading space (' =x'); the shared neutraliser
  // (core/text/csv.js) gives it the apostrophe too. Every other cell is the same as the live app.
  for (const c of cells) if (c !== ' =x') same(X.csvCell(c), L0.histCsvCell(c), String(c));
  same(X.csvCell(' =x'), "' =x", 'a formula after a space is neutralised'); same(L0.histCsvCell(' =x'), ' =x', 'what the live app did');
  for (let seed = 1; seed <= 40; seed++) for (const table of ['daily', 'lift', 'cardio']) {
    const data = makeData(seed), f = FILTERS(r, seed), cap = { toasts: [] }, el = {};
    const L = liveCtx(data, f, { showHistToast: (m) => cap.toasts.push(m), Blob: class { constructor(p) { cap.csv = p[0]; } }, URL: { createObjectURL: () => 'u', revokeObjectURL() {} }, document: { createElement: () => el, body: { appendChild() {} } } });
    el.click = () => {}; el.remove = () => {};
    L.histExportCsv(table);
    const mine = X.exportCsv(table, data, f, { unitFor, startWeight: 80, profileId: 'p1', today: '2026-06-15' });
    if (!mine) { same(cap.toasts[0], 'Nothing to export with the current filters.'); assert.equal(cap.csv, undefined); continue; }
    const liveCsv = table === 'daily' ? X.toCsv(X.HEADERS.daily, parseCsv(cap.csv).slice(1).map((r) => r.filter((_, i) => i !== 9))) : cap.csv;   // adherence % column is dropped (CEO)
    assert.equal(mine.csv, liveCsv, `${table} ${seed}`); same(mine.filename, el.download); same('Exported ' + V.histPlural(mine.count, 'row') + ' ✓', cap.toasts[0]);
  }
  console.log('golden history/csv comparisons so far:', n);
});

// ---- delete, week delete, trash, restore, edits ----
const refOf = (name) => ({ col: name, doc: (id) => ({ col: name, id }) });
function opCtx(data, extra = {}) {
  const cap = { applied: [], trash: [], batches: [], sets: [], deletes: [] };
  const L = liveCtx(data, V.defaultFilters(), {
    userCol: (name) => ({ ...refOf(name), orderBy: () => ({ get: async () => cap.snap }), doc: (id) => ({ col: name, id: id ?? 'new', get: async () => cap.existing(name, id), set: async (v) => { cap.sets.push([name, id, v]); }, delete: async () => { cap.deletes.push([name, id]); } }) }),
    histApply: (ops, msg, toast) => { cap.applied.push({ ops, msg, toast }); return Promise.resolve(true); },
    histWriteTrash: async (items) => { cap.trash.push(items); }, loadHistTrash: async () => {}, renderHistTrash() {}, histBulk: { daily: { ids: new Set(), on: false }, lift: { ids: new Set(), on: false }, cardio: { ids: new Set(), on: false } }, histUpdateBulkBar() {}, histRenderTable() {},
    db: { batch: () => ({ set(ref, v) { cap.batches.push(['set', ref.col, ref.id, v]); }, delete(ref) { cap.batches.push(['delete', ref.col ?? ref.ref?.col, ref.id ?? ref.ref?.id]); }, commit: async () => {} }) },
    FsCache: { invalidateAll() {} }, renderHistory: async () => {}, histTrashCache: [], ...extra });
  return { L, cap };
}
const tick = () => new Promise((r) => setTimeout(r, 0));
test('golden delete rows: ops (before/after), confirm words, trash items for daily, workout, bulk and single cardio sessions', opt, async () => {
  const r = rng(63);
  for (let seed = 1; seed <= 40; seed++) {
    const data = makeData(seed), { L, cap } = opCtx(data);
    for (const table of ['daily', 'lift', 'cardio']) {
      const rowsAll = table === 'cardio' ? V.cardioRows(data, V.defaultFilters()).map((x) => x.rowId) : data[table].map((d) => d.id);
      for (const k of [1, 1, 2, 3]) {
        const ids = rowsAll.filter(() => r() < 0.3).slice(0, k); if (!ids.length && rowsAll.length) ids.push(rowsAll[0]); if (!ids.length) continue;
        const ids2 = k > 1 && ids.length < 2 ? ids : ids.slice(0, k);
        cap.applied.length = 0; cap.trash.length = 0;
        L.histDeleteRows(table, ids2); await tick(); await tick();
        const ops = H.opsForRows(table, ids2, data), words = H.deleteWords(table, ids2, data, V.defaultFilters());
        const liveOps = cap.applied[0] ? cap.applied[0].ops.map((o) => ({ table: Object.keys(L.HIST_COL).find((t) => L.HIST_COL[t] === o.ref.col), id: o.ref.id, before: o.before, after: o.after })) : [];
        same(ops, liveOps, `ops ${table} ${seed}`);
        if (cap.applied[0]) { same(words.msg + L.HIST_UNDO_NOTE, cap.applied[0].msg); same(words.toast, cap.applied[0].toast); same(H.trashItemsForRows(table, ids2, data), cap.trash[0] || []); }
        // commit chunks
        const big = Array.from({ length: 905 }, (_, i) => ({ table, id: 'x' + i, before: { a: 1 }, after: i % 2 ? null : { a: 2 } }));
        for (const dir of ['apply', 'revert']) { cap.batches.length = 0; await L.histCommit(big.map((o) => ({ ref: { col: L.HIST_COL[table], id: o.id }, before: o.before, after: o.after })), dir); const plan = H.commitPlan(big, dir); same(plan.map((b) => b.length), [400, 400, 105]); same(plan.flat().map((w) => [w.delete ? 'delete' : 'set', L.HIST_COL[w.table], w.id, w.delete ? undefined : w.value]), cap.batches.map((b) => [b[0], b[1], b[2], b[3]])); }
      }
    }
  }
});
test('golden delete week: ops, counts, message numbers, trash items', opt, async () => {
  for (let seed = 1; seed <= 40; seed++) {
    const data = makeData(seed), { L, cap } = opCtx(data);
    for (const wk of ['2026-06-08', '2026-05-25', '2026-04-27', '2026-01-05']) {
      cap.applied.length = 0; cap.trash.length = 0;
      L.histDeleteWeek(wk); await tick(); await tick();
      const mine = H.deleteWeek(wk, data);
      if (!mine.ops.length) { assert.equal(cap.applied.length, 0); continue; }
      same(mine.ops, cap.applied[0].ops.map((o) => ({ table: Object.keys(L.HIST_COL).find((t) => L.HIST_COL[t] === o.ref.col), id: o.ref.id, before: o.before, after: o.after })));
      const m = cap.applied[0].msg; same([+/• (\d+) daily log/.exec(m)[1], +/• (\d+) workout/.exec(m)[1], +/• (\d+) cardio session/.exec(m)[1]], [mine.counts.daily, mine.counts.lift, mine.counts.cardio]);
      same(cap.applied[0].toast, 'Week of ' + L.histShortDate(wk) + ' deleted (' + V.histPlural(mine.ops.length, 'record') + ')'); same(mine.trashItems, cap.trash[0]);
    }
  }
});
test('golden trash: trim policy, labels, restore writes (whole document and single cardio session)', opt, async () => {
  const r = rng(64);
  for (let seed = 1; seed <= 30; seed++) {
    const items = Array.from({ length: [3, 49, 50, 51, 60, 80][seed % 6] }, (_, i) => ({ id: 't' + i, table: 'daily', docId: 'd' + i, data: {}, deletedAt: NOW - Math.floor(r() * 45 * 86400000) }));
    const cap = { deletes: [] }, docs = items.slice().sort((a, b) => b.deletedAt - a.deletedAt).map((it) => ({ id: it.id, data: () => it, ref: { id: it.id } }));
    const L = loadLive(['HIST_TRASH_LIMIT', 'HIST_TRASH_DAYS', 'histTrimTrash'], { Date: FixedDate, userCol: () => ({ orderBy: () => ({ get: async () => ({ forEach: (cb) => docs.forEach(cb) }) }) }), db: { batch: () => ({ delete: (ref) => cap.deletes.push(ref.id), commit: async () => {} }) } });
    await L.histTrimTrash();
    same(H.trashOverflow(items, NOW).sort(), cap.deletes.sort(), 'trim ' + seed);
  }
  const data = makeData(5), { L, cap } = opCtx(data, { Date: FixedDate });
  const shown = [{ table: 'daily', docId: '2026-06-01', data: { date: '2026-06-01' } }, { table: 'lift', docId: '2026-06-01:regular:Monday', data: { date: '2026-06-01', day: 'Monday', exercises: [{ sets: [1, 2] }, { sets: [1] }] } }, { table: 'lift', docId: 'x:y', data: {} }, { table: 'cardio', docId: '2026-06-01', data: { date: '2026-06-01', entries: [1, 2] } }, { table: 'cardio', docId: '2026-06-01', data: { date: '2026-06-01' }, cardioEntry: { machine: 'Bike', duration: 30 } }, { table: 'cardio', docId: '2026-06-02', data: {}, cardioEntry: {} }];
  for (const it of shown) same(H.trashLabel(it), L.histTrashLabel(it));
  for (const [i, it] of shown.entries()) {
    const full = { ...it, id: 'tr' + i }; L.histTrashCache = [full]; cap.sets.length = 0; cap.deletes.length = 0;
    const existing = it.cardioEntry ? (i % 2 ? null : { entries: [{ machine: 'old' }] }) : null;
    cap.existing = () => ({ exists: !!existing, data: () => existing });
    await L.histRestoreTrash('tr' + i);
    const w = H.restoreWrite(full, existing);
    same([L.HIST_COL[w.table], w.id, w.value], cap.sets[0], 'restore ' + i); same(cap.deletes[0], ['trash', 'tr' + i]);
  }
});
test('golden edits: daily, workout and cardio edit forms give the same ops and error messages', opt, () => {
  const r = rng(65);
  for (let seed = 1; seed <= 30; seed++) {
    const data = makeData(seed), form = { weight: ['', '71.5', '0'][seed % 3], waist: '80.2', steps: '7000.9', sleep: '', water: ['', '2.4'][seed % 2], notes: ['', 'ok'][seed % 2] };
    // daily
    for (const doc of data.daily.slice(0, 5)) {
      let onSave; const L = liveCtx(data, V.defaultFilters(), { histOpenModal: (t, s, b, f) => { onSave = f; }, histOp: undefined, calcAdherence: () => 0, document: { getElementById: (id) => ({ value: form[id.slice(3)] ?? '' }) } });
      loadInto(L, ['histOp']); L.histEditDaily(doc.id);
      const noAdh = (o) => { const { adherence: _a, ...rest } = o.after || {}; return o.after ? rest : o.after; };   // adherence recompute dropped (CEO)
      const res = onSave(), mine = H.editDaily(doc.id, doc.data, form);   // adherence recompute dropped (CEO)
      same(mine.ops.map((o) => ({ ...o, after: noAdh(o) })), res.ops.map((o) => ({ table: 'daily', id: o.ref.id, before: o.before, after: noAdh(o) }))); same(mine.toast, res.toast);
    }
    // workout: random row edits, blank rows, half-blank rows, everything removed
    for (const doc of data.lift.slice(0, 6)) {
      const w = V.histLiftView(doc.data), rows = w.exercises.map((e) => (e.sets || []).map((s, si) => { const x = r(); return { set: si, w: x < .1 ? '' : x < .15 ? '' : String(s.weight + 2.5), r: x < .1 ? '' : x < .15 ? '8' : String(s.reps) }; }));
      let onSave; const mk = (qs) => (qs.includes('data-ex') ? { querySelectorAll: () => rows[+/data-ex="(\d+)"/.exec(qs)[1]].map((x) => ({ dataset: { set: String(x.set) }, querySelector: (c) => ({ value: c === '.he-w' ? x.w : x.r }) })) } : null);
      const L = liveCtx(data, V.defaultFilters(), { histOpenModal: (t, s, b, f) => { onSave = f; }, document: { querySelector: mk, querySelectorAll: () => [] } });
      loadInto(L, ['histOp']); L.histEditLift(doc.id);
      const res = onSave(), mine = H.editLift(doc.id, doc.data, rows);
      if (typeof res === 'string') same(mine, res); else { same(mine.ops, res.ops.map((o) => ({ table: 'lift', id: o.ref.id, before: o.before, after: o.after }))); same(mine.toast, res.toast); }
    }
    // cardio
    for (const doc of data.cardio.slice(0, 5)) for (const idx of [0, 1]) {
      if (!V.histCardioEntries(doc.data)[idx]) continue;
      const cf = { machine: ['', 'Bike', ' Walk '][seed % 3], duration: '30', speed: '', incline: '1.5', notes: ['', 'n'][seed % 2] }, rid = doc.id + '|' + idx; let onSave;
      const L = liveCtx(data, V.defaultFilters(), { histOpenModal: (t, s, b, f) => { onSave = f; }, document: { getElementById: (id) => ({ value: cf[id.slice(3)] ?? '' }) } });
      loadInto(L, ['histOp']); L.histEditCardio(rid);
      const res = onSave(), mine = H.editCardio(rid, doc, cf);
      if (typeof res === 'string') same(mine, res); else { same(mine.ops, res.ops.map((o) => ({ table: 'cardio', id: o.ref.id, before: o.before, after: o.after }))); same(mine.toast, res.toast); }
    }
  }
  console.log('golden history/csv/edit comparisons total:', n);
});
import fs from 'node:fs'; import vm from 'node:vm'; import { extract, LIVE_FILE } from './live.js';
function loadInto(ctx, names) { const src = fs.readFileSync(LIVE_FILE, 'utf8'); for (const nm of names) vm.runInContext(extract(src, nm) + `;globalThis.${nm}=${nm};`, ctx); }
