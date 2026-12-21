// The dev build of the Calendar engine: the memory store, made-up people, events, tasks, chores, routine and a pretend server. Real data uses the real store (register.js).
import { createStore } from '../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../data/store/memory-backend.js';
import { createCalendarApp } from '../../engines/calendar/index.js';
import { build } from '../../engines/calendar/model.js';
import { addDays, weekday } from '../../engines/time/civil.js';
import { PEOPLE, EVENTS, OCCASIONS, TASKS, CHORES, ROUTINE, DEADLINES, HOLIDAYS, longen, manyEvents } from './sample.js';

export async function createDevCalendar({ bus, today, nowMin, kv, long = false, many = false, empty = false, keys = null, offline = false }) {
  const server = createMemoryServer({}), backend = createMemoryBackend({ server }); let n = 0;
  const store = createStore({ backend, bus, ids: () => 'dev' + ++n + Math.random().toString(36).slice(2, 5) });
  store.plug({ session: () => ({ uid: 'alex', hid: 'home' }), permit: () => true, historyEntry: (e) => ({ ...e }) });   // the sample partner lets you edit their calendar
  for (const k of ['events', 'occasions', 'occasionCategories', 'settings']) store.watch(k, [], () => {});
  store.watch('events', [], () => {}, { owner: null }); store.watch('events', [], () => {}, { owner: 'sam' });
  const samStore = createStore({ backend: createMemoryBackend({ server }), bus: null, ids: () => 'sam' + ++n + Math.random().toString(36).slice(2, 5) }); samStore.plug({ session: () => ({ uid: 'sam', hid: 'home' }), permit: () => true });
  let tasks = TASKS.map((t) => ({ ...t })); const chores = CHORES.map((c) => ({ ...c })), act = [];
  const shared = new Set();
  const ports = {
    circles: { list: async () => [{ id: 'c1', name: 'Study group', members: [{ name: 'Jo' }, { name: 'Sam' }] }, { id: 'c2', name: 'Running club', members: [{ name: 'Lee' }] }], share: async (cid, ref) => { shared.add(ref.id); return { ok: true }; }, unshare: async (cid, ref) => { shared.delete(ref.id); }, milestones: async () => [{ id: 'm1', title: 'Group exam day', date: addDays(today(), 5), circleId: 'c1', circleName: 'Study group', by: 'Jo' }] },
    tasks: { list: async () => tasks.map((t) => ({ ...t })), get: async (id) => tasks.find((t) => t.id === id) || null, schedule: async (id, date, time) => { const t = tasks.find((x) => x.id === id); if (t) { t.due = date; t.dueTime = time; } return { ok: true }; },
      setProgress: async (id, p) => { const t = tasks.find((x) => x.id === id); if (!t) return { error: 'gone', message: 'That task is gone.' }; const old = t.progress; t.progress = p; return { ok: true, msg: 'Progress saved', undo: async () => { t.progress = old; } }; },
      addMany: async (list) => { for (const l of list) tasks.push({ id: 'tk' + (tasks.length + 1) + 'x', title: l.title, due: l.due, est: l.est || 30 }); return { ok: true }; } },
    chores: { list: async () => chores, skip: async () => ({ ok: true }), unskip: async () => ({ ok: true }) },
    routine: { blocks: async (date) => (long || many ? [] : ROUTINE[weekday(date)] || []) }, deadlines: { list: async (from, to) => DEADLINES.filter((d) => d.date >= from && d.date <= to) },
    notes: { createList: async (title, items) => ({ ok: true, id: 'note1' }), removeList: async () => ({ ok: true }) }, diet: { markOutside: async () => ({ ok: true }), unmarkOutside: async () => ({ ok: true }) }, names: { unseen: async () => [] },
  };
  const E = createCalendarApp({ store, bus, today, nowMin, nowMs: () => Date.now(), me: 'alex', people: () => PEOPLE, partnerId: () => 'sam', hasHousehold: () => true, ports, call: offline ? null : callFn(keys), kv, tz: 'UTC', locale: 'en-GB' });
  await E.load(); E.store = store;
  if (!empty) {
    const mon = addDays(today(), -weekday(today()) + 1 - (weekday(today()) === 0 ? 7 : 0)), items = many ? manyEvents(70, mon) : EVENTS;
    for (const [i, [title, off, time, mins, x]] of items.entries()) {
      const date = addDays(mon, off), t = long ? longen(title, i) : title;
      if (x.who === 'sam') { const r = build({ title: t, date, startTime: time, minutes: mins, place: x.place || '', repeat: x.repeat || null, alerts: [] }, { me: 'sam', tz: 'UTC' }); if (r.ok) await samStore.create('events', r.value); continue; }
      await E.add({ title: t, date, startTime: time, minutes: mins, allDay: !!x.allDay, endDate: x.endOff != null ? addDays(mon, x.endOff) : undefined, place: long && x.place ? longen(x.place, i) : x.place || '', url: x.url || '', repeat: x.repeat || null, alerts: x.alerts, kind: x.kind || 'event', shared: !!x.shared, countdown: !!x.countdown, }, { quiet: true, noClash: true });
    }
    for (const [name, month, day, circle, categoryId] of OCCASIONS) await E.addOccasion({ name: long ? longen(name, 1) : name, month, day, circle, categoryId });
    await E.load();
    if (!keys) await E.saveSettings({ calendars: [{ id: 'hol-GB', kind: 'holiday', name: 'Public holidays', country: 'GB', on: true }] });
    await E.kvSet('cal.hol.GB' + today().slice(0, 4), HOLIDAYS.filter((h) => h.date.startsWith(today().slice(0, 4)))); await E.kvSet('cal.hol.GB' + (+today().slice(0, 4) + 1), HOLIDAYS.filter((h) => h.date.startsWith(String(+today().slice(0, 4) + 1))));
  }
  return { engine: E, store, call: callFn(keys), server, ports, act };
}
function callFn(keys) {
  const k = keys || {};
  return async (name, p) => { await new Promise((r) => setTimeout(r, 30));
    if (name === 'adapters.status') return { holidays: true, feeds: true, google: !!k.sync, microsoft: !!k.sync, icloud: !!k.sync, ai: !!k.ai, maps: !!k.maps, weather: !!k.weather, push: !!k.push, email: !!k.invites, booking: !!k.booking, feedlink: true };
    if (name === 'calendar.holidays') return { holidays: HOLIDAYS.filter((h) => h.date.startsWith(String(p.year))) };
    if (name === 'adapters.ai.eventFromImage' || name === 'adapters.ai.eventFromText') return { events: [{ title: 'Parents evening', date: '2026-12-21', time: '18:30', minutes: 30, place: 'School hall', confidence: 0.9 }] };
    if (name === 'calendar.feedlink') return { url: 'https://example.com/cal/demo-token.ics', ok: true };
    if (name === 'calendar.feed.fetch') return { text: 'BEGIN:VCALENDAR\r\nX-WR-CALNAME:School terms\r\nBEGIN:VEVENT\r\nUID:t1\r\nDTSTART;VALUE=DATE:20270104\r\nSUMMARY:Spring term starts\r\nEND:VEVENT\r\nEND:VCALENDAR' };
    if (name === 'push.status') return { enabled: !!k.push, vapidPublicKey: 'demo' }; if (name.startsWith('push.')) return { ok: true };
    return {};
  };
}
