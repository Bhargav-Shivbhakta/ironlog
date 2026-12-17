// What Schedule provides (contract.js PROVIDES.schedule): blocks, ticking, free time, moving, showing an item on a day, wake and sleep.
export function createScheduleAdapter(h) {
  const S = () => h.engine('schedule');
  const shape = (b) => ({ id: b.id, label: b.title, activity: b.title, start: b.startHM, end: b.endHM, done: !!b.done, category: b.cat, link: b.link ? b.link.app : null, source: b.source || null });
  return {
    async blocks(date) { return (await (await S()).day(date || h.today())).blocks.map(shape); },
    // tick a block; the token puts it back as it was
    async tick({ blockId, date, status }) { const s = await S(), d = date || h.today(), r = await s.tick(d, blockId, status !== 'undone', { source: 'auto:port', quiet: true }); return { date: d, blockId, was: !!(r && r.was) }; },
    async untick(token) { if (token) await (await S()).tick(token.date, token.blockId, !!token.was, { source: 'auto:port', quiet: true, force: true }); },
    async setBlock(date, blockId, done, source) { const r = await (await S()).tick(date, blockId, !!done, { source: source || 'auto:port', quiet: true }); return { ok: true, was: !!(r && r.was) }; },
    async freeSlots(date, o) { return (await S()).freeSlots(date || h.today(), o); },
    async moveBlock({ blockId, date }, to) { const r = await (await S()).moveBlock(date, blockId, to); return r && r.error ? { ok: false, error: r.error } : { ok: true, undo: r.undo, token: r.token }; },
    // an item from another app drawn on a day (Grocery's trip): a one-off event. Returns the event id.
    async show({ date, title, sourceId, start = '10:00', end }) { const s = await S(), r = await s.addEvent({ title, date, start, end: end || undefined, repeat: 'once', sourceId }); return r && (r.id || (r.event && r.event.id)) || null; },
    async unshow(id) { if (id) await (await S()).removeEvent(id); },
    async wakeSleep(date) { return (await S()).wakeSleep(date || h.today()); },
    // open blocks of a day that belong to an app (by link or by name): how a rule finds "the gym block"
    async openLinked(date, app) { const d = await (await S()).day(date || h.today()); return d.blocks.filter((b) => !b.done && b.link && b.link.app === app).map(shape); },
  };
}
