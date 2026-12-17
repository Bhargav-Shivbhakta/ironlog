// The one entry point the Today door calls: registers the Budget widget in the registry.
//   const b = await registerBudget({ registry, bus, today, look?, engine?, partnerName?, services?, ownerHousehold? })
// With no `engine` (the dev build) it makes an in-memory one with made-up data; with real data the door passes createBudget({store, bus, today, me, partner, ...}).
import { installBudget } from './widget.js';
import { createDevBudget } from './dev.js';
import { createModel } from './model.js';
export async function registerBudget({ registry, bus, today, look, engine = null, partnerName = 'Partner', sym = '$', services = null, ownerHousehold = false, seed = true }) {
  const dev = engine ? null : await createDevBudget({ bus, today, seed }), eng = engine || dev.engine;
  const model = dev ? dev.model : createModel({ engine: eng, partnerName, sym });
  const widget = installBudget({ model, registry, look, services, ownerHousehold });
  return { widget, engine: eng, model, dev };
}
