// What Schedule provides (contract.js PROVIDES.schedule): blocks, ticking, free time, moving, showing an item on a day, wake and sleep.
import { dayName, resolveDay, withIds, sorted } from '../../../engines/schedule/blocks.js';
import { quick } from './offline.js';
const mins = (t) => +t.slice(0, 2) * 60 + +t.slice(3, 5), hm = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
// the weekday's routine as this device holds it: no ticks, no moves, nothing from the server
async function cachedBlocks(store, date) {
  const st = await store.get({ kind: 'settings', id: 'schedule' }, { source: 'cache' }).catch(() => null), set = (st && st.activeSet) || 'main', id = set === 'main' ? dayName(date) : `${set}:${dayName(date)}`;
  const row = (await store.query('routines', [], { source: 'cache' })).find((r) => !r.deleted && r.id === id);
  return sorted(withIds(resolveDay(row, date))).map((b) => ({ id: b.id, label: b.activity, activity: b.activity, start: b.start, end: b.end, done: false, category: undefined, link: null }));
}
export function createScheduleAdapter(h) {
  const S = () => h.engine('schedule');
  const shape = (b) => ({ id: b.id, label: b.title, activity: b.title, start: b.startHM, end: b.endHM, done: !!b.done, category: b.cat, link: b.link ? b.link.app : null, source: b.source || null });
  return {
    // other apps' screens wait on this one (Calendar's routine port), so it answers offline from the cached routine
    async blocks(date) { const s = await S(), d = date || h.today(); return quick(async () => (await s.day(d)).blocks.map(shape), () => cachedBlocks(s.store, d), { online: s.store.online ? s.store.online() : true }); },
    // tick a block; the token puts it back as it was
    async tick({ blockId, date, status }) { const s = await S(), d = date || h.today(), r = await s.tick(d, blockId, status !== 'undone', { source: 'auto:port', quiet: true }); return { date: d, blockId, was: !!(r && r.was) }; },
    async untick(token) { if (token) await (await S()).tick(token.date, token.blockId, !!token.was, { source: 'auto:port', quiet: true, force: true }); },
    async setBlock(date, blockId, done, source) { const r = await (await S()).tick(date, blockId, !!done, { source: source || 'auto:port', quiet: true }); return { ok: true, was: !!(r && r.was) }; },
    async freeSlots(date, o) { return (await S()).freeSlots(date || h.today(), o); },
    async moveBlock({ blockId, date }, to) { const r = await (await S()).moveBlock(date, blockId, to); return r && r.error ? { ok: false, error: r.error } : { ok: true, undo: r.undo, token: r.token }; },
    // an item from another app drawn on a day (Grocery's trip): a one-off event. Returns the event id.
    async show({ date, title, sourceId, start = '10:00', end }) { const s = await S(), r = await s.addEvent({ title, date, start, end: end || undefined, repeat: 'once', sourceId }); return r && (r.id || (r.event && r.event.id)) || null; },
    async unshow(id) { if (id) await (await S()).removeEvent(id); },
    // a block another app wants in the day: {label|title, date, start?, end?|minutes?, steps?}. No start = the first free gap that is long enough. Returns the event id (the token for removeBlock).
    async addBlock(b) {
      const s = await S(), date = b.date || h.today(), title = String(b.label || b.title || '').trim(); if (!title) return null;
      const len = Math.max(5, Math.round(b.minutes || (b.end && b.start ? mins(b.end) - mins(b.start) : 0)) || 30);
      let start = b.start || null; if (!start) { const gap = (await s.freeSlots(date, { minutes: len }))[0]; start = gap ? hm(gap.start) : '09:00'; }
      const end = b.end || hm(Math.min(1439, mins(start) + len)), r = await s.addEvent({ title, date, start, end, repeat: 'once', ...(b.ref ? { sourceId: String(b.ref) } : {}) });
      return (r && (r.id || (r.event && r.event.id))) || null;
    },
    async removeBlock(token) { if (token) await (await S()).removeEvent(token); },
    async wakeSleep(date) { return (await S()).wakeSleep(date || h.today()); },
    // open blocks of a day that belong to an app (by link or by name): how a rule finds "the gym block"
    async openLinked(date, app) { const d = await (await S()).day(date || h.today()); return d.blocks.filter((b) => !b.done && b.link && b.link.app === app).map(shape); },
  };
}
