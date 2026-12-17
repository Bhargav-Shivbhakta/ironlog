// The one entry point the Today door calls: registers the real Notes widget in the registry (replacing the placeholder).
//   const d = await registerNotes({ registry, bus, today, nowMin, engine?, store?, call?, circles?, onOpen?, dev? })
// With no `engine` (the dev build) it makes an in-memory one with made-up data. With real data the door passes the engine
// (createNotes({store, bus, today, nowMin, me, people, hasHousehold, ports, call, circles, circleClient, device, tz})) and `call` = the server adapters (README "Server contract").
import { installNotes } from './widget.js';
import { createDevNotes } from './dev.js';
import { notesInsights } from './insights.js';

export async function registerNotes({ registry, bus, today, nowMin, engine = null, onOpen = () => {}, saveFile, events = null, dev = {}, look }) {
  const d = engine ? null : await createDevNotes({ bus, today, nowMin, ...dev }), eng = engine || d.engine;
  const widget = installNotes({ engine: eng, registry, today, onOpen, saveFile, events, look, insights: (e) => notesInsights(e, { bus, today }) });
  return { widget, engine: eng, dev: d };
}
