// What Pledge provides (contract.js PROVIDES.pledge): the pledges, the ones due on a day with their state, and a tick made by another app.
export function createPledgeAdapter(h) {
  const P = () => h.engine('pledge');
  return {
    async list() { return (await P()).list().map((p) => ({ id: p.id, title: p.title, kind: p.kind })); },
    async dueToday(date) { const e = await P(), d = date || h.today(); return e.list().filter((p) => !p.claimed && e.due(p)).map((p) => ({ id: p.id, title: p.title, done: !!(e.view(p).log || {})[d] })); },
    // Clock ended a focus session: the pledges that tick from focus time read it now instead of at the next pass. Returns how many pledges changed.
    async focus(min, date) { const r = await (await P()).syncLinked(); void min; void date; return { ok: true, changed: r && r.changed ? r.changed.length : 0 }; },
    async tick(id, date) { const r = await (await P()).tick(id, date || h.today()); return r && r.error ? { ok: false, error: r.error, message: r.message } : { ok: true, on: !!(r && r.on), undo: r && r.undo }; },
  };
}
