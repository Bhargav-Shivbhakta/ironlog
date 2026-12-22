// The one entry point the Today door calls: registers the real Grocery and Cook widgets in the registry (the lead wires it into doors/door.js).
//   const w = await registerGrocery({ registry, today, ... })
// With no `engine` (the dev build) it makes an in-memory one with made-up data (dev.js). With real data the door passes its own:
//   {model: createModel({engine, services, automations, people, today}), cook: createCook({diet, kv, today, hour, me, canEditPartner})}  (README "Wiring")
import { installGrocery } from './widget.js';
import { hookLaptop } from './laptop-hook.js';
export { PAGE_ROUTES } from './pages.js';
export { peekGrocery } from './peek.js';

export async function registerGrocery({ registry, today, dev = {}, model = null, cook = null, look, env, onAction = null, router = null, uid = null }) {
  const d = model ? null : await (await import('./dev.js')).createDevGrocery({ today, ...dev });
  const m = model || d.model, c = cook || (d && d.cook);
  const widget = hookLaptop(installGrocery({ model: m, cook: c, registry, today, look, env, onAction, router, uid }), { model: m, cook: c, today, router });
  return { widget, dev: d };
}
