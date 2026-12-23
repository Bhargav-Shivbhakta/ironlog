// Reading and planning on the Calendar engine: a range of days from every source, birthdays and yearly days, deadlines, the Plan tray, suggested times, find a time, the settings and calendar chips.
import { addDays, daysBetween } from '../time/civil.js';
import { t as tr } from './strings.js';
import { niceWhen, niceDayMonth } from './fmt.js';
import { items as expandItems, sortItems } from './expand.js';
import * as SRC from './sources.js';
import * as V from './views.js';
import * as O from './occasions.js';
import * as MS from './milestones.js';
import * as P from './plan.js';
import * as F from './findtime.js';
import { feedItems } from './feed-items.js';
import { merge as mergeSettings, RULES } from './config.js';
import { toMin, fromMin } from './dates.js';
import { normalize } from './model.js';

export function createMore(c) {
  const { S, store, kv, ports, today, nowMin, me, emit, partnerId } = c;
  const kvGet = async (k, d) => { try { const v = kv && (await kv.get(k)); return v == null ? d : v; } catch { return d; } };
  const kvSet = async (k, v) => { try { if (kv) await kv.set(k, v); } catch { /* the device store is optional */ } };
  Object.assign(c, { kvGet, kvSet });
  const cap = (from, to) => (daysBetween(from, to) > RULES.rangeCap ? addDays(from, RULES.rangeCap) : to);
  // ---- shared milestones for circles ----
  // Another app's answer (tasks, chores, routine blocks, deadlines) never holds the calendar up: after PORT_MS the last answer it gave (or nothing) is used,
  // and a late answer is kept for the next draw. Offline, a port that waits for its server would otherwise leave the calendar undrawn (A11, 2026-12-22).
  const PORT_MS = 1500, lastOf = new Map(), slow = new Set();
  // slow: an app whose earlier call has not answered yet. Its next calls do not wait again (one wait per app, not one per day of a routine).
  const fromApp = (name, run, empty = []) => { const app = name.split('|')[0], last = () => (lastOf.has(name) ? lastOf.get(name) : empty); let p; try { p = Promise.resolve(run()); } catch { return Promise.resolve(last()); }
    p.then((x) => { lastOf.set(name, x); slow.delete(app); }, () => slow.delete(app));
    if (slow.has(app)) return Promise.resolve(last());
    let tm; return Promise.race([p.catch(() => last()), new Promise((r) => { tm = setTimeout(() => { slow.add(app); r(last()); }, PORT_MS); })]).finally(() => clearTimeout(tm)); };
  // the routine of each day: one ask for the whole window where the port can (Schedule reads its records once), else every day at once (one wait, not one per day)
  const routineDays = async (days) => {
    if (!ports.routine.range) return Promise.all(days.map((k) => fromApp('routine|' + k, () => ports.routine.blocks(k))));
    const by = new Map(days.map((k) => [k, []])), all = await fromApp('routine|' + days[0] + '|' + days[days.length - 1], () => ports.routine.range(days[0], days[days.length - 1]));
    for (const b of all || []) by.get(b.date)?.push(b);
    return days.map((k) => by.get(k));
  };
  const circlesPort = () => ports.circles || null; c.named = async (d) => (d && d.milestone && d.milestone.circleId ? { ...d, milestone: MS.clean(d.milestone, await circles()) } : d);
  const circles = async () => { const p = circlesPort(); if (!p || !p.list) return []; try { return (await fromApp('circles', () => p.list())) || []; } catch { return []; } };
  c.shareMilestone = async (rec, was) => {
    const p = circlesPort(), now = MS.milestoneOf(rec), prev = MS.milestoneOf({ milestone: was });
    try { if (prev && (!now || now.circleId !== prev.circleId) && p && p.unshare) await p.unshare(prev.circleId, { kind: 'events', id: rec.id }); } catch { /* the circle layer will catch up */ }
    if (!now) return null; if (!p || !p.share) return { note: tr('Circles are not set up yet, so only you see it'), kept: 'me' };
    let r; try { r = await p.share(now.circleId, { kind: 'events', id: rec.id }); } catch { r = { error: 'down' }; }
    if (r && r.error) return { note: MS.failText(r), kept: 'me', error: r.error };
    emit('milestone.shared', { ref: rec.id, circle: now.circleId }); return { note: tr('Shared with {name}', { name: now.name || tr('the circle') }), kept: 'circle' };
  };
  c.unshareMilestone = async (rec) => { const m = MS.milestoneOf(rec), p = circlesPort(); try { if (m && p && p.unshare) await p.unshare(m.circleId, { kind: 'events', id: rec.id }); } catch { /* the circle layer will catch up */ } };
  const circleItems = async (from, to) => { const p = circlesPort(); if (!p || !p.milestones) return []; try { return MS.items((await fromApp('milestones|' + from + '|' + to, () => p.milestones(from, to))) || [], from, to); } catch { return []; } };
  const holidayCache = new Map(); c.holidayCache = holidayCache;
  // paging back past what was read on open: read the older events once, then they stay
  let back = null;
  async function loadBack(from) {
    const lo = addDays(from, -30); while (back) await back; if (lo >= S.since) return;
    back = (async () => { const have = new Set([...S.events, ...S.partner].map((x) => x.id)), w = [['start.date', '>=', lo], ['start.date', '<', S.since]], pid = partnerId();
      const [a, b, p] = await Promise.all([c.tryQ('events', w), c.tryQ('events', w, { owner: null }), pid ? c.tryQ('events', w, { owner: pid }) : []]);
      const add = (l) => l.map(normalize).filter((x) => x && !have.has(x.id)); S.events.push(...add([...a, ...b])); S.partner.push(...add(p)); S.since = lo; })();
    try { await back; } finally { back = null; }
  }
  // the occasions that fall in [from, to] as items
  const occItems = (from, to) => {
    const out = [], y1 = +from.slice(0, 4), y2 = +to.slice(0, 4);
    for (const o of S.occasions) for (let y = y1; y <= y2; y++) { const date = O.dateIn(o, y); if (date < from || date > to) continue; out.push({ id: 'occ:' + o.id + ':' + date, ref: o.id, src: 'reminder', title: O.titleOf(o, cats()), date, t: null, dur: 0, who: o.scope === 'me' ? 'me' : 'both', scope: o.scope || 'home', kind: O.nameOf(cats(), o.categoryId), circle: o.circle === 'close' ? 'Close' : 'Other', repeat: o.year && o.kind === 'once' ? 'Once' : 'Every year', age: o.year ? y - o.year : null, remind: o.remind || 'day', icon: O.nameOf(cats(), o.categoryId) === 'Anniversary' ? 'heart' : O.nameOf(cats(), o.categoryId) === 'Birthday' ? 'cake' : 'bell' }); }
    return out;
  };
  const cats = () => { const hide = new Set(S.settings.hiddenKinds || []), own = new Set(S.cats.map((x) => x.id)); const l = O.DEFAULT_CATEGORIES.filter((x) => !hide.has(x.id) && !own.has(x.id)).concat(S.cats); return l.length ? l : O.DEFAULT_CATEGORIES; };
  const calOn = (id) => { const x = S.settings.calendars.find((k) => k.id === id); return !x || x.on !== false; };
  // every item of a window, from every source. {own: true} leaves out the partner and other apps' items (for clashes and busy times)
  async function range(from, to, o = {}) {
    to = cap(from, to); if (from < S.since) await loadBack(from); const tz = c.tz(), out = [], mine = me(), pid = partnerId();
    const lo = addDays(from, -1), hi = addDays(to, 1), near = (e) => e.repeat || (e.start.date <= hi && ((e.end && e.end.date) || e.start.date) >= lo);     // a cheap test first: most of 5 years of events are nowhere near the window (a zone can shift a day, hence the day either side)
    // Gathering years of events and weeks of routines is handed back to the screen every few milliseconds, so a tap is never stuck behind it.
    let since = performance.now(); const pace = async () => { if (performance.now() - since < 8) return; await new Promise((r) => setTimeout(r, 0)); since = performance.now(); };
    const all = S.events.slice().concat(!o.own && pid ? S.partner : []);
    for (let n = 0; n < all.length; n++) { const e = all[n]; if (!e.deleted && near(e)) out.push(...expandItems(e, from, to, { me: mine, partner: pid, tz })); if (n % 64 === 63) await pace(); }
    out.push(...occItems(from, to)); if (!o.own) out.push(...await circleItems(from, to));
    const tasks = !o.lite && ports.tasks && ports.tasks.list ? await fromApp('tasks', () => ports.tasks.list()) : []; out.push(...SRC.taskItems(tasks, 'me').filter((i) => i.date >= from && i.date <= to));
    if (!o.lite && !o.own && ports.chores && ports.chores.list) out.push(...SRC.choreItems(await fromApp('chores', () => ports.chores.list()), today()).filter((i) => i.date >= from && i.date <= to));
    if (!o.lite && ports.routine && ports.routine.blocks) { const days = []; for (let k = from; k <= to; k = addDays(k, 1)) days.push(k); const got = await routineDays(days);
      for (let n = 0; n < days.length; n++) { out.push(...SRC.linkTasks(SRC.routineItems(got[n], days[n], 'me'), tasks)); await pace(); } }
    if (!o.own && ports.deadlines && ports.deadlines.list) out.push(...SRC.deadlineItems(await fromApp('deadlines|' + from + '|' + to, () => ports.deadlines.list(from, to))));
    for (const cal of S.settings.calendars) { if (cal.on === false) continue; if (cal.kind === 'holiday') out.push(...SRC.holidayItems((await holidays(cal.country, +from.slice(0, 4))).concat(+to.slice(0, 4) !== +from.slice(0, 4) ? await holidays(cal.country, +to.slice(0, 4)) : []).filter((h) => h.date >= from && h.date <= to), cal.id)); else if (cal.kind === 'feed') out.push(...feedItems(cal, await kvGet('cal.feed.' + cal.id, null), from, to, { tz })); }
    for (const b of S.settings.filters.show.busy ? await busyRange(from, to) : []) out.push(b);
    let list = out.filter((i) => i.date >= from && i.date <= to);
    if (S.settings.pauseOnHolidays) { const hd = new Set(list.filter((i) => i.src === 'holiday').map((i) => i.date)); list = list.map((i) => (i.src === 'routine' && hd.has(i.date) ? { ...i, paused: true, sub: tr('Paused for the holiday') } : i)); }
    return list.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : sortItems(a, b)));
  }
  const holidays = async (cc, year) => { const k = cc + year, cached = holidayCache.get(k) || await kvGet('cal.hol.' + k, null); if (cached) { holidayCache.set(k, cached); return cached; } return []; };
  const busyRange = async (from, to) => (await kvGet('cal.busy', [])).filter((b) => b.date >= from && b.date <= to).map((b, i) => ({ id: 'busy:' + i + b.date, src: 'busy', title: tr('Busy'), date: b.date, t: b.t, dur: b.dur, who: 'me', sub: b.from || tr('Other calendar') }));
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
  // a yearly day is personal (kept in your own settings, only you see it) or for the household (the shared `occasions` kind); the person chooses per day
  const pdays = () => S.occasions.filter((x) => x.scope === 'me').map(({ scope, ...r }) => r);
  const savePersonal = () => saveSettings({ personalDays: pdays() });
  let pseq = 0; const pid = () => 'p' + c.nowMs().toString(36) + (pseq++).toString(36);
  const storeAdd = async (rec) => { if (rec.scope === 'me') { S.occasions.push(rec); await savePersonal(); } else { const { scope, id, ...rest } = rec; const rf = await store.create('occasions', rest); rec.id = rf.id; S.occasions.push(rec); } };
  const storeDel = async (rec) => { if (rec.scope === 'me') { S.occasions = S.occasions.filter((x) => x.id !== rec.id); await savePersonal(); } else { await store.softDelete(occRef(rec)); S.occasions = S.occasions.filter((x) => x.id !== rec.id); } };
  const storeBack = async (rec) => { if (rec.scope === 'me') await storeAdd(rec); else { await store.restore(occRef(rec)); S.occasions.push(rec); } };
  async function addOccasion(draft) {
    const r = O.validate(draft); if (!r.ok) return r; const scope = draft.scope === 'me' ? 'me' : 'home', rec = { id: scope === 'me' ? pid() : null, ...r.value, ...(draft.kind === 'Once' ? { once: true } : {}), scope };
    await storeAdd(rec); emit('occasions.changed', { id: rec.id });
    return { ok: true, id: rec.id, occasion: rec, msg: tr('Added {title} \u00b7 {when}', { title: O.titleOf(rec, cats()), when: niceDayMonth(rec.day, rec.month) }), undo: async () => { await storeDel(rec); emit('occasions.changed', { id: rec.id }); } };
  }
  async function updateOccasion(id, draft) {
    const o = S.occasions.find((x) => x.id === id); if (!o) return null; const r = O.validate({ ...o, ...draft }); if (!r.ok) return r;
    const scope = draft.scope ? (draft.scope === 'me' ? 'me' : 'home') : o.scope || 'home';
    if (scope !== (o.scope || 'home')) { const before = { ...o }, a = await addOccasion({ ...o, ...draft, scope }); await storeDel(o); emit('occasions.changed', { id }); return { ok: true, id: a.id, msg: tr('Saved {title}', { title: a.occasion.name }), undo: async () => { await storeDel(a.occasion); await storeBack(before); emit('occasions.changed', { id }); } }; }
    const old = {}, f = {}; for (const k of Object.keys(r.value)) if (JSON.stringify(o[k]) !== JSON.stringify(r.value[k])) { old[k] = o[k] === undefined ? null : o[k]; f[k] = r.value[k]; }
    if (!Object.keys(f).length) return { ok: true, msg: tr('No changes'), undo: async () => {} };
    const put = async (x) => { if (o.scope === 'me') { Object.assign(o, x); await savePersonal(); } else { await store.update(occRef(o), x); Object.assign(o, x); } emit('occasions.changed', { id }); };
    await put(f); return { ok: true, msg: tr('Saved {title}', { title: o.name }), undo: async () => { await put(old); } };
  }
  async function removeOccasion(id) { const o = S.occasions.find((x) => x.id === id); if (!o) return null; const keep = { ...o }; await storeDel(o); emit('occasions.changed', { id }); return { ok: true, msg: tr('Deleted {title}', { title: o.name }), undo: async () => { await storeBack(keep); emit('occasions.changed', { id }); } }; }
  const upcomingOccasions = (days = 30) => O.upcoming(S.occasions, today(), days).map((o) => ({ ...o, title: O.titleOf(o, cats()), kindName: O.nameOf(cats(), o.categoryId), ideas: o.circle === 'close' ? O.giftIdeas(o, { age: o.age }) : [], card: O.cardIdea(o, cats()) }));
  const occasion = (id) => { const o = S.occasions.find((x) => x.id === id); if (!o) return null; const date = O.next(o, today()); return { id: o.id, name: o.name, date, circle: o.circle === 'close' ? 'C' : 'O', kind: O.nameOf(cats(), o.categoryId), ideas: O.giftIdeas(o, { age: O.ageOn(o, date) }), card: O.cardIdea(o, cats()) }; };
  async function addCategory(name) { const n = String(name || '').trim().slice(0, 40); if (!n) return { error: 'name', message: tr('Add a name for the kind.') }; if (cats().some((x) => x.name.toLowerCase() === n.toLowerCase())) return { error: 'dup', message: tr('That kind already exists.') }; const rf = await store.create('occasionCategories', { name: n, icon: 'bell' }); S.cats = [...S.cats, { id: rf.id, name: n, icon: 'bell' }]; return { ok: true, id: rf.id, msg: tr('Added {title}', { title: n }), undo: async () => { await store.softDelete({ kind: 'occasionCategories', id: rf.id }); S.cats = S.cats.filter((x) => x.id !== rf.id); } }; }
  // removing a kind that is in use moves those days to the first kind that is left (as the old app did); Undo puts both back
  async function removeCategory(id) {
    const gone = cats().find((x) => x.id === id); if (!gone) return null;
    const rest = cats().filter((x) => x.id !== id); if (!rest.length) return { error: 'last', message: tr('Keep at least one kind.') };
    const used = S.occasions.filter((o) => o.categoryId === id).map((o) => o.id), own = S.cats.some((x) => x.id === id), hidden = S.settings.hiddenKinds || [];
    for (const oid of used) await updateOccasion(oid, { categoryId: rest[0].id });
    if (own) await store.softDelete({ kind: 'occasionCategories', id }); else await saveSettings({ hiddenKinds: [...hidden, id] });
    S.cats = S.cats.filter((x) => x.id !== id);
    return { ok: true, moved: used.length, msg: tr('Deleted {title}', { title: gone.name }) + (used.length ? ' \u00b7 ' + tr('{n} moved to {name}', { n: used.length, name: rest[0].name }) : ''), undo: async () => { if (own) { await store.restore({ kind: 'occasionCategories', id }); S.cats.push(gone); } else await saveSettings({ hiddenKinds: hidden }); for (const oid of used) await updateOccasion(oid, { categoryId: id }); } };
  }
  // ---- plan tray, suggestions, blocks ----
  const tray = async () => P.tray(ports.tasks && ports.tasks.list ? await ports.tasks.list() : [], { limit: RULES.tray });
  async function dropTask(taskId, date, startMin) { const task = ports.tasks && ports.tasks.get ? await ports.tasks.get(taskId) : ((await ports.tasks.list()).find((t) => t.id === taskId)); if (!task) return { error: 'gone', message: tr('That task is gone.') }; const b = P.blockFor(task, date, startMin); const r = await c.add({ ...b, startTime: b.time }); if (r.ok && ports.tasks.schedule) await ports.tasks.schedule(taskId, date, b.time); return r.ok ? { ...r, msg: tr('Planned {title} \u00b7 {when}', { title: r.event.title, when: niceWhen(date, b.time, today()) }) } : r; }
  async function suggestions() {
    const tasks = ports.tasks && ports.tasks.list ? await ports.tasks.list() : [], first = today(), last = addDays(first, 14), all = await range(first, last, { own: true });
    return P.suggest(tasks, { today: first, nowMin: nowMin(), dayBusy: (d) => P.busyOf(all.filter((i) => i.date === d)), window: S.settings.window });
  }
  const acceptSuggestion = async (s) => dropTask(s.taskId, s.date, s.start);
  const setProgress = async (taskId, p) => (ports.tasks && ports.tasks.setProgress ? ports.tasks.setProgress(taskId, p) : { error: 'unavailable', message: tr('Progress is saved in To-Do.') });
  const breakDown = async (taskId, steps) => { const task = ports.tasks && ports.tasks.get ? await ports.tasks.get(taskId) : null; if (!task || !task.due) return { error: 'due', message: tr('Give the task a day first.') }; const list = P.spreadSteps(steps, { due: task.due, today: today() }); if (!ports.tasks.addMany) return { error: 'unavailable', message: tr('Steps are made in To-Do.') }; return ports.tasks.addMany(list.map((s) => ({ ...s, parent: taskId }))); };
  // ---- find a time for both ----
  async function findTime({ minutes = 60, days = 7, from = null, withPartner = true, extra = [] } = {}) {
    const first = from || today(), last = addDays(first, days * 2), mineAll = await range(first, last, { own: true }), pid = partnerId();
    const busyMine = (d) => P.busyOf(mineAll.filter((i) => i.date === d)).concat(extra.filter((b) => b.date === d).map((b) => ({ start: b.start, end: b.end })));
    const people = [{ id: 'me', busyOn: busyMine, window: S.settings.window }];
    if (withPartner && pid) { const pe = S.partner.filter((e) => !e.deleted).flatMap((e) => expandItems(e, first, last, { me: me(), partner: pid, tz: c.tz() })); people.push({ id: 'partner', busyOn: (d) => P.busyOf(pe.filter((i) => i.date === d)), window: S.settings.window }); }
    return { people: people.length, slots: F.find(people, { minutes, from: first, today: today(), nowMin: nowMin(), days }) };
  }
  return { circles, range, view, saveSettings, setFilter, chips, toggleCalendar, addOccasion, updateOccasion, removeOccasion, upcomingOccasions, occasion, addCategory, removeCategory, categories: cats, tray, dropTask, suggestions, acceptSuggestion, setProgress, breakDown, findTime, holidays: (cc, y) => holidays(cc, y), holidayCache, occItems, kvGet, kvSet, fromMin };
}
