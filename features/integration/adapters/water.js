// What Water provides (contract.js PROVIDES.water): the day's total and goal, and a drink added by another app.
export function createWaterAdapter(h) {
  const W = async () => { const w = await h.engine('water'); return w; };
  return {
    async total(date) { return (await W()).total(date || h.today()); },
    async goal(date) { return (await W()).goal(date || h.today()); },
    async add(ml, o = {}) { const w = await W(); await w.add(ml, o); return { ok: true, total: w.total(h.today()) }; },
    async status(date) { const w = await W(), d = date || h.today(); return { total: w.total(d), goal: w.goal(d) }; },
  };
}
