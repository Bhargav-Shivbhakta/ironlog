// Reading and planning on the Calendar engine: a range of days from every source, birthdays and yearly days, deadlines, the Plan tray, suggested times, find a time, the settings and calendar chips.
import { addDays, daysBetween } from '../time/civil.js';
import { items as expandItems, sortItems } from './expand.js';
import * as SRC from './sources.js';
import * as V from './views.js';
import * as O from './occasions.js';
import * as P from './plan.js';
import * as F from './findtime.js';
import { feedItems } from './subs.js';
import { merge as mergeSettings, RULES } from './config.js';
import { toMin, fromMin } from './dates.js';

export function createMore(c) {
  const { S, store, kv, ports, today, nowMin, me, emit, partnerId } = c;
  const kvGet = async (k, d) => { try { const v = kv && (await kv.get(k)); return v == null ? d : v; } catch { return d; } };
  const kvSet = async (k, v) => { try { if (kv) await kv.set(k, v); } catch { /* the device store is optional */ } };
  Object.assign(c, { kvGet, kvSet });
  const cap = (from, to) => (daysBetween(from, to) > RULES.rangeCap ? addDays(from, RULES.rangeCap) : to);
  const holidayCache = new Map(); c.holidayCache = holidayCache;
  // the occasions that fall in [from, to] as items
  const occItems = (from, to) => {
    const out = [], y1 = +from.slice(0, 4), y2 = +to.slice(0, 4);
    for (const o of S.occasions) for (let y = y1; y <= y2; y++) { const date = O.dateIn(o, y); if (date < from || date > to) continue; out.push({ id: 'occ:' + o.id + ':' + date, ref: o.id, src: 'reminder', title: O.titleOf(o, cats()), date, t: null, dur: 0, who: 'both', kind: O.nameOf(cats(), o.categoryId), circle: o.circle === 'close' ? 'Close' : 'Other', repeat: o.year && o.kind === 'once' ? 'Once' : 'Every year', age: o.year ? y - o.year : null, remind: o.remind || 'day', icon: O.nameOf(cats(), o.categoryId) === 'Anniversary' ? 'heart' : O.nameOf(cats(), o.categoryId) === 'Birthday' ? 'cake' : 'bell' }); }
    return out;
  };
  const cats = () => (S.cats.length ? S.cats : O.DEFAULT_CATEGORIES);
  const calOn = (id) => { const x = S.settings.calendars.find((k) => k.id === id); return !x || x.on !== false; };
  // every item of a window, from every source. {own: true} leaves out the partner and other apps' items (for clashes and busy times)
  async function range(from, to, o = {}) {
    to = cap(from, to); const tz = c.tz(), out = [], mine = me(), pid = partnerId();
    for (const e of S.events) if (!e.deleted) out.push(...expandItems(e, from, to, { me: mine, partner: pid, tz }));
    if (!o.own && pid) for (const e of S.partner) if (!e.deleted) out.push(...expandItems(e, from, to, { me: mine, partner: pid, tz }));
    out.push(...occItems(from, to));
    if (ports.tasks && ports.tasks.list) out.push(...SRC.taskItems(await ports.tasks.list(), 'me').filter((i) => i.date >= from && i.date <= to));
    if (!o.own && ports.chores && ports.chores.list) out.push(...SRC.choreItems(await ports.chores.list(), today()).filter((i) => i.date >= from && i.date <= to));
    if (ports.routine && ports.routine.blocks) for (let k = from; k <= to; k = addDays(k, 1)) out.push(...SRC.routineItems(await ports.routine.blocks(k), k, 'me'));
    if (!o.own && ports.deadlines && ports.deadlines.list) out.push(...SRC.deadlineItems(await ports.deadlines.list(from, to)));
    for (const cal of S.settings.calendars) { if (cal.on === false) continue; if (cal.kind === 'holiday') out.push(...SRC.holidayItems((await holidays(cal.country, +from.slice(0, 4))).concat(+to.slice(0, 4) !== +from.slice(0, 4) ? await holidays(cal.country, +to.slice(0, 4)) : []).filter((h) => h.date >= from && h.date <= to), cal.id)); else if (cal.kind === 'feed') out.push(...feedItems(cal, await kvGet('cal.feed.' + cal.id, null), from, to, { tz })); }
    for (const b of S.settings.filters.show.busy ? await busyRange(from, to) : []) out.push(b);
    let list = out.filter((i) => i.date >= from && i.date <= to);
    if (S.settings.pauseOnHolidays) { const hd = new Set(list.filter((i) => i.src === 'holiday').map((i) => i.date)); list = list.map((i) => (i.src === 'routine' && hd.has(i.date) ? { ...i, paused: true, sub: 'Paused for the holiday' } : i)); }
    return list.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : sortItems(a, b)));
  }
  const holidays = async (cc, year) => { const k = cc + year, cached = holidayCache.get(k) || await kvGet('cal.hol.' + k, null); if (cached) { holidayCache.set(k, cached); return cached; } return []; };
  const busyRange = async (from, to) => (await kvGet('cal.busy', [])).filter((b) => b.date >= from && b.date <= to).map((b, i) => ({ id: 'busy:' + i + b.date, src: 'busy', title: 'Busy', date: b.date, t: b.t, dur: b.dur, who: 'me', sub: b.from || 'Other calendar' }));
  // ---- the day, week and month, with the settings' filter ----
  const filter = () => S.settings.filters;
  const view = {
    day: async (date) => V.dayItems(await range(date, date), date, filter(), today(), nowMin()),
    week: async (wk) => { const st = V.weekStrip([], wk, wk, filter(), today(), nowMin()); const all = await range(st[0].date, st[6].date); return { all, strip: V.weekStrip(all, wk, wk, filter(), today(), nowMin()) }; },
    month: async (k7, sel) => { const first = k7 + '-01', all = await range(first, addDays(first, 41)); const hv = V.heavyWeeks(all, first, 6); return { all, grid: V.monthGrid(all, k7, sel || today(), filter(), today(), nowMin(), hv.heavy), heavy: hv }; },
    list: async (from, days = 30) => V.agenda(await range(from, addDays(from, days - 1)), from, days, filter(), today(), nowMin()),
    deadlines: async (days = 60) => V.deadlines((await range(today(), addDays(today(), days))).filter((i) => V.visible(i, filter())), today(), days),
    search: async (q) => { const all = await range(addDays(today(), -60), addDays(today(), 180)); return V.search(all.filter((i) => V.visible(i, filter())), q, today()); },
    next: async () => { const all = await range(today(), addDays(today(), 14)); return V.nextUp(all, filter(), today(), nowMin()); },
    all: range,
  };
  // ---- calendar chips (CR-02) and the Show sheet ----
  async function saveSettings(fields) { const old = { ...S.settings }; S.settings = mergeSettings({ ...S.settings, ...fields }); await store.create('settings', JSON.parse(JSON.stringify(S.settings)), { id: 'calendar' }); emit('settings.changed', { area: 'calendar', keys: Object.keys(fields) }); return old; }
  const setFilter = async (patch) => { const f = filter(), old = JSON.parse(JSON.stringify(f)); await saveSettings({ filters: { ...f, ...patch, show: { ...f.show, ...(patch.show || {}) }, calendars: { ...f.calendars, ...(patch.calendars || {}) } } }); return { ok: true, undo: async () => { await saveSettings({ filters: old }); } }; };
  const chips = () => { const f = filter(), o = [{ id: 'me', name: 'Me', kind: 'person', on: f.who !== 'partneronly' }]; if (partnerId()) o.push({ id: 'partner', name: (c.people().find((p) => p.id === partnerId()) || {}).name || 'Partner', kind: 'person', on: f.who !== 'me' }); o.push({ id: 'household', name: 'Household', kind: 'household', on: true }); for (const x of S.settings.calendars) o.push({ id: x.id, name: x.name, kind: x.kind, on: x.on !== false, color: x.color || null }); return o; };
  async function toggleCalendar(id, on) { const cal = S.settings.calendars.find((k) => k.id === id); if (!cal) return null; const before = cal.on !== false; await saveSettings({ calendars: S.settings.calendars.map((k) => (k.id === id ? { ...k, on } : k)) }); return { ok: true, undo: async () => { await saveSettings({ calendars: S.settings.calendars.map((k) => (k.id === id ? { ...k, on: before } : k)) }); } }; }
  // ---- birthdays and yearly days ----
  const occRef = (o) => ({ kind: 'occasions', id: o.id });
  async function addOccasion(draft) { const r = O.validate(draft); if (!r.ok) return r; const rf = await store.create('occasions', { ...r.value, ...(draft.kind === 'Once' ? { once: true } : {}) }), rec = { id: rf.id, ...r.value }; S.occasions.push(rec); emit('occasions.changed', { id: rec.id }); return { ok: true, id: rec.id, occasion: rec, msg: 'Added ' + O.titleOf(rec, cats()) + ' \u00b7 ' + rec.day + '/' + rec.month, undo: async () => { await store.softDelete(occRef(rec)); S.occasions = S.occasions.filter((x) => x.id !== rec.id); emit('occasions.changed', { id: rec.id }); } }; }
  async function updateOccasion(id, draft) { const o = S.occasions.find((x) => x.id === id); if (!o) return null; const r = O.validate({ ...o, ...draft }); if (!r.ok) return r; const old = {}, f = {}; for (const k of Object.keys(r.value)) if (JSON.stringify(o[k]) !== JSON.stringify(r.value[k])) { old[k] = o[k] === undefined ? null : o[k]; f[k] = r.value[k]; } if (!Object.keys(f).length) return { ok: true, msg: 'No changes', undo: async () => {} }; await store.update(occRef(o), f); Object.assign(o, f); emit('occasions.changed', { id }); return { ok: true, msg: 'Saved ' + o.name, undo: async () => { await store.update(occRef(o), old); Object.assign(o, old); emit('occasions.changed', { id }); } }; }
  async function removeOccasion(id) { const o = S.occasions.find((x) => x.id === id); if (!o) return null; await store.softDelete(occRef(o)); S.occasions = S.occasions.filter((x) => x.id !== id); emit('occasions.changed', { id }); return { ok: true, msg: 'Deleted ' + o.name, undo: async () => { await store.restore(occRef(o)); S.occasions.push(o); emit('occasions.changed', { id }); } }; }
  const upcomingOccasions = (days = 30) => O.upcoming(S.occasions, today(), days).map((o) => ({ ...o, title: O.titleOf(o, cats()), kindName: O.nameOf(cats(), o.categoryId), ideas: o.circle === 'close' ? O.giftIdeas(o, { age: o.age }) : [], card: O.cardIdea(o, cats()) }));
  const occasion = (id) => { const o = S.occasions.find((x) => x.id === id); if (!o) return null; const date = O.next(o, today()); return { id: o.id, name: o.name, date, circle: o.circle === 'close' ? 'C' : 'O', kind: O.nameOf(cats(), o.categoryId), ideas: O.giftIdeas(o, { age: O.ageOn(o, date) }), card: O.cardIdea(o, cats()) }; };
  async function addCategory(name) { const n = String(name || '').trim().slice(0, 40); if (!n) return { error: 'name', message: 'Add a name for the kind.' }; if (cats().some((x) => x.name.toLowerCase() === n.toLowerCase())) return { error: 'dup', message: 'That kind already exists.' }; const rf = await store.create('occasionCategories', { name: n, icon: 'bell' }); S.cats = [...cats(), { id: rf.id, name: n, icon: 'bell' }]; return { ok: true, id: rf.id, undo: async () => { await store.softDelete({ kind: 'occasionCategories', id: rf.id }); S.cats = S.cats.filter((x) => x.id !== rf.id); } }; }
  async function removeCategory(id) { if (S.occasions.some((o) => o.categoryId === id)) return { error: 'used', message: 'Some yearly days use this kind. Change them first.' }; await store.softDelete({ kind: 'occasionCategories', id }); const gone = S.cats.find((x) => x.id === id); S.cats = S.cats.filter((x) => x.id !== id); return { ok: true, undo: async () => { await store.restore({ kind: 'occasionCategories', id }); if (gone) S.cats.push(gone); } }; }
  // ---- plan tray, suggestions, blocks ----
  const tray = async () => P.tray(ports.tasks && ports.tasks.list ? await ports.tasks.list() : [], { limit: RULES.tray });
  async function dropTask(taskId, date, startMin) { const task = ports.tasks && ports.tasks.get ? await ports.tasks.get(taskId) : ((await ports.tasks.list()).find((t) => t.id === taskId)); if (!task) return { error: 'gone', message: 'That task is gone.' }; const b = P.blockFor(task, date, startMin); const r = await c.add({ ...b, startTime: b.time }); if (r.ok && ports.tasks.schedule) await ports.tasks.schedule(taskId, date, b.time); return r.ok ? { ...r, msg: r.msg.replace('Added', 'Planned') } : r; }
  async function suggestions() {
    const tasks = ports.tasks && ports.tasks.list ? await ports.tasks.list() : [], first = today(), last = addDays(first, 14), all = await range(first, last, { own: true });
    return P.suggest(tasks, { today: first, nowMin: nowMin(), dayBusy: (d) => P.busyOf(all.filter((i) => i.date === d)), window: S.settings.window });
  }
  const acceptSuggestion = async (s) => dropTask(s.taskId, s.date, s.start);
  const setProgress = async (taskId, p) => (ports.tasks && ports.tasks.setProgress ? ports.tasks.setProgress(taskId, p) : { error: 'unavailable', message: 'Progress is saved in To-Do.' });
  const breakDown = async (taskId, steps) => { const task = ports.tasks && ports.tasks.get ? await ports.tasks.get(taskId) : null; if (!task || !task.due) return { error: 'due', message: 'Give the task a day first.' }; const list = P.spreadSteps(steps, { due: task.due, today: today() }); if (!ports.tasks.addMany) return { error: 'unavailable', message: 'Steps are made in To-Do.' }; return ports.tasks.addMany(list.map((s) => ({ ...s, parent: taskId }))); };
  // ---- find a time for both ----
  async function findTime({ minutes = 60, days = 7, from = null, withPartner = true, extra = [] } = {}) {
    const first = from || today(), last = addDays(first, days * 2), mineAll = await range(first, last, { own: true }), pid = partnerId();
    const busyMine = (d) => P.busyOf(mineAll.filter((i) => i.date === d)).concat(extra.filter((b) => b.date === d).map((b) => ({ start: b.start, end: b.end })));
    const people = [{ id: 'me', busyOn: busyMine, window: S.settings.window }];
    if (withPartner && pid) { const pe = S.partner.filter((e) => !e.deleted).flatMap((e) => expandItems(e, first, last, { me: me(), partner: pid, tz: c.tz() })); people.push({ id: 'partner', busyOn: (d) => P.busyOf(pe.filter((i) => i.date === d)), window: S.settings.window }); }
    return { people: people.length, slots: F.find(people, { minutes, from: first, today: today(), nowMin: nowMin(), days }) };
  }
  return { range, view, saveSettings, setFilter, chips, toggleCalendar, addOccasion, updateOccasion, removeOccasion, upcomingOccasions, occasion, addCategory, removeCategory, categories: cats, tray, dropTask, suggestions, acceptSuggestion, setProgress, breakDown, findTime, holidays: (cc, y) => holidays(cc, y), holidayCache, occItems, kvGet, kvSet, fromMin };
}
