// Up next: one list of what is next across the apps (WID-241…245, U1–U9). Each app is a SOURCE: {app, label, icon, items(ctx) -> items, act(item) -> result, later?(item, to) -> result, open?(item)}.
// This module only orders, filters, acts in place and moves things later. It reads nothing from the store itself (sources do), so it adds no reads of its own.
// An item: {k, app, ref, title, sub?, min (minutes of day) | null, until?, act: 'tick'|'ate'|'drank'|'pay'|null, day, from?, why?, place?}.
import { addDays, fromMin, toMin, timeShort } from './dates.js';

export const ACTIONS = { tick: 'Done', ate: 'Ate it', drank: 'Drank it', pay: 'Pay' };
export const DONE_WORDS = { tick: 'Done', ate: 'Eaten', drank: 'Drank', pay: 'Paid' };
export const APPS = { todo: 'To-Do', schedule: 'Schedule', calendar: 'Calendar', diet: 'Diet', training: 'Training', water: 'Water', chores: 'Chores', grocery: 'Grocery', budget: 'Budget', skin: 'Skin', pledge: 'Pledge' };
export const ICONS = { todo: 'circle-check-big', schedule: 'calendar-clock', calendar: 'calendar-days', diet: 'apple', training: 'dumbbell', water: 'droplet', chores: 'spray-can', grocery: 'shopping-basket', budget: 'wallet', skin: 'sparkles', pledge: 'target' };
export const EVENTS = ['tasks.changed', 'events.changed', 'occasions.changed', 'routines.changed', 'chores.changed', 'block.ticked', 'meal.logged', 'meal.skipped', 'water.logged', 'workout.saved', 'workout.finished', 'cardio.saved',
  'chore.done', 'chore.undone', 'agenda.changed', 'shopLines.changed', 'bill.paid', 'bill.unpaid', 'skin.stepTicked', 'task.done', 'task.reopened', 'task.handedOver', 'tick.changed', 'time.dayChanged'];
const SOON = 21 * 60;                                          // untimed items sort at 21:00, after the day's timed ones

export const sortKey = (x) => (x.min == null ? SOON : x.min);
export function label(x, nowMin = 0) {
  if (x.now) return 'Now · until ' + fromMin(x.until);
  if (x.min == null) return x.app === 'todo' ? 'Any time' : '';
  return x.app === 'todo' ? 'By ' + fromMin(x.min) : fromMin(x.min);
}
// the one line behind "Why is this here?" (U9)
export function why(x) {
  const t = x.min != null ? ' at ' + fromMin(x.min) : '';
  if (x.from) return 'Given to you by ' + x.from + (x.min != null ? ', due' + t : '') + '.';
  if (x.why) return x.why;
  const a = APPS[x.app] || x.app;
  if (x.app === 'todo') return 'A task in To-Do' + (x.min != null ? ' due' + t : ' with no time') + '.';
  if (x.app === 'schedule') return 'Planned in your Schedule' + t + '.';
  if (x.app === 'calendar') return 'An event in your Calendar' + t + '.';
  return 'Planned in ' + a + t + '.';
}
const stamp = (x, day, nowMin, today) => ({ ...x, day, now: day === today && x.min != null && x.until != null && x.min <= nowMin && nowMin < x.until && !x.done });

// deps: {sources: {app: source}, today, nowMin, enabled: () => {app: bool} | null, bus, tomorrowFrom: minutes (18:00), partner: () => {id,name}|null}
export function createUpNext({ sources, today, nowMin, enabled = () => null, bus = null, tomorrowFrom = 18 * 60, partner = () => null, undoSize = 20, kv = null }) {
  const cache = new Map(), listeners = new Set(), undos = [], hist = {}; let version = 0;
  // "Not now": an item stays out of the list for the rest of its day, on this device
  let hidden = null; const HIDE = 'upnext.hidden';
  const hiddenNow = async () => { if (!hidden) hidden = new Set(((kv && await kv.get(HIDE)) || []).filter((x) => x.split('|')[0] >= today())); return hidden; };
  const keepHidden = async () => { if (kv) await kv.set(HIDE, [...hidden]); bump(); };
  const hide = async (k) => { (await hiddenNow()).add(today() + '|' + k); await keepHidden(); };
  const unhide = async (k) => { (await hiddenNow()).delete(today() + '|' + k); await keepHidden(); };
  const on = () => { const e = enabled() || {}; return Object.keys(sources).filter((a) => e[a] !== false && (sources[a].available ? sources[a].available() : true)); };
  const bump = () => { cache.clear(); version++; for (const f of [...listeners]) f(version); };
  if (bus && bus.on) for (const ev of EVENTS) { try { bus.on(ev, bump); } catch { /* an event the bus does not list yet */ } }
  async function pull(app, day) {
    const key = app + '|' + day, s = sources[app];
    if (cache.has(key)) return cache.get(key);
    let r;
    try { const items = await s.items({ day, today: today(), nowMin: nowMin() }); r = { items: (items || []).map((x) => ({ ...x, app, k: x.k || app + ':' + x.ref })), stale: false }; hist[key] = r; }
    catch { r = { items: ((hist[key] || {}).items) || [], stale: true, failed: true }; }          // offline or failing: the last list, marked, never an empty one
    cache.set(key, r); return r;
  }
  async function list(day = today()) {
    const t = today(), n = nowMin(), out = [], stale = [];
    const no = await hiddenNow();
    for (const app of on()) { const r = await pull(app, day); if (r.stale) stale.push(app); for (const x of r.items) if (!x.done && !no.has(day + '|' + x.k)) out.push(stamp(x, day, n, t)); }
    out.sort((a, b) => sortKey(a) - sortKey(b) || (a.title < b.title ? -1 : 1));
    return { items: out, stale, day };
  }
  async function view() {
    const t = today(), a = await list(t), b = await list(addDays(t, 1)), eve = nowMin() >= tomorrowFrom;
    return { today: a.items, tomorrow: b.items, showTomorrow: eve, stale: [...new Set([...a.stale, ...b.stale])], first: (eve && !a.items.length ? b.items : a.items)[0] || null, sources: on(), day: t };
  }
  const find = async (k) => { for (const d of [today(), addDays(today(), 1)]) { const l = await list(d); const x = l.items.find((i) => i.k === k); if (x) return x; } return null; };
  // tick, ate it, drank it, pay: in place, one tap, one Undo (10 seconds on screen)
  async function act(k) {
    const x = await find(k); if (!x || !x.act) return null; const s = sources[x.app];
    const r = await s.act(x); if (!r || r.ok === false) return { ok: false, message: (r && r.message) || 'That did not work. Open it in ' + (APPS[x.app] || x.app) + '.', item: x };
    cache.clear(); const u = { msg: (DONE_WORDS[x.act] || 'Done') + ': ' + x.title, undo: r.undo || null, item: x }; undos.push(u); if (undos.length > undoSize) undos.shift(); bump(); return { ok: true, msg: u.msg, undo: u.undo ? async () => { await u.undo(); bump(); } : null, item: x };
  }
  // Later: 30 / 60 minutes, this evening, tomorrow. The source moves its own thing; a task linked to a Schedule block moves the block too (one change, not two).
  async function later(k, how) {
    const x = await find(k); if (!x) return null; const s = sources[x.app]; if (!s.later) return { ok: false, message: 'This cannot be moved from here. Open it in ' + (APPS[x.app] || x.app) + '.', item: x };
    const base = Math.max(nowMin(), x.min == null ? nowMin() : x.min), day = today();
    const to = how === 'tom' ? { date: addDays(day, 1), time: x.min != null ? fromMin(x.min) : null } : how === 'eve' ? { date: day, time: fromMin(Math.max(19 * 60, base)) } : { date: day, time: fromMin(base + Number(how)) };
    if (to.time && toMin(to.time) >= 1440 - 1 && how !== 'tom') return { ok: false, message: 'That is too late today. Try tomorrow.', item: x };
    const r = await s.later(x, to); if (!r || r.ok === false) return { ok: false, message: (r && r.message) || 'That did not work.', item: x };
    cache.clear(); bump();
    const lab = how === 'tom' ? 'tomorrow' : timeShort(to.time);
    return { ok: true, msg: 'Moved to ' + lab + ': ' + x.title, undo: r.undo ? async () => { await r.undo(); bump(); } : null, item: x, to };
  }
  async function open(k) { const x = await find(k); return x ? { app: x.app, ref: x.ref, item: x } : null; }
  // the partner's next thing, from the kinds they share (each source answers for what it may read)
  async function partnerNext() {
    const p = partner(); if (!p) return null; const out = [];
    for (const app of on()) { const s = sources[app]; if (!s.partnerItems) continue; try { for (const x of (await s.partnerItems({ day: today(), today: today(), nowMin: nowMin(), partner: p })) || []) out.push({ ...x, app, k: x.k || 'p:' + app + ':' + x.ref }); } catch { /* not shared or offline */ } }
    out.sort((a, b) => sortKey(a) - sortKey(b)); return out[0] ? { person: p, item: out[0] } : null;
  }
  return { list, view, act, later, hide, unhide, open, find, partnerNext, why, label, onChange: (f) => { listeners.add(f); return () => listeners.delete(f); }, refresh: bump, sourcesOn: on, history: () => undos.slice(), sources: () => Object.fromEntries(Object.keys(sources).map((a) => [a, { app: a, label: sources[a].label || APPS[a] || a, icon: sources[a].icon || ICONS[a] || 'circle', on: on().includes(a), available: sources[a].available ? !!sources[a].available() : true }])) };
}
// the apps in use when the person has not chosen: every source that is available (the Up next settings sheet lets them switch each one off)
export const defaultEnabled = (sources) => Object.fromEntries(Object.keys(sources).map((a) => [a, true]));
// "Leave at 13:20" (U6): the item's place -> minutes to get there (maps client) and a prep time. items without a place pass through.
export async function withLeaveTimes(items, { route, from, prep = 10, mode = 'drive' }) {
  if (!route || !from) return items;
  return Promise.all(items.map(async (x) => { if (!x.place || x.min == null || x.travelDone) return x; const r = await route({ from, to: x.place, mode }); if (!r.ok) return { ...x, leaveNote: r.message }; return { ...x, travelMin: r.minutes, leaveMin: x.min - r.minutes - prep }; }));
}
