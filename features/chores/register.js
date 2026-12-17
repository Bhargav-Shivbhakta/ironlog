// The one entry point the Today door calls: registers the real Chores widget in the registry.
//   const w = await registerChores({ registry, bus, today, hhmm, kv, engine?, who?, people?, nameOf?, grocery?, schedule? })
// With no `engine` (the dev build) it makes an in-memory one with made-up data (dev.js). With real data the door passes its own engine
// (createChores({store, bus, today, hhmm, me, people, nameOf, kv, deps})) and the model is made here around it.
import { installChores } from './widget.js';
import { createDevChores } from './dev.js';
import { createModel } from './model.js';

export async function registerChores({ registry, bus, today, hhmm = () => '09:40', kv = null, engine = null, who = null, people = null, nameOf = null, grocery = null, schedule = null, look, dev: devOpts = {} }) {
  const dev = engine ? null : await createDevChores({ bus, today, hhmm, kv: kv || undefined, ...devOpts, schedule });
  const model = dev ? dev.model : createModel({ engine, who, people, nameOf, today, kv, grocery, schedule });
  if (!dev) await model.load();
  const widget = installChores({ model, registry, today, look, kv });
  return { widget, model, engine: model.engine, dev };
}
