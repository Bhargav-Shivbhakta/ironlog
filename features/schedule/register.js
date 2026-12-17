// The one entry point the Today door calls: registers the real Schedule widget in the registry.
//   const w = await registerSchedule({ registry, bus, today, hhmm, kv, engine?, deps?, look?, dev? })
// With no `engine` (the dev build) it makes an in-memory one with made-up data (dev.js). With real data the door passes its own engine
// (createScheduleApp({store, bus, today, hhmm, me, kv, deps})) and the model is made here around it.
import { installSchedule } from './widget.js';
import { createDevSchedule } from './dev.js';
import { createModel } from './model.js';

export async function registerSchedule({ registry, bus, today, hhmm = () => '09:40', kv = null, engine = null, deps = {}, nameOf = null, look, dev: devOpts = {} }) {
  const dev = engine ? null : await createDevSchedule({ bus, today, hhmm, kv: kv || undefined, ...devOpts });
  const eng = dev ? dev.engine : engine, d = dev ? dev.deps : deps;
  const model = createModel({ engine: eng, today, hhmm, kv: dev ? dev.kv : kv, deps: d, nameOf: nameOf || ((x) => x) });
  await model.load();
  const widget = installSchedule({ model, registry, today, look, deps: { ...d, bus } });
  return { widget, model, engine: eng, dev };
}
