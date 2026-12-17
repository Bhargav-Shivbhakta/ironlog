// The one entry point the Today door calls: registers the real Pledge widget in the registry.
//   const w = await registerPledge({ registry, bus, today, nowMin?, engine?, people?, me?, kv?, look?, dev? })
// With no `engine` (the dev build) it builds an in-memory one with made-up data (dev.js). With real data the door passes its own engine
// (createPledge({store, bus, today, nowMin, me, people, ports, call, storage})) and the model is made here around it.
import { installPledge } from './widget.js';
import { createModel } from './model.js';

export async function registerPledge({ registry, bus, today, nowMin = () => 600, engine = null, people = null, me = null, kv = null, look, automations = null, store = null, ready = {}, dev: devOpts = {} }) {
  const dev = engine ? null : await (await import('./dev.js')).createDevPledge({ bus, today, nowMin, ...devOpts });
  const model = dev ? dev.model : createModel({ engine, today, people: people || (() => []), me: me || (() => ''), kv });
  if (!dev) await model.load();
  const widget = installPledge({ model, registry, today, look, automations: dev ? dev.automations : automations, store: dev ? dev.store : store, kv, ready: dev ? dev.ready : ready, dev });
  return { widget, model, engine: model.engine, dev };
}
