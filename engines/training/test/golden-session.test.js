// Golden: backup, guided-session state, saving rules, rest timers (display, restore, chip) equal the live gym/index.html code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLive, haveLive } from './live.js';
import { memoryKv } from '../../../data/sync/kv.js';
import * as B from '../backup.js';
import * as S from '../session.js';
import * as R from '../rest.js';
import { rng } from './fixtures.js';

const opt = { skip: !haveLive };
let n = 0; const same = (a, b, m) => { n++; assert.deepEqual(JSON.parse(JSON.stringify(a ?? null)), JSON.parse(JSON.stringify(b ?? null)), m); };
const clock = { now: Date.parse('2026-06-15T12:00:00Z') };
class FixedDate extends Date { constructor(...a) { if (a.length) super(...a); else super(clock.now); } static now() { return clock.now; } }
const tick = () => new Promise((r) => setTimeout(r, 0));
const PROFILES = { a1: { name: 'First' }, b2: { name: 'Second' } };
const ids = Object.keys(PROFILES);

test('golden backup: isSafeDocId, parseBackup (new and old format, bad entries), summary and batches, export payload', opt, async () => {
  const L = loadLive(['BACKUP_COLS', 'isSafeDocId', 'parseBackup', 'importBackup', 'exportBackup', 'todayStr', 'fmtDate', 'pad2'], { PROFILES, Date: FixedDate });
  for (const id of ['x', '', null, undefined, 5, 'a/b', '.', '..', 'a'.repeat(199), 'a'.repeat(200), '2026-01-01:regular:Monday']) same(B.isSafeDocId(id), L.isSafeDocId(id), String(id));
  const doc = (i) => ({ date: '2026-01-' + String(i % 28 + 1).padStart(2, '0'), n: i });
  const payloads = [
    null, {}, { app: 'Other' }, { app: 'IronLog Gym' }, { app: 'IronLog Gym', profiles: 'x' },
    { app: 'IronLog Gym', profiles: { a1: { dailyLogs: { d1: doc(1), 'bad/id': doc(2), arr: [1], nul: null, str: 'x' }, workoutLogs: { w1: doc(3) }, cardioLogs: {}, meta: { customExercises: { byDay: {} } }, other: { x: doc(4) } }, zz: { dailyLogs: { d: doc(5) } }, b2: null } },
    { app: 'IronLog Gym', records: { 'k:users/u/profiles/a1/dailyLogs/d1': JSON.stringify(doc(6)), 'users/u/profiles/b2/meta/m': JSON.stringify(doc(7)), 'k:users/u/profiles/a1/dailyLogs': '{}', 'k:profiles/a1/dailyLogs/x/y': '{}', 'k:users/u/profiles/a1/dailyLogs/bad': 'not json', 'k:users/u/profiles/a1/trash/t': JSON.stringify(doc(8)) } },
    { app: 'IronLog Gym', profiles: { a1: { dailyLogs: Object.fromEntries(Array.from({ length: 900 }, (_, i) => ['d' + i, doc(i)])) }, b2: { workoutLogs: { w: doc(1) } } } },
  ];
  for (const p of payloads) {
    let live, mine, le, me; try { live = L.parseBackup(p); } catch (e) { le = e.message; } try { mine = B.parseBackup(p, ids); } catch (e) { me = e.message; }
    same(me, le); same(mine, live);
    if (mine && mine.length) {
      let asked, batches = []; const L2 = loadLive(['isSafeDocId', 'parseBackup', 'importBackup'], { PROFILES, confirm: (m) => { asked = m; return true; }, db: { batch: () => { const b = []; batches.push(b); return { set: (ref, d) => b.push(ref.id), commit: async () => {} }; } }, profileCol: (pid, col) => ({ doc: (id) => ({ id, pid, col }) }), FsCache: { invalidateAll() {} }, BACKUP_COLS: B.BACKUP_COLS });
      const cnt = await L2.importBackup({ text: async () => JSON.stringify(p) });
      const plan = B.restorePlan(mine, Object.fromEntries(ids.map((i) => [i, PROFILES[i].name]))); same(plan.confirm, asked); same(plan.batches.map((b) => b.map((e) => e.id)), batches); same(plan.count, cnt);
    }
  }
  for (const text of ['{', '[]', JSON.stringify({ app: 'IronLog Gym', profiles: {} }), JSON.stringify(payloads[5])]) {
    let le, me; try { await loadLive(['isSafeDocId', 'parseBackup', 'importBackup'], { PROFILES, confirm: () => false, BACKUP_COLS: B.BACKUP_COLS }).importBackup({ text: async () => text }); } catch (e) { le = e; } try { B.readBackup(text, ids); } catch (e) { me = e; }
    same(!!me, !!le); if (me) same(B.backupError(me), (e => (e && (e.message === 'invalid' || e.name === 'SyntaxError')) ? 'That file is not a valid Gym backup.' : (e && e.message === 'empty') ? 'That backup has no records in it.' : 'Could not restore — check your connection and try again.')(le));
  }
  // export payload: what exportBackup would download
  const data = { a1: { dailyLogs: { d1: { x: 1 } }, workoutLogs: {}, cardioLogs: { c: { y: 2 } }, meta: {} }, b2: { dailyLogs: {}, workoutLogs: { w: { z: 3 } }, cardioLogs: {}, meta: { m: { q: 1 } } } };
  let blobText, anchor = {}; const L3 = loadLive(['BACKUP_COLS', 'exportBackup', 'todayStr', 'fmtDate', 'pad2'], { PROFILES, Date: FixedDate, profileCol: (pid, col) => ({ get: async () => ({ forEach: (cb) => Object.entries(data[pid][col]).forEach(([id, d]) => cb({ id, data: () => d })) }) }), Blob: class { constructor(p) { blobText = p[0]; } }, URL: { createObjectURL: () => 'u', revokeObjectURL() {} }, setTimeout() {}, document: { createElement: () => anchor, body: { appendChild() {} } } });
  anchor.click = () => {}; anchor.remove = () => {};
  const count = await L3.exportBackup(), mine = B.buildBackup(data, new FixedDate().toISOString());
  same(mine.payload, JSON.parse(blobText)); same(mine.count, count); same(B.backupFileName('2026-06-15'), anchor.download);
});

test('golden live session: open/resume/replace state, kv round trip, memory fallback', opt, async () => {
  const r = rng(71);
  for (let i = 0; i < 120; i++) {
    const store = {}, existing = r() < .5 ? null : { profileId: ['p1', 'p2'][Math.floor(r() * 2)], date: ['2026-06-14', '2026-06-15'][Math.floor(r() * 2)], day: ['Monday', 'Friday'][Math.floor(r() * 2)], mode: [undefined, 'regular', 'period'][Math.floor(r() * 3)], index: 2, startedAt: 1000, floor: false };
    if (existing) store['ironlog-gym-live-v12'] = JSON.stringify(existing);
    const cap = { toast: null, undo: null }, want = { date: ['2026-06-14', '2026-06-15'][Math.floor(r() * 2)], day: ['Monday', 'Friday'][Math.floor(r() * 2)], mode: [undefined, 'regular', 'period'][Math.floor(r() * 3)] };
    const L = loadLive(['LIVE_KEY', 'readLive', 'writeLive', 'startLiveSession'], { liveMem: null, liveMode: 'regular', Date: FixedDate, activeProfile: { id: 'p1' }, liftMode: 'regular', currentLiftDay: 'Monday', applyLiftMode() {}, renderDayPicker() {}, openView() {}, renderExerciseList: async () => {}, renderLiveSessionBar() {}, showHistToast: (m, ops) => { cap.toast = m; cap.undo = ops; }, window: {}, todayStr: () => '2026-06-15',
      localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } },
      document: { getElementById: () => ({ value: '', style: {} }), querySelectorAll: () => [{}] } });
    await L.startLiveSession(want);
    const { state, replaced } = S.startState(existing, { profileId: 'p1', date: want.date, day: want.day, mode: want.mode || 'regular', now: clock.now });
    same(state, JSON.parse(store['ironlog-gym-live-v12'])); same(replaced ? 'Replaced your open ' + replaced.day + ' session' : null, cap.toast);
  }
  // kv: write, read, clear; and the memory fallback when the device store fails
  const kv = memoryKv(), ls = S.createLiveStore(kv); assert.equal(await ls.read(), null); await ls.write({ a: 1 }); same(await ls.read(), { a: 1 }); await ls.write(null); assert.equal(await ls.read(), null);
  const bad = { get: async () => { throw new Error('x'); }, set: async () => { throw new Error('x'); }, del: async () => { throw new Error('x'); } }, ls2 = S.createLiveStore(bad); await ls2.write({ b: 2 }); same(await ls2.read(), { b: 2 });
  const store = {}, L = loadLive(['LIVE_KEY', 'readLive', 'writeLive'], { liveMem: null, localStorage: { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); }, removeItem() { throw new Error('x'); } } }); L.writeLive({ b: 2 }); same(L.readLive(), { b: 2 });
  for (const ms of [0, 999, 59999, 61000, 3599000, 3661000, 90061000, -5]) same(S.fmtDuration(ms), loadLive(['fmtDuration']).fmtDuration(ms));
  for (const k of [-3, 0, 2, 5, 99]) same(S.clampIndex({ index: k }, 4), Math.max(0, Math.min(3, k || 0)));
});

const mkRow = (w, rp, e) => ({ querySelector: (s) => ({ '.inp-weight': { value: w }, '.inp-reps': { value: rp }, '.inp-effort': { value: e } })[s] });
test('golden saving rules: log one exercise, save workout (guard, incomplete, session append)', opt, async () => {
  const r = rng(72), W = ['', '60', '62.5', 'x', '0'], P = ['', '8', '10.7', '0'], E = ['', '3', '9'];
  for (let i = 0; i < 300; i++) {
    const rows = Array.from({ length: Math.floor(r() * 5) }, () => [W[Math.floor(r() * 5)], P[Math.floor(r() * 4)], E[Math.floor(r() * 3)]]);
    const existing = r() < .4 ? null : { date: '2026-06-15', day: 'Monday', mode: 'regular', exercises: [{ id: 'e1', name: 'Squat', sets: [{ weight: 1, reps: 1 }, { weight: 2, reps: 2 }] }, { id: 'e2', name: 'Row', sets: [{ weight: 5, reps: 5 }] }], sessions: r() < .5 ? [{ durationSec: 600 }] : undefined, sessionDurationSec: r() < .5 ? 600 : undefined };
    const cap = { saved: null, msg: {}, confirms: [] }, msgEl = { style: {}, textContent: '' };
    const card = { dataset: { exid: ['e1', 'e3'][i % 2] }, querySelector: (s) => (s === '.ex-name' ? { textContent: ['Squat', 'Curl'][i % 2] } : s === '.ex-save-msg' ? msgEl : null), querySelectorAll: () => rows.map((x) => mkRow(...x)) };
    const L = loadLive(['saveOneExercise'], { liftMode: 'regular', getLift: async () => (existing ? JSON.parse(JSON.stringify(existing)) : null), setLift: async (d, k, o) => { cap.saved = o; }, setTimeout() {} });
    await L.saveOneExercise(card, '2026-06-15', 'Monday', true);
    const { sets, incomplete } = S.setsFromRows(rows.map(([weight, reps, effort]) => ({ weight, reps, effort })));
    const res = S.applyExerciseSets(existing, { date: '2026-06-15', day: 'Monday', mode: 'regular', id: card.dataset.exid, name: card.querySelector('.ex-name').textContent }, sets);
    if (!sets.length && !res.changed) assert.equal(cap.saved, null); else same(res.doc, cap.saved, 'doc ' + i);
    if (sets.length) same(S.loggedMessage(incomplete), msgEl.textContent);
  }
  for (let i = 0; i < 300; i++) {
    const cards = Array.from({ length: 1 + Math.floor(r() * 3) }, (_, c) => ({ id: 'e' + (c + 1), name: 'N' + c, rows: Array.from({ length: Math.floor(r() * 4) }, () => [W[Math.floor(r() * 5)], P[Math.floor(r() * 4)], E[Math.floor(r() * 3)]]) }));
    const existing = r() < .3 ? null : { date: '2026-06-15', day: 'Monday', mode: 'regular', exercises: [{ id: 'e1', name: 'Squat', sets: Array.from({ length: Math.floor(r() * 6) }, () => ({ weight: 1, reps: 1 })) }], sessions: r() < .5 ? [{ durationSec: 600 }] : undefined, sessionDurationSec: r() < .5 ? 600 : undefined };
    const session = r() < .5 ? { startedAt: 'a', endedAt: 'b', durationSec: 1234 } : undefined, cap = { saved: null, confirms: [], msg: '' }, msgEl = { style: {}, textContent: '' };
    const fake = cards.map((c) => ({ dataset: { exid: c.id }, querySelector: (s) => (s === '.ex-name' ? { textContent: c.name } : null), querySelectorAll: () => c.rows.map((x) => mkRow(...x)) }));
    const L = loadLive(['saveWorkout'], { todayStr: () => '2026-06-15', liftMode: 'regular', currentLiftDay: 'Monday', getLift: async () => (existing ? JSON.parse(JSON.stringify(existing)) : null), setLift: async (d, k, o) => { cap.saved = o; return true; }, confirm: (m) => { cap.confirms.push(m); return true; }, effectiveDayFor: () => 'Monday', isRestOverride: () => false, setWorkoutOverride: async () => {}, dayNameFor: () => 'Monday', renderDashboard: async () => {}, setTimeout() {},
      document: { getElementById: (id) => (id === 'lift-date' ? { value: '2026-06-15' } : msgEl), querySelectorAll: () => fake } });
    const ok = await L.saveWorkout(session ? { session } : undefined);
    const built = cards.map((c) => ({ id: c.id, name: c.name, ...S.setsFromRows(c.rows.map(([weight, reps, effort]) => ({ weight, reps, effort }))) })), exercises = built.filter((b) => b.sets.length).map(({ id, name, sets }) => ({ id, name, sets })), incomplete = built.reduce((s, b) => s + b.incomplete, 0);
    const g = S.saveGuard(existing, exercises, incomplete);
    same(!g.empty && ok, ok === true ? true : false, 'ok ' + i);
    if (g.empty) { same(msgEl.textContent, 'Log at least one complete set first (both weight and reps).'); continue; }
    same(cap.confirms.length, (g.confirmReduce ? 1 : 0) + (g.confirmIncomplete ? 1 : 0));
    if (g.confirmReduce) assert.match(cap.confirms[0], new RegExp('already has ' + g.existingSetCount + ' logged sets.*only ' + g.newSetCount));
    const doc = { date: '2026-06-15', day: 'Monday', mode: 'regular', exercises };
    if (existing) { if (Array.isArray(existing.sessions)) doc.sessions = existing.sessions; if (existing.sessionDurationSec != null) doc.sessionDurationSec = existing.sessionDurationSec; }
    if (session) { const a = S.addSession({ sessions: doc.sessions }, { startedAt: Date.parse('2026-06-15T10:00:00Z') }, 0); void a; doc.sessions = (doc.sessions || []).concat([session]); doc.sessionDurationSec = doc.sessions.reduce((s, x) => s + (x.durationSec || 0), 0); }
    same(doc, cap.saved, 'saved ' + i);
  }
});
test('addSession builds the entry finishLiveSession passes in, and the day total', () => {
  const st = { startedAt: Date.parse('2026-06-15T10:00:00Z') }, end = Date.parse('2026-06-15T10:41:20.600Z');
  const a = S.addSession({ sessions: [{ durationSec: 600 }] }, st, end);
  assert.deepEqual([a.durationSec, a.sessionDurationSec, a.sessions.length, a.sessions[1].startedAt, a.sessions[1].endedAt], [2481, 3081, 2, '2026-06-15T10:00:00.000Z', '2026-06-15T10:41:20.600Z']);
  assert.equal(S.addSession(null, st, st.startedAt - 5000).durationSec, 0); assert.equal(S.endedMessage(20), 'Session saved ✓ — 1 min'); assert.equal(S.endedMessage(2481), 'Session saved ✓ — 41 min');
});

function liveRest(map, cap, extra = {}) {
  const store = { 'ironlog-gym-rest-v1': JSON.stringify(map) };
  return { store, L: loadLive(['REST_TIMER_KEY', 'readRestTimers', 'writeRestTimers', 'saveRestTimerState', 'startRestTimer', 'stopRestTimer', 'restoreRestTimers', 'fmtSec', 'suggestedRestFor', 'suggestRestFromRow'], {
    Date: FixedDate, localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; } }, floorOpen: false, notifyRestTick() {}, playRestDoneAlert: () => { cap.alerts = (cap.alerts || 0) + 1; }, CSS: { escape: (s) => s },
    setInterval: (fn) => { cap.tickFn = fn; return 7; }, clearInterval: () => { cap.cleared = (cap.cleared || 0) + 1; }, setTimeout() {}, ...extra }) };
}
test('golden rest timer: display text every second, finish, state kept and cleared, +15 s, restore after reload, chip text', opt, async () => {
  const r = rng(73);
  for (let i = 0; i < 40; i++) {
    const total = [5, 30, 61, 90, 150][i % 5], cap = {}, display = { textContent: '' }, card = { dataset: { exid: 'ex' + i } }, btn = { parentElement: { querySelector: () => display }, closest: () => card };
    clock.now = Date.parse('2026-06-15T12:00:00Z'); const { L, store } = liveRest({}, cap);
    const start = clock.now; L.startRestTimer(btn, total);
    let t = R.startRest(start, total); same(display.textContent, R.restTick(t, clock.now).text); same(JSON.parse(store['ironlog-gym-rest-v1'])['ex' + i], { endAt: t.endAt, total: t.total });
    let plus = false;
    for (let s = 1; s <= total + 20; s++) {
      clock.now = start + s * 1000 - (r() < .3 ? 400 : 0);
      if (!plus && s === 3 && total > 20) { plus = true; L.startRestTimer(btn, btn._total + 15, btn._endAt + 15000); t = R.addRest(t, 15); }
      if (cap.tickFn && !(btn._timer == null)) cap.tickFn(); else if (cap.tickFn && display.textContent !== 'Rest done ✓') cap.tickFn();
      if (btn._timer != null || display.textContent === 'Rest done ✓') same(display.textContent, R.restTick(t, clock.now).text, `t=${s} total ${total}`);
    }
    same(cap.alerts, 1); same(JSON.parse(store['ironlog-gym-rest-v1'])['ex' + i], undefined);
  }
  // restore after reload
  for (let i = 0; i < 40; i++) {
    clock.now = Date.parse('2026-06-15T12:00:00Z');
    const map = {}; for (let k = 0; k < 4; k++) map['ex' + k] = { endAt: clock.now + [(-5000), 0, 20000, 90000][Math.floor(r() * 4)], total: 60 };
    const cap = { started: [] }, cards = Object.fromEntries(Array.from({ length: 4 }, (_, k) => ['ex' + k, k === 3 && i % 2 ? null : { querySelector: () => ({ id: 'btn' + k }) }]));
    const { L, store } = liveRest(map, cap, { startRestTimer: undefined });
    const L2 = loadLive(['REST_TIMER_KEY', 'readRestTimers', 'writeRestTimers', 'restoreRestTimers'], { Date: FixedDate, localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; } }, CSS: { escape: (s) => s }, startRestTimer: (b, total, endAt) => cap.started.push([b.id, total, endAt]) });
    L2.restoreRestTimers({ querySelector: (q) => cards[/data-exid="([^"]*)"/.exec(q)[1]] });
    const kept = R.restoreRests(map, clock.now);
    same(cap.started.map((s) => s[2]).sort(), Object.entries(kept).filter(([id]) => cards[id]).map(([, v]) => v.endAt).sort());
    const afterLive = JSON.parse(store['ironlog-gym-rest-v1']), keptWithCards = Object.fromEntries(Object.entries(map).filter(([id, v]) => cards[id] && v.endAt > clock.now));
    for (const id of Object.keys(afterLive)) assert.ok(map[id]);
    // the kv store: same keep/drop rule
    const kv = memoryKv(); await kv.set('ironlog-gym-rest-v1', map); const rs = S.createRestStore(kv); same(await rs.restore(clock.now), kept); same(await kv.get('ironlog-gym-rest-v1'), kept);
    await rs.save('zz', clock.now + 1000, 30); same((await kv.get('ironlog-gym-rest-v1')).zz, { endAt: clock.now + 1000, total: 30 }); await rs.save('zz', null); same((await kv.get('ironlog-gym-rest-v1')).zz, undefined);
    void keptWithCards;
  }
  // suggestion chip
  for (let i = 0; i < 300; i++) {
    const effort = [0, 3, 4, 5, 6, 8, 9, 10][Math.floor(r() * 8)], w = ['', '60'][Math.floor(r() * 2)], rp = ['', '8'][Math.floor(r() * 2)], base = [undefined, '90', '0', '45'][Math.floor(r() * 4)], edited = r() < .5;
    const input = { value: '75', dataset: edited ? { userEdited: '1' } : {} }, chip = { dataset: {}, textContent: '', classList: { add() {} } };
    const tr = { querySelector: (s) => ({ '.inp-effort': { value: String(effort) }, '.inp-weight': { value: w }, '.inp-reps': { value: rp } })[s] }, card = { dataset: { baseRest: base }, querySelector: (s) => (s === '.rest-input' ? input : chip) };
    const { L } = liveRest({}, {}); const live = L.suggestRestFromRow(card, tr);
    const mine = effort && w !== '' && rp !== '' ? S.restChip(parseInt(base, 10) || 60, effort, edited) : null;
    same(live, mine && mine.seconds); if (mine) { same(chip.textContent, mine.text); same(edited ? '75' : String(mine.seconds), String(input.value)); }
  }
});
test('floor mode rest adjust and hint', () => {
  assert.equal(S.adjustPlannedRest('60', 15), 75); assert.equal(S.adjustPlannedRest('20', -15), 15); assert.equal(S.adjustPlannedRest('', -15), 45); assert.equal(S.adjustPlannedRest('abc', 15), 75); assert.equal(S.adjustPlannedRest(15, -15), 15);
  assert.equal(S.plannedRestText('90'), 'Rest 1:30 planned'); assert.equal(S.plannedRestText(''), 'Rest 1:00 planned');
});
test('draft store: unsaved session survives a "crash" (new store on the same kv), is cleared on save, old drafts pruned', async () => {
  const kv = memoryKv(), a = S.createDraftStore(kv), ex = [{ id: 'e1', name: 'Squat', sets: [{ weight: '60', reps: '8' }] }];
  await a.save('p1', '2026-06-15', 'Monday', 'regular', ex, 1000);
  const b = S.createDraftStore(kv); assert.deepEqual((await b.load('p1', '2026-06-15', 'Monday', 'regular')).exercises, ex);
  assert.equal(await b.load('p1', '2026-06-15', 'Friday', 'regular'), null); assert.equal(await b.load('p2', '2026-06-15', 'Monday', 'regular'), null);
  await b.save('p1', '2026-05-01', 'Monday', 'regular', ex, 1000 - 20 * 86400000); await b.prune(1000);
  assert.deepEqual((await b.list()).map((d) => d.key), [b.key('p1', '2026-06-15', 'Monday', 'regular')]);
  await b.clear('p1', '2026-06-15', 'Monday', 'regular'); assert.equal(await b.load('p1', '2026-06-15', 'Monday', 'regular'), null);
  console.log('golden session comparisons:', n);
});
