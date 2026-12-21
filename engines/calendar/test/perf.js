// Speed at 5 years of events (docs/DONE.md §3). Run: node engines/calendar/test/perf.js   (phone ms = node ms x 4; budget 100 ms)
import { setup } from './wiring.js';
import { load } from '../../../tools/perf/sample/gen.js';
import { addDays } from '../../time/civil.js';
const TODAY = '2026-12-17', N = +(process.argv[2] || 12000);
// as the app runs: no whole-kind listener on events; the engine's own windowed watch is on
const E = await setup({ today: TODAY, nowMin: 600, primed: false });
const st = E.store; let rows = 0; const q = st.query; st.query = async (...a) => { const r = await q(...a); rows += r.length; return r; };
const t0 = performance.now(), stamp = { owner: 'alex', createdBy: 'alex', createdAt: 1, updatedBy: 'alex', updatedAt: 1, deleted: false, v: 1 }, recs = [];
for (let i = 0; i < N; i++) { const d = addDays(TODAY, -1826 + Math.floor((i / N) * 1900)); recs.push({ kind: 'events', id: 'e' + i, data: { ...stamp, title: 'Event ' + i, kind: 'event', start: { date: d, time: '10:00' }, end: { date: d, time: '11:00' }, allDay: false, alerts: [], skip: [], overrides: {}, invitees: [] } }); }
for (let i = 0; i < 30; i++) recs.push({ kind: 'events', id: 'w' + i, data: { ...stamp, title: 'Weekly ' + i, kind: 'event', start: { date: addDays(TODAY, -900 + i), time: '09:00' }, end: { date: addDays(TODAY, -900 + i), time: '10:00' }, allDay: false, repeat: { freq: 'weekly', every: 1 }, alerts: [], skip: [], overrides: {}, invitees: [] } });
await load(st, recs);
console.log('seeded', N + 30, Math.round(performance.now() - t0) + ' ms');
const rows_ = [];
async function time(name, fn) { await fn(); const ts = [], rs = []; for (let i = 0; i < 5; i++) { rows = 0; const t = performance.now(); await fn(); ts.push(performance.now() - t); rs.push(rows); } ts.sort((a, b) => a - b); const ms = ts[2]; rows_.push([name, Math.round(ms * 4), rs[2], ms * 4 > 100 ? 'OVER' : 'ok']); }
await time('load() on open', async () => { await E.load(); });
await E.load();
await time('range(today)', () => E.range(TODAY, TODAY));
await time('range(week) x1', () => E.range(TODAY, addDays(TODAY, 6)));
await time('range(month)', () => E.range(TODAY, addDays(TODAY, 30)));
await time('view.day(today)', () => E.view.day(TODAY));
await time('view.week()', () => E.view.week(TODAY));
await time('search("event 77")', () => E.view.search('event 77'));
await time('clashes(draft)', () => E.clashes({ date: TODAY, startTime: '10:30', minutes: 60 }));
await time('add(one event)', () => E.add({ title: 'x', date: TODAY, startTime: '12:00', minutes: 30 }));
// with the app's live listeners on (windowed). The in-memory test backend re-reads every listener's whole window on each write; Firestore applies only the change.
E.watch(() => {});
await new Promise((r) => setTimeout(r, 50));
await time('add, listeners on', () => E.add({ title: 'x', date: TODAY, startTime: '12:00', minutes: 30 }));
for (const r of rows_) console.log(r[0].padEnd(24), String(r[1]).padStart(6) + ' ms phone', String(r[2]).padStart(7) + ' rows', r[3]);
