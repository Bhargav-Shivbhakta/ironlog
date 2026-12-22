// The Schedule engine: reads and writes through data/ (kinds routines, blockDone, scheduleCategories, events, settings), announces on core/bus.
// A day is built from: the routine's blocks for that weekday (alternating weeks resolved), the ticks and moves saved for that date, the person's events (repeats
// expanded), and the sources other apps show in the day (workout, trip, bills, chores, timed tasks, external calendars).
// Dates are 'YYYY-MM-DD' from `today()`; `hhmm()` is the wall clock. Minutes are minutes since midnight of the routine day (an overnight block ends after 1440).
import { addDays, weekday } from '../time/civil.js';
import { toMin, hm, routineNow, span, isoOf } from './clock.js';
import { WEEK_ORDER, dayName, resolveDay, withIds, sorted, progress } from './blocks.js';
import { eventsForDate, freeWindows, freeSlots as freeSlotsOf, isFlexible, nextFree } from './agenda.js';
import { calendarEvents } from './external-events.js';
import { allOf, categorize, CAN_MOVE, metaOf } from './categories.js';
import { linkOf } from './links.js';
import { dayShape, dayBounds } from './routines.js';
import { createMore } from './engine-more.js';
import { createExtras } from './extras.js';

const clean = (o) => JSON.parse(JSON.stringify(o));
export const tickId = (date, blockId) => `${date}_${blockId}`;

// deps: {store, bus, today, hhmm, now?, me, people?, nameOf?, kv, deps?: {apps:{tasks,chores,skin,diet,training,grocery}, sources:[], external, call, flags, geocode, clock, training}}
export function createSchedule(d) {
  const { store, bus, kv } = d, hhmm = d.hhmm || (() => '00:00'), now = d.now || Date.now, ext = d.deps || {}, apps = ext.apps || {};
  const emit = (type, data) => { try { return bus && bus.emit(type, data); } catch { return null; } };     // an event the catalogue has not got yet never breaks an action
  const put = (kind, id, data, owner) => store.create(kind, clean(data), { id, ...(owner !== undefined ? { owner } : {}) });
  const wall = () => ({ date: d.today(), minutes: toMin(hhmm()) });
  const rnow = () => routineNow(wall());
  const settingsRef = { kind: 'settings', id: 'schedule' };
  const S = { today: d.today, store, bus, kv, deps: ext, emit, put, clean, now, hhmm, wall, rnow };

  // ---- settings and categories ----
  S.settings = async () => ({ activeSet: 'main', sources: {}, canMove: {}, followDay: null, shape: { before: 30, after: 0 }, studyOpen: true, auto: { workoutsOn: false, groceryOn: false, groceryWeekday: 6 }, places: [], travel: { on: false, mode: 'driving' }, review: { morning: true, evening: true, weekly: true }, share: {}, hidden: [], pausedUntil: 0, ...((await store.get(settingsRef)) || {}) });
  S.saveSettings = async (fields) => { await put('settings', 'schedule', fields); emit('settings.changed', { area: 'schedule', keys: Object.keys(fields) }); };
  S.categories = async () => { const c = (await store.get({ kind: 'scheduleCategories', id: 'main' })) || {}; return { cats: allOf(c.saved || {}, c.customOrder || []), pins: c.pins || {}, saved: c.saved || {}, customOrder: c.customOrder || [] }; };
  S.saveCategories = async ({ saved, pins, customOrder }) => put('scheduleCategories', 'main', { saved, pins, customOrder });
  S.canMove = async () => ({ ...CAN_MOVE, ...((await S.settings()).canMove || {}) });

  // ---- the routine ----
  const rid = (set, day) => (set === 'main' ? day : `${set}:${day}`);
  S.week = async (set) => {
    const st = await S.settings(), sid = set || st.activeSet, rows = await store.query('routines', []), w = {};
    for (const day of WEEK_ORDER) w[day] = { blocks: [], variants: null };
    for (const r of rows) { if (r.deleted) continue; const m = /^(?:(.+):)?(\w+)$/.exec(r.id); if (!m || !w[m[2]] || (m[1] || 'main') !== sid) continue; w[m[2]] = { blocks: withIds(r.blocks || []), variants: r.variants || null }; }
    return w;
  };
  S.saveDay = async (day, blocks, variants = null, set) => { const sid = set || (await S.settings()).activeSet; await put('routines', rid(sid, day), { weekday: day, set: sid, blocks: withIds(sorted(blocks)).map(({ ...b }) => b), variants: variants || null }); emit('routine.changed', { weekday: day }); };
  S.saveWeek = async (weekObj, set) => { for (const day of WEEK_ORDER) if (weekObj[day]) await S.saveDay(day, weekObj[day].blocks || weekObj[day], weekObj[day].variants || null, set); };
  const blocksOf = (week, date) => resolveDay(week[dayName(date)], date);

  // ---- a day ----
  S.ticks = async (date) => { const rows = await store.query('blockDone', [['date', '==', date]]).catch(() => []); const m = new Map(); rows.forEach((r) => { if (!r.deleted) m.set(r.blockId, r); }); return m; };
  S.movedIn = async (date) => (await store.query('blockDone', [['moveTo', '==', date]]).catch(() => [])).filter((r) => !r.deleted);
  // my events and the household's shared ones (two spaces; no household yet = mine only)
  const bothEvents = async (where) => { const [mine, shared] = await Promise.all([store.query('events', where), store.query('events', where, { owner: null }).catch((e) => { if (e.code === 'failed-precondition') return []; throw e; })]); return mine.concat(shared); };
  S.eventsAll = async () => (await bothEvents([])).filter((e) => !e.deleted);
  // one day reads only that day's events and the repeating ones (a few), never every event ever (tools/perf/REPORT.md §4 item 8)
  const calendar = calendarEvents(S);
  S.eventsFor = async (date) => { const [a, b] = await Promise.all([bothEvents([['date', '==', date]]), bothEvents([['recurring', '==', true]])]); const seen = new Set(); return [...a, ...b].filter((e) => !e.deleted && !seen.has(e.id) && seen.add(e.id)); };
  async function dayData(date) {
    const [st, week, ticks, events, cc, moved] = await Promise.all([S.settings(), S.week(), S.ticks(date), S.eventsFor(date), S.categories(), S.movedIn(date)]);
    return { st, week, ticks, events, cats: cc.cats, pins: cc.pins, moved, date };
  }
  S.dayData = dayData;
  const catOf = (b, X) => b.category || categorize(b.activity, X.cats, X.pins);
  function build(date, X, week) {
    const rn = rnow(), isToday = date === rn.date, past = date < rn.date, items = [], allDay = [];
    const state = (s, e, done, ev) => (ev ? (past ? 'past' : isToday ? (e <= rn.minutes ? 'past' : s <= rn.minutes ? 'now' : 'up') : 'up') : done ? 'done' : past ? 'missed' : isToday ? (e <= rn.minutes ? 'missed' : s <= rn.minutes ? 'now' : 'up') : 'up');
    const cm = X.st.canMove || {};
    for (const b of blocksOf(week || X.week, date)) {
      const t = X.ticks.get(b.id), mv = t && t.moveTo, sp = span(b), cat = catOf(b, X);
      if (mv && mv !== date) continue;                                    // moved to another day: it shows there
      const s = mv ? toMin(t.moveStart) : sp.s, e = mv ? toMin(t.moveEnd) : sp.e, done = !!(t && t.done);
      items.push({ id: b.id, type: 'block', date, start: s, end: e, startHM: hm(s % 1440), endHM: hm(e % 1440), title: b.activity, cat, link: linkOf(b), done, source: t && t.source, state: state(s, e, done, false), movable: (cm[cat] ?? CAN_MOVE[cat]) !== false && !!(cm[cat] ?? CAN_MOVE[cat]), fixed: !!b.fixed, notes: b.notes || '', steps: b.steps || [], by: b.by || null, moves: (t && t.moves) || 0, movedAt: t && t.moveStart && !mv ? null : null, base: { start: sp.s, end: sp.e } });
    }
    for (const t of X.moved) { if (t.date === date) continue; const w = (week || X.week), b = blocksOf(w, t.date).find((x) => x.id === t.blockId); if (!b) continue; const cat = catOf(b, X), s = toMin(t.moveStart), e = toMin(t.moveEnd);
      items.push({ id: b.id, type: 'block', date, start: s, end: e, startHM: t.moveStart, endHM: t.moveEnd, title: b.activity, cat, link: linkOf(b), done: !!t.done, state: state(s, e, !!t.done, false), movable: !!CAN_MOVE[cat], movedFrom: t.date, origin: t.date, moves: t.moves || 1, notes: b.notes || '', steps: b.steps || [] }); }
    for (const ev of eventsForDate(date, { events: X.events, auto: X.st.auto, pattern: ext.training && ext.training.pattern ? ext.training.pattern(date) : null })) {
      if (!ev.time) { allDay.push({ id: ev.id, type: 'event', title: ev.title, auto: !!ev.auto, link: ev.link || null, date }); continue; }
      const s = toMin(ev.time), e = ev.endTime && toMin(ev.endTime) > s ? toMin(ev.endTime) : s + 45, tr = ev.travel && ev.travel.minutes ? ev.travel : null;
      items.push({ id: ev.id, type: 'event', date, start: s, end: e, startHM: ev.time, endHM: hm(e), title: ev.title, cat: ev.category || 'event', link: ev.url ? { app: 'url', url: ev.url, label: 'Video call' } : null, done: false, state: state(s, e, false, true), movable: false, fixed: true, where: ev.location || '', notes: ev.notes || '', repeat: ev.recurring ? (ev.repeat && ev.repeat.type) || 'weekly' : 'once', shared: !!ev.shared, attendees: ev.attendees || [], travel: tr, private: !!ev.private, raw: ev });
      if (tr) { const ts = Math.max(0, s - tr.minutes - (tr.buffer == null ? 5 : tr.buffer)); items.push({ id: ev.id + ':travel', type: 'travel', date, start: ts, end: s, startHM: hm(ts), endHM: ev.time, title: 'Travel to ' + (ev.location || ev.title), cat: 'travel', done: false, state: state(ts, s, false, true), movable: false, fixed: true, ghost: false, forId: ev.id, minutes: tr.minutes }); }
    }
    return { items: items.sort((a, b) => a.start - b.start || (a.type === 'travel' ? -1 : 1)), allDay };
  }
  S.day = async (date) => {
    const X = await dayData(date), { items, allDay } = build(date, X);
    const srcs = X.st.sources || {};
    for (const src of [calendar, ...(ext.sources || [])]) { if (srcs[src.id] === false) continue; try { for (const it of (await src.items(date)) || []) { const s = toMin(it.start), e = it.end ? toMin(it.end) : s + 30; items.push({ id: src.id + ':' + it.id, type: 'source', source: src.id, app: src.app, date, start: s, end: e, startHM: it.start, endHM: hm(e), title: it.title, cat: it.cat || src.app, done: !!it.done, state: it.done ? 'done' : 'up', movable: false, fixed: true, link: { app: src.app, label: src.label }, ref: it.ref || it.id }); } } catch { /* a source that fails shows nothing */ } }
    items.sort((a, b) => a.start - b.start); const blocks = items.filter((i) => i.type === 'block');
    const week = X.week, shape = dayShape(blocksOf(week, date), X.st.shape), bounds = dayBounds(shape);
    return { date, items, allDay, blocks, progress: { done: blocks.filter((b) => b.done).length, total: blocks.length }, shape, bounds, now: rnow(), settings: X.st, cats: X.cats, hidden: new Set(X.st.hidden || []) };
  };
  // the blocks of many days from ONE read of the settings, routine and categories, ticks and moved-in blocks (Insights: 28 days used to be 28 full day reads)
  S.blocksRange = async (from, to) => {
    const [st, week, cc, tk, mv] = await Promise.all([S.settings(), S.week(), S.categories(), store.query('blockDone', [['date', '>=', from]]).catch(() => []), store.query('blockDone', [['moveTo', '>=', from]]).catch(() => [])]);
    const byDate = new Map(); for (const r of tk) if (!r.deleted && r.date <= to) { const m = byDate.get(r.date) || new Map(); m.set(r.blockId, r); byDate.set(r.date, m); }
    const moved = mv.filter((r) => !r.deleted && r.moveTo <= to), out = [];
    for (let d = from; d <= to; d = addDays(d, 1)) { const X = { st, week, ticks: byDate.get(d) || new Map(), events: [], cats: cc.cats, pins: cc.pins, moved: moved.filter((r) => r.moveTo === d), date: d }; out.push({ date: d, blocks: build(d, X).items.filter((i) => i.type === 'block') }); }
    return out;
  };
  S.dayShapeOf = async (date) => dayShape(blocksOf(await S.week(), date), (await S.settings()).shape);
  S.wakeSleep = async (date) => { const sh = await S.dayShapeOf(date); return sh ? { wake: hm(sh.wake), sleep: hm(sh.sleep % 1440) } : null; };

  // ---- free time ----
  const freeCtx = async (date, o = {}) => {
    const X = await dayData(date), { items } = build(date, X), sh = dayShape(blocksOf(X.week, date), X.st.shape), b = dayBounds(sh), r = rnow();
    const tasks = apps.tasks && apps.tasks.timed ? await apps.tasks.timed(date) : [];
    const flexible = (a) => isFlexible(a, { studyOpen: X.st.studyOpen !== false, isStudy: (x) => categorize(x, X.cats, X.pins) === 'study' });
    return { blocks: items.filter((i) => i.type === 'block' && !i.moved).map((i) => ({ start: hm(i.start % 1440), end: hm(i.end % 1440), activity: i.title })).concat(items.filter((i) => i.type === 'block' && false)), events: items.filter((i) => i.type === 'event' || i.type === 'travel').map((i) => ({ time: i.startHM, endTime: i.endHM, title: i.title, id: i.id })).concat((X.st.sources || {}).calendar === false ? [] : (await calendar.items(date).catch(() => [])).map((i) => ({ time: i.start, endTime: i.end, title: i.title, id: i.id }))), tasks, dayStart: b.dayStart, dayEnd: b.dayEnd, flexible, nowMin: date === r.date ? r.minutes : null, ...o };
  };
  S.freeCtx = freeCtx;
  S.freeWindows = async (date) => freeWindows(date, await freeCtx(date));
  S.freeSlots = async (date, o) => freeSlotsOf(date, o || {}, await freeCtx(date));
  S.nextFreeSlot = async (date, minutes, after) => { const ctxs = {}; for (let i = 0; i <= 1; i++) ctxs[addDays(date, i)] = await freeCtx(addDays(date, i)); return nextFree(date, minutes, after == null ? rnow().minutes : after, (x) => ctxs[x], 1); };

  // ---- ticking ----
  // done: true / false. opts: {source: 'manual' | 'auto:<rule>', quiet}. Returns {was, msg, undo}.
  S.tick = async (date, blockId, done, opts = {}) => {
    const source = opts.source || 'manual', id = tickId(date, blockId), prev = (await store.get({ kind: 'blockDone', id })) || null, was = !!(prev && prev.done);
    if (was === !!done && !opts.force) return { was, same: true };
    await put('blockDone', id, { date, blockId, done: !!done, source, at: isoOf(now()) });
    if (!done && source === 'manual') await kv.set(`sch.unticked.${date}.${blockId}`, 1);                       // AUT-001: not ticked again by a rule today
    emit('block.ticked', { date, blockId, done: !!done, source }); if (done && S.noticeDone) await S.noticeDone(blockId);
    const undo = async () => { await put('blockDone', id, { date, blockId, done: was, source: 'manual', at: isoOf(now()) }); emit('block.ticked', { date, blockId, done: was, source: 'manual' }); };
    return { was, undo };
  };
  S.progress = (blocks, done) => progress(blocks, done);
  S.metaOf = async (k) => metaOf((await S.categories()).cats, k);
  S.linkedOf = async (date, blockId) => { const out = {}; for (const [k, a] of Object.entries(apps)) if (a && a.forBlock) { try { out[k] = (await a.forBlock(date, blockId)) || []; } catch { out[k] = []; } } return out; };

  Object.assign(S, createMore(S), createExtras(S));
  S.WEEK_ORDER = WEEK_ORDER; S.weekday = weekday;
  return S;
}
