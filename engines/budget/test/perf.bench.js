// Budget speed at 5 years of made-up data (tools/perf/sample/gen.js, the same records hotpaths.js uses). node engines/budget/test/perf.bench.js
// Phone ms = node ms x 4 (the 4x CPU slowdown of tools/perf/profile.js); budget 50 ms for one task, 100 ms for search per keystroke.
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { gen, load } from '../../../tools/perf/sample/gen.js';
import { createBudget } from '../engine.js';
import { search, groupByMonth } from '../find.js';
import { monthReview, yearReview } from '../reviews.js';
import { plan } from '../whatif.js';
import { series, record } from '../networth.js';
const TODAY = '2026-12-17', clock = () => Date.parse(TODAY + 'T10:00:00Z');
const server = createMemoryServer({ clock }), backend = createMemoryBackend({ server, clock }), bus = createBus({ strict: false }); let n = 0;
const store = createStore({ backend, bus, ids: () => 'i' + ++n }); store.plug({ session: () => ({ uid: 'alex', hid: 'home' }), permit: () => false });
await load(store, gen.budget(TODAY));
let k = 0; const eng = createBudget({ store, bus, today: () => TODAY, now: () => 1, me: 'alex', partner: 'sam', members: () => ['alex', 'sam'], ids: () => 'nb' + ++k });
const rows = [], t = async (name, fn, budget = 50, runs = 5) => { const ts = []; let r; for (let i = 0; i < runs; i++) { const t0 = performance.now(); r = await fn(); ts.push(performance.now() - t0); } ts.sort((a, b) => a - b); const ms = ts[Math.floor(ts.length / 2)], first = ts[0]; rows.push({ name, first: +first.toFixed(1), ms: +ms.toFixed(1), phone: Math.round(ms * 4), budget, ok: ms * 4 <= budget }); return r; };
// cold = the first call on a fresh engine (what the first screen pays)
const fresh = () => { const e = createBudget({ store, bus, today: () => TODAY, now: () => 1, me: 'alex', partner: 'sam', members: () => ['alex', 'sam'], ids: () => 'nb' + ++k }); return e; };
let c; const t0 = performance.now(); c = fresh(); await c.derived({ limit: 8 }); const cold = performance.now() - t0, rd = c.cache.stats.reads;
const t1 = performance.now(); const full = await c.book(); const coldFull = performance.now() - t1;
rows.push({ name: 'COLD first screen: derived() on a fresh engine (window only)', first: +cold.toFixed(1), ms: +cold.toFixed(1), phone: Math.round(cold * 4), budget: 400, ok: cold * 4 <= 400, reads: rd });
rows.push({ name: 'COLD full book (History, Reviews, search: first open only)', first: +coldFull.toFixed(1), ms: +coldFull.toFixed(1), phone: Math.round(coldFull * 4), budget: 400, ok: coldFull * 4 <= 400, reads: c.cache.stats.reads - rd });
await t('derived() warm (widget and month)', () => c.derived({ limit: 8 }));
await t('addTxn (one write, one read, cache patched)', () => c.addTxn({ amount: 5, type: 'expense', categoryId: 'c1', note: 'x', date: TODAY, scope: 'personal' }));
await t('payBill / settleUp path: bookWin()', () => c.bookWin());
await t('search per keystroke ("coffee", 5 years)', () => search(full, { q: 'coffee' }), 100);
await t('search per keystroke ("c", matches most)', () => search(full, { q: 'c' }), 100);
await t('search + month headers, first 40', () => groupByMonth(search(full, { cats: [], scope: 'all' }).rows));
await t('monthReview (one pass over 5 years)', () => monthReview(full, TODAY, 'alex'), 100);
await t('yearReview', () => yearReview(full, TODAY, 'alex'), 100);
await t('what-if plan (12 months)', () => plan(full, TODAY, 'alex', [{ id: 'a', label: 'x', amount: 80 }]));
await t('net worth series + record', () => series(record({}, full, TODAY), TODAY, 12));
console.log('Budget speed, about 5 years of made-up data (' + (full.personal.transactions.length + full.shared.transactions.length) + ' transactions). phone ms = node ms x 4.\n');
console.log('| Call | first | median node ms | phone ms | budget | |\n|---|--:|--:|--:|--:|---|');
rows.forEach((r) => console.log(`| ${r.name}${r.reads != null ? ' (' + r.reads + ' rows read)' : ''} | ${r.first} | ${r.ms} | ${r.phone} | ${r.budget} | ${r.ok ? 'ok' : 'OVER'} |`));
process.exit(rows.every((r) => r.ok) ? 0 : 1);
