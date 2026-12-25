#!/usr/bin/env node
/* Hot paths at 5 years of sample data (docs/DONE.md §3: charts, insights, lists, search <= 100 ms on the throttled phone; nothing worse than n log n).
     node tools/perf/hotpaths.js [--json out.json] [--years 5] [--only training,budget]
   Builds each app's engine on the in-memory store (data/store), fills the device cache with about 5 years of made-up records
   (tools/perf/sample/gen.js, the same path a sync takes), then times the engine's list / history / search / chart / insight / plan calls.
   Each call: 1 warm-up then the median of 5. "phone ms" = node ms x 4 (the 4x CPU slowdown used in tools/perf/profile.js); OVER = phone ms > the budget.
   Also counts store reads (rows returned by store.query + get) per call, so unbounded reads show up as READS. Node, no browser, no DOM. */
import { createStore } from '../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../data/store/memory-backend.js';
import { createBus } from '../../core/bus/bus.js';
import { memoryKv } from '../../data/sync/kv.js';
import { gen, load, YEARS5 } from './sample/gen.js';
import { writeFileSync } from 'node:fs';

const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
const ONLY = arg('only', '') ? arg('only').split(',') : null, OUT = arg('json', null), SCALE = YEARS5 / 1826 * (+arg('years', 5) / 5);
const TODAY = '2026-12-17', BUDGET = 100, CPU = 4;
const rows = [];
let counter = { rows: 0 };
async function device(app, recs) {
  const server = createMemoryServer({ clock: () => Date.parse(TODAY + 'T10:00:00Z') }), backend = createMemoryBackend({ server, clock: () => Date.parse(TODAY + 'T10:00:00Z') });
  const bus = createBus({ strict: false }); let n = 0; const store = createStore({ backend, bus, ids: () => 'i' + ++n });
  store.plug({ session: () => ({ uid: 'alex', hid: 'home' }), permit: () => false });
  const q = store.query, g = store.get; store.query = async (...a) => { const r = await q(...a); counter.rows += r.length; return r; }; store.get = async (...a) => { const r = await g(...a); counter.rows += r ? 1 : 0; return r; };
  const t0 = performance.now(); await load(store, recs); return { store, bus, backend, server, seedMs: Math.round(performance.now() - t0), n: recs.length };
}
async function time(app, name, fn, { budget = BUDGET, kind = 'read' } = {}) {
  let res; try { await fn(); } catch (e) { rows.push({ app, name, err: String(e.message).slice(0, 90) }); return; }
  const ts = [], rs = []; for (let i = 0; i < 5; i++) { counter.rows = 0; const t = performance.now(); res = await fn(); ts.push(performance.now() - t); rs.push(counter.rows); }
  ts.sort((a, b) => a - b); const ms = ts[2], phone = ms * CPU;
  rows.push({ app, name, ms: +ms.toFixed(1), phone: Math.round(phone), reads: rs[2], budget, over: phone > budget, kind });
  return res;
}
const want = (a) => !ONLY || ONLY.includes(a);

// ---------- Training ----------
if (want('training')) {
  const { createTraining } = await import('../../engines/training/index.js'); const V = await import('../../engines/training/histview.js'); const A = await import('../../engines/training/analytics.js');
  const M = await import('../../engines/training/muscles.js'); const H = await import('../../engines/training/history.js');
  const d = await device('training', gen.training(TODAY)); const eng = createTraining({ store: d.store, bus: d.bus, today: () => TODAY, now: () => Date.parse(TODAY + 'T10:00:00Z'), unit: 'kg', kv: memoryKv(), profileId: 'alex', startWeight: 80 });
  console.error('training seeded', d.n, d.seedMs + ' ms');
  const hist = await eng.history.load(), f = V.defaultFilters();
  await time('training', 'open: lifts() default window (400 d)', () => eng.lifts());
  await time('training', 'history.load (all rows of the window)', () => eng.history.load());
  await time('training', 'history list: liftRows + groupByWeek', () => V.groupByWeek(V.liftRows(hist, f)));
  await time('training', 'history search per keystroke ("bench")', () => V.liftRows(hist, { ...f, search: 'bench' }));
  await time('training', 'history search per keystroke (5y, all lifts, "pull")', () => V.liftRows({ ...hist, lift: V.liftRows(hist, f).map((r) => r.doc) }, { ...f, search: 'pull' }));
  await time('training', 'analytics() all-time totals + weight trend + cardio', () => eng.analytics());
  await time('training', 'progress() medals + heatmap + sessions', () => eng.progress());
  await time('training', 'records("Bench press")', () => eng.records('Bench press'));
  await time('training', 'strength("Back squat") chart series', () => eng.strength('Back squat'));
  await time('training', 'recovery() (volume, split, tonnage)', () => eng.recovery());
  await time('training', 'streak()  (reads ALL check-ins)', () => eng.streak({ program: { startDate: '2021-12-17' } }));
  await time('training', 'lastTime(exercise) x 6 (workout screen)', async () => { for (let i = 0; i < 6; i++) await eng.lastTime({ id: 'e' + i, name: 'Bench press' }, TODAY); });
  await time('training', 'weightTrend(daily 5y)', () => A.weightTrend(hist.daily.map((x) => x.data)));
}
// ---------- Budget ----------
if (want('budget')) {
  const { createBudget } = await import('../../engines/budget/index.js');
  const d = await device('budget', gen.budget(TODAY)); console.error('budget seeded', d.n, d.seedMs + ' ms');
  const eng = createBudget({ store: d.store, bus: d.bus, today: () => TODAY, now: () => 1, me: 'alex', partner: 'sam', members: () => ['alex', 'sam'], ids: (() => { let k = 0; return () => 'nb' + ++k; })() });
  await time('budget', 'book() (22 queries, whole history)', () => eng.book());
  await time('budget', 'derived() = Budget screen / widget numbers', () => eng.derived({ limit: 8 }));
  await time('budget', 'addTxn (calls book() twice)', () => eng.addTxn({ amount: 5, type: 'expense', categoryId: 'c1', note: 'x', date: TODAY }, 'personal').catch(() => eng.addTxn('personal', { amount: 5, type: 'expense', categoryId: 'c1', note: 'x', date: TODAY })), { kind: 'write' });
  const b = await eng.book(), B = await import('../../engines/budget/index.js');
  await time('budget', 'recent(filter All, 8)', () => B.txn && B.txn.recent ? B.txn.recent(b, 'All', 8, TODAY) : null);
}
// ---------- To-Do ----------
if (want('todo')) {
  const T = await import('../../engines/todo/index.js'); const d = await device('todo', gen.todo(TODAY)); console.error('todo seeded', d.n, d.seedMs + ' ms');
  const todo = T.createTodo({ store: d.store, bus: d.bus, today: () => TODAY, nowMin: () => 580, nowMs: () => Date.parse(TODAY + 'T09:00:00Z'), me: 'alex', people: () => [{ id: 'alex', name: 'Alex' }, { id: 'sam', name: 'Sam' }], partnerId: () => 'sam', tz: 'UTC' });
  await time('todo', 'load() on open (every task ever)', () => todo.load());
  const keys = Object.keys(todo).filter((k) => typeof todo[k] === 'function'); console.error('todo api:', keys.join(' ').slice(0, 400));
  await time('todo', 'search per keystroke ("milk task")', () => todo.search('milk task'));
  for (const v of ['todayOpen', 'doneToday', 'upcoming', 'counts', 'smartLists', 'board', 'eisenhower', 'sections', 'tags', 'listCounts', 'activity', 'recap', 'digest', 'tooMuch', 'waiting']) if (typeof todo[v] === 'function') await time('todo', v + '()', () => todo[v]());
  await time('todo', 'stats() (all tasks, streaks, per-day counts)', () => T.stats(todo.tasks(), TODAY));
}
// ---------- Chores ----------
if (want('chores')) {
  const { createChores } = await import('../../engines/chores/index.js'); const d = await device('chores', gen.chores(TODAY)); console.error('chores seeded', d.n, d.seedMs + ' ms');
  const ch = createChores({ store: d.store, bus: d.bus, today: () => TODAY, hhmm: () => '09:40', now: () => 5000, me: () => 'alex', people: () => ['alex', 'sam'], nameOf: (x) => x, kv: memoryKv(), deps: {} });
  console.error('chores api:', Object.keys(ch).join(' ').slice(0, 400));
  for (const k of ['snapshot', 'today', 'state', 'plan', 'stats', 'roomHealth', 'fairShare']) if (typeof ch[k] === 'function') await time('chores', k + '()', () => ch[k]());
}
// ---------- Grocery ----------
if (want('grocery')) {
  const G = await import('../../engines/grocery/index.js'); const d = await device('grocery', gen.grocery(TODAY)); console.error('grocery seeded', d.n, d.seedMs + ' ms');
  const g = G.createGrocery({ store: d.store, bus: d.bus, today: () => TODAY, now: () => Date.parse(TODAY + 'T10:00:00Z'), rand: () => 0.5 });
  await time('grocery', 'allLines() (every line ever)', () => g.allLines()); await time('grocery', 'products()', () => g.products()); await time('grocery', 'linesOf(current week)', () => g.linesOf(261)); await time('grocery', 'weeks()', () => g.weeks());
  for (const [n, f] of [['priceBook() (Prices sheet)', () => g.priceBook()], ['recents()', () => g.recents && g.recents()], ['overview()', () => g.overview && g.overview()]]) if (f) await time('grocery', n, f);
}
// ---------- Schedule ----------
if (want('schedule')) {
  const S = await import('../../engines/schedule/index.js'); const d = await device('schedule', gen.schedule(TODAY)); console.error('schedule seeded', d.n, d.seedMs + ' ms');
  const s = S.createScheduleApp({ store: d.store, bus: d.bus, today: () => TODAY, hhmm: () => '09:40', now: () => Date.parse(TODAY + 'T09:40:00Z'), me: () => 'alex', kv: memoryKv(), wire: false, deps: { apps: {}, sources: [], partner: {}, flags: async () => ({}) } });
  await time('schedule', 'day(today)', () => s.day(TODAY)); await time('schedule', 'eventsAll() (every event ever)', () => s.eventsAll()); await time('schedule', 'week()', () => s.week());
  await time('schedule', 'ticks(today)', () => s.ticks(TODAY));
}
// ---------- Diet ----------
if (want('diet')) {
  const D = await import('../../engines/diet/index.js'); const d = await device('diet', gen.diet(TODAY)); console.error('diet seeded', d.n, d.seedMs + ' ms');
  const di = D.createDiet({ store: d.store, bus: d.bus, today: () => TODAY, now: () => Date.parse(TODAY + 'T10:00:00Z'), kv: memoryKv(), inventory: null, appVersion: 'perf', textVersion: 'perf' });
  console.error('diet api:', Object.keys(di).join(' ').slice(0, 500));
  for (const k of ['day', 'diaryDay', 'today', 'state', 'library', 'weighIns']) if (typeof di[k] === 'function') await time('diet', k + '(today)', () => di[k](k === 'weighIns' ? undefined : TODAY));
}
// ---------- Insights (all kinds, 5 years) ----------
if (want('insights')) {
  const I = await import('../../engines/insights/adapters/compute.js'); const L = await import('../../engines/insights/adapters/index.js');
  const recs = [...gen.training(TODAY), ...gen.diet(TODAY), ...gen.budget(TODAY), ...gen.todo(TODAY), ...gen.chores(TODAY), ...gen.grocery(TODAY), ...gen.schedule(TODAY), ...gen.home(TODAY)];
  const d = await device('insights', recs); console.error('insights seeded', d.n, d.seedMs + ' ms');
  const ctx = { today: TODAY, me: 'alex', partner: 'sam', dateOf: () => null };
  await time('insights', 'loadRecords (all kinds; reads per kind)', () => L.loadRecords(d.store, TODAY));
  const rec = await L.loadRecords(d.store, TODAY);
  const per = {}; for (const [k, v] of Object.entries(rec)) per[k] = v.length; console.error('insights loadRecords rows per kind:', JSON.stringify(per));
  await time('insights', 'buildData (pure, every input)', () => L.buildData(rec, ctx));
  await time('insights', 'compute() = load + build + 38 definitions + recaps', () => I.compute({ store: d.store, ctx, viewer: 'alex', household: true }));
  const data = L.buildData(rec, ctx); const { createStandard } = await import('../../engines/insights/index.js'); const engine = createStandard();
  await time('insights', 'engine.run (38 definitions on built data)', () => engine.run(data, { today: TODAY, viewer: 'alex', owner: 'alex', household: true }));
}
console.log(`Hot paths at about ${Math.round(SCALE * 5)} years of made-up data. phone ms = node ms x ${CPU}. Budget ${BUDGET} ms. READS = rows the store returned for one call.\n`);
console.log('| App | Call | Node ms | Phone ms | Reads | Verdict |\n|---|---|--:|--:|--:|---|');
for (const r of rows) console.log(r.err ? `| ${r.app} | ${r.name} | - | - | - | ERROR ${r.err} |` : `| ${r.app} | ${r.name} | ${r.ms} | ${r.phone} | ${r.reads} | ${r.over ? 'OVER' : 'ok'}${r.reads > 400 ? ' READS' : ''} |`);
if (OUT) writeFileSync(OUT, JSON.stringify(rows, null, 1));
