// The one entry point the Today door calls: registers the real Water widget in the registry, replacing the placeholder.
//   const w = await registerWater({ registry, bus, today, nowMin, kv, engine? })
// With no `engine` (the dev build) it makes an in-memory one with made-up data. With real data the door passes its own engine
// (createWater({store, bus, today, nowMin, call, place, partnerUid})). `call` = the server adapters (README "Server contract").
import { installWater } from './widget.js';
import { createDevWater } from './dev.js';

export async function registerWater({ registry, bus, today, nowMin, kv = null, engine = null, store = null, call = null, look, notify = null }) {
  const dev = engine ? null : await createDevWater({ bus, today, nowMin, call });
  const widget = installWater({ store: store || (dev && dev.store), engine: engine || dev.engine, registry, today, kv, look, notify });
  return { widget, engine: engine || dev.engine, dev };
}
