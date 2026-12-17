// What Skin provides (contract.js PROVIDES.skin): how today's routine stands, the next step, and the products that are running low.
export function createSkinAdapter(h) {
  const K = () => h.engine('skin');
  return {
    async dueToday(date) { const d = await (await K()).day(date || h.today()), steps = d.sections.flatMap((s) => s.steps).filter((x) => x.due); return { due: steps.length, done: steps.filter((x) => x.done).length }; },
    async nextStep(date) { const n = await (await K()).nextStep(date || h.today()); return n ? { section: n.section.name, step: n.step.name, time: n.section.time || null } : null; },
    async lowProducts() { const k = await K(), cut = k.S.BUY_SOON / 100; return (await k.products()).filter((p) => !p.household && p.capacity > 0 && p.remaining <= cut * p.capacity).map((p) => ({ id: p.id, name: p.name })); },
  };
}
