// The one entry point the Today door calls: registers the real Diet widget in the registry, replacing the placeholder.
//   const d = await registerDiet({ registry, bus, today, kv, transport, onOpen })
// With no `engine` (the dev build) it makes an in-memory one with made-up data and a Grocery stub. With real data the door passes its own engine
// (createDiet({store, bus, today, now, kv, inventory, ...})), the Grocery `grocery` port ({read, write}) and `transport(path, body)` that calls the server (README "Server contract").
// Setup opens on its own the first time (`firstRun: true`). Outside services stay off until the server reports its keys and the person turns them on in Diet settings.
import { createModel } from './model.js';
import { installDiet } from './widget.js';
export { PAGE_ROUTES } from './pages.js';

export async function registerDiet({ registry, bus, today, kv = null, engine = null, grocery = null, ports = null, transport = null, onOpen, prefill, look, setup = true, firstRun = false, long = false, many = false, train = false, keys, country = null, router = null }) {
  const dev = engine ? null : await (await import('./dev.js')).createDevDiet({ today, bus, kv: kv || undefined, setup, long, many, train });
  const eng = engine || dev.engine, g = grocery || (dev && dev.grocery), k = kv || (dev && dev.kv);
  const tr = transport || (dev && (await import('./dev-transport.js')).devTransport({ keys })), P = ports || (dev && { todo: dev.ports.todo, water: dev.ports.water, grocery: groceryPort(g), blocks: dev.ports.blocks, hour: dev.ports.hour, people: dev.ports.people });
  let real = null; const load = () => (real = real || import('./services.js').then((x) => x.createServices({ transport: tr, kv: k, country })));
  const services = new Proxy({}, { get: (_, key) => (key === 'then' ? undefined : async (...a) => (await load())[key](...a)) });   // services.js loads the first time a sheet needs it
  const model = createModel({ engine: eng, today, kv: k, grocery: g, ports: P || {}, services });
  const widget = installDiet({ model, registry, engine: eng, today, look, services, kv: k, onOpen, prefill, ports: P || {}, router });
  if (firstRun) widget.maybeSetup();
  return { widget, model, engine: eng, services, dev, transport: tr };
}
// Grocery as the automations use it: names already on this week's list, add lines, take them off again
export function groceryPort(g) {
  const week = (s) => { s.weeks = s.weeks || {}; return (s.weeks[s.activeWeek] = s.weeks[s.activeWeek] || { items: [] }); };
  return {
    async listed() { const s = await g.read(), w = week(s); return w.items.filter((i) => (i.purchasedQty || 0) < (i.plannedQty || 1)).map((i) => (s.products.find((p) => p.id === i.productId) || {}).name).filter(Boolean); },
    async addLines(lines) { const s = await g.read(), w = week(s), added = []; for (const l of lines) { let p = s.products.find((x) => x.name.toLowerCase() === l.name.toLowerCase()); if (!p) { p = { id: 'p-' + l.name.toLowerCase().replace(/\W+/g, '-'), name: l.name, purchaseUnit: l.unit || 'pack', purchaseQty: 1 }; s.products.push(p); s.inventory[p.id] = { onHand: 0, status: 'finished' }; }
      if (!w.items.some((i) => i.productId === p.id)) { w.items.push({ productId: p.id, plannedQty: 1, purchasedQty: 0 }); added.push(p.id); } } await g.write(s); return added; },
    async removeLines(tok) { const s = await g.read(), w = week(s); w.items = w.items.filter((i) => !(tok || []).includes(i.productId)); await g.write(s); },
  };
}
