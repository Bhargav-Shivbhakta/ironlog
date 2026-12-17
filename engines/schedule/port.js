// What other apps call on Schedule (the "ports" the To-Do, Diet and Chores engines already expect). Built around the engine, nothing of its own.
//   tick({blockId, status, date}) -> token   untick(token)   setBlock(date, blockId, done, source)   moveBlock({blockId, date}, to) -> {ok, undo?}
//   freeSlots(date, {minutes, from, to})   blocks(date)   wakeSleep(date)   nextFree(date, minutes, after)
export function createPort(s) {
  return {
    async tick({ blockId, date, status }) { const d = date || s.today(); const r = await s.tick(d, blockId, status !== 'undone', { source: 'auto:port', quiet: true }); return { date: d, blockId, was: !!(r && r.was) }; },
    async untick(t) { if (t) await s.tick(t.date, t.blockId, !!t.was, { source: 'auto:port', quiet: true }); },
    async setBlock(date, blockId, done, source) { return s.tick(date, blockId, done, { source: source || 'auto:port', quiet: true }); },
    async moveBlock({ blockId, date }, to) { const r = await s.moveBlock(date, blockId, to); return r && r.error ? { ok: false, error: r.error } : { ok: true, undo: r.undo }; },
    freeSlots: (date, o) => s.freeSlots(date, o),
    nextFree: (date, minutes, after) => s.nextFreeSlot(date, minutes, after),
    blocks: async (date) => (await s.day(date)).items.filter((i) => i.type === 'block').map((i) => ({ id: i.id, start: i.startHM, end: i.endHM, activity: i.title, done: i.done, category: i.cat })),
    wakeSleep: (date) => s.wakeSleep(date),
  };
}
