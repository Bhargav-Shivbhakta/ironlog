// The one entry point the Today door calls: registers the real Calendar widget in the registry. Nothing else is edited (features/today/catalog.js stays as it is).
//   const d = await registerCalendar({ registry, bus, today, nowMin, kv, engine?, store?, call?, onOpen?, saveFile?, openUrl? })
// With no `engine` (the dev build) it makes an in-memory one with made-up data. With real data the door passes the engine
// (createCalendarApp({store, bus, today, nowMin, me, people, partnerId, hasHousehold, ports, call, kv, tz, locale})) and `call` = the server adapters (README "Server contract").
import { installCalendar } from './widget.js';
import { createDevCalendar } from './dev.js';
import { createServices } from './services.js';

export async function registerCalendar({ registry, bus, today, nowMin, kv = null, engine = null, call = null, onOpen = () => {}, saveFile, openUrl, dev = {} }) {
  const d = engine ? null : await createDevCalendar({ bus, today, nowMin, kv, ...dev });
  const eng = engine || d.engine, services = createServices({ engine: eng, call: call || (d && d.call) || null });
  const widget = installCalendar({ engine: eng, services, registry, today, bus, onOpen, saveFile, openUrl });
  return { widget, engine: eng, services, dev: d };
}
