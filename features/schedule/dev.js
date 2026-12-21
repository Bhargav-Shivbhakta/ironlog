// Dev wiring: an in-memory store and bus, the Schedule engine, made-up data (Alex and Sam). Real Firebase replaces the backend later; nothing else here changes.
import { createStore } from '../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../data/store/memory-backend.js';
import { createScheduleApp } from '../../engines/schedule/index.js';
import { memoryKv } from '../../data/sync/kv.js';
import { addDays } from '../../engines/time/civil.js';
import { createNotify, createDelivery, memoryChannel } from '../../engines/notify/index.js';
import { zonedToEpoch } from '../../engines/time/civil.js';
import { weekdayBlocks, weekendBlocks, EVENTS, PEOPLE, NAMES } from './sample.js';

export async function createDevSchedule({ bus, today, hhmm = () => '09:40', now = Date.now, kv = memoryKv(), long = false, big = false, empty = false, uid = 'alex', travel = false, partner = true, banner = false } = {}) {
  const server = createMemoryServer({ clock: now }), backend = createMemoryBackend({ server, clock: now });
  let n = 0; const store = createStore({ backend, bus, ids: () => 'ds' + ++n });
  store.plug({ session: () => ({ uid, hid: 'home' }), permit: () => false });
  for (const k of ['routines', 'blockDone', 'events', 'scheduleCategories', 'focusSessions']) store.watch(k, [], () => {});
  store.watch('settings', [], () => {}); store.watch('settings', [], () => {}, { owner: null }); store.watch('events', [], () => {}, { owner: null });
  // made-up apps linked to blocks by block TITLE (the dev data has no real ids to share)
  const items = { tasks: [], chores: [], skin: [], diet: [] }; let S = null;
  const titleOf = async (date, id) => { const d = await S.day(date); const b = d.items.find((x) => x.id === id); return b ? b.title : ''; };
  const mk = (k) => ({ forBlock: async (date, id) => { const t = await titleOf(date, id); return items[k].filter((x) => x.block === t && (x.date || date) === date); }, tick: async (id, done) => { const x = items[k].find((q) => String(q.id) === String(id)); if (x) x.done = !!done; bus.emit(k === 'tasks' ? (done ? 'task.done' : 'task.reopened') : k === 'chores' ? (done ? 'chore.done' : 'chore.undone') : 'agenda.changed', { id }); } });
  const tasks = { ...mk('tasks'), unplaced: async () => items.tasks.filter((t) => !t.block && !t.done).map((t) => ({ id: t.id, title: t.title, minutes: t.minutes })), fit: async (id, slot) => { const t = items.tasks.find((q) => String(q.id) === String(id)); const prev = t.block; t.block = 'Fit ' + t.title; t.fitted = slot; await S.addEvent({ title: t.title, date: slot.date, start: hm(slot.start), end: hm(slot.end) }); return { id, prev }; }, unfit: async (tok) => { const t = items.tasks.find((q) => String(q.id) === String(tok.id || tok)); if (t) t.block = ''; }, add: async (f) => { const id = 't' + (items.tasks.length + 1); items.tasks.push({ id, title: f.title, minutes: f.minutes || 20, block: '', done: false, date: f.date }); return id; }, remove: async (id) => { items.tasks = items.tasks.filter((x) => x.id !== id); } };
  const hm = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const apps = { tasks, chores: { ...mk('chores'), add: async (f) => { const id = 'c' + (items.chores.length + 1); items.chores.push({ id, title: f.title, detail: 'Your turn', block: 'Tidy up', done: false, date: f.date }); return id; }, remove: async (id) => { items.chores = items.chores.filter((x) => x.id !== id); } }, skin: mk('skin'), diet: mk('diet') };
  const people = async () => [{ id: 'sam', name: NAMES.sam }];
  const sources = [{ id: 'bills', app: 'budget', label: 'Budget', items: async (date) => (date === today() ? [{ id: 'b1', title: 'Internet bill due', start: '21:00', end: '21:15' }] : []) }];
  const busyFor = async (from, to) => { const out = {}; if (!partner) return null; for (let d = from; d <= to; d = addDays(d, 1)) out[d] = [{ start: 540, end: 1020 }, { start: 1080, end: 1140 }]; return out; };
  // a pretend Clock (the real one is engines/clock) and the real notification engine on the dev clock
  const clockNow = () => zonedToEpoch(today(), hhmm(), 'UTC'); let fl = { phase: 'idle' };
  const clock = { focus: () => fl, leftSec: () => (fl.phase === 'idle' ? 0 : fl.paused ? fl.left : Math.max(0, Math.ceil((fl.endAt - clockNow()) / 1000))), startFocus: async (o) => { fl = { phase: 'work', paused: false, endAt: clockNow() + o.work * 60000, label: o.label, left: 0 }; return { msg: 'Focus started', undo: async () => { fl = { phase: 'idle' }; } }; }, pauseFocus: async () => { fl = { ...fl, paused: true, left: Math.max(0, Math.ceil((fl.endAt - clockNow()) / 1000)) }; }, resumeFocus: async () => { fl = { ...fl, paused: false, endAt: clockNow() + fl.left * 1000 }; }, endFocus: async () => { const r = { msg: 'Focus ended' }; fl = { phase: 'idle' }; return r; } };
  const notify = createNotify({ now: clockNow, tz: 'UTC', delivery: createDelivery([memoryChannel([])]) });
  S = createScheduleApp({ store, bus, today, hhmm, now: clockNow, me: () => uid, kv, deps: { clock, notify, tz: 'UTC', apps, sources, partner: { busy: busyFor }, flags: async () => ({ adapters: { mapbox: { enabled: !!travel } } }), call: travel ? async (name) => (name === 'mapsRoute' ? { durationSec: 1200, distanceM: 8000, source: 'dev' } : null) : null } });   // ?travel=1: the map service answers, so the Travel section shows
  S.useDev = true;
  if (!empty) {
    const wk = weekdayBlocks({ long, big }), we = weekendBlocks(), at = (name) => (wk.find((b) => b.activity.startsWith(name)) || {}).activity;   // linked by title, never by position
    await S.saveWeek(Object.fromEntries(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].map((d) => [d, { blocks: wk }]).concat(['Saturday', 'Sunday'].map((d) => [d, { blocks: we }]))));
    for (const e of EVENTS) await S.addEvent({ ...e, repeat: e.repeat || 'once' });
    await S.saveSettings({ places: [{ name: 'Home', lat: 51.5, lng: -0.12 }], travel: { on: false, mode: 'driving' } });
    const t = today(); await S.tick(t, (await S.day(t)).blocks.find((b) => b.title.startsWith('Morning run')).id, true); await S.tick(t, (await S.day(t)).blocks.find((b) => b.title.startsWith('Breakfast')).id, true);
    items.tasks.push({ id: 't1', title: long ? 'Draft the budget plan for the whole of next quarter in detail' : 'Draft the budget plan', detail: '45 min', minutes: 45, block: at('Deep work'), done: false }, { id: 't2', title: 'Reply to Sam about Saturday', detail: '10 min', minutes: 10, block: at('Deep work'), done: false }, { id: 't3', title: 'Book flights for March', detail: '20 min', minutes: 20, block: '', done: false }, { id: 't4', title: 'Call the plumber', detail: '10 min', minutes: 10, block: '', done: false });
    items.chores.push({ id: 'c1', title: 'Laundry', detail: 'Your turn', block: at('Tidy up'), done: false }, { id: 'c2', title: 'Take out recycling', detail: 'Sam\u2019s turn', block: at('Tidy up'), done: false }, { id: 'c3', title: 'Wipe the kitchen counters', detail: 'Your turn · 1 day late', late: true, block: at('Tidy up'), done: false });
    items.skin.push(...[['Cleanser', '1 pump', at('Morning skin')], ['Vitamin C serum', '3 drops', at('Morning skin')], ['Sunscreen', '2 finger lengths', at('Morning skin')], ['Night serum', '3 drops', at('Wind down')], ['Moisturiser', 'Pea size', at('Wind down')]].map((x, i) => ({ id: 'k' + i, title: x[0], detail: x[1], block: x[2], done: i === 0 })));
    items.diet.push({ id: 'm1', title: 'Oats, milk and berries', kcal: 480, block: at('Breakfast'), done: true }, { id: 'm2', title: 'Lentil soup, rice and salad', kcal: 620, block: at('Lunch'), done: false }, { id: 'm3', title: 'Tofu stir-fry and rice', kcal: 560, block: at('Dinner'), done: false });
  }
  if (banner && !empty) { const t = today(), lunch = (await S.day(t)).blocks.find((b) => b.title.startsWith('Lunch')); if (lunch) { await notify.submit({ app: 'schedule', kind: 'block', priority: 'due', title: 'Lunch with Sam at ' + lunch.startHM, at: clockNow() - 60000, deadline: clockNow() + 3600000, ref: { id: lunch.id, date: t }, key: 'dev_banner', actions: ['done', 'snooze'] }); await notify.tick(); } }
  return { engine: S, store, server, kv, notify, clock, deps: { apps, sources, people, geocode: null, open: null }, items };
}
