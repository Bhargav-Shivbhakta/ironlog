// createCalendarApp({store, bus, today, nowMin, me, people, partnerId, hasHousehold, ports, call, kv, tz, locale}) -> the engine.
// Only what the first screen needs is imported here. `await E.ready()` (also started by load()) adds the outside world, plain words and `E.automations`.
// Other modules are imported from their own files (./repeat.js, ./views.js, ./parse.js ...), not from this one.
import { createCalendar } from './engine.js';
export { createCalendar } from './engine.js';
export function createCalendarApp(d) {
  return createCalendar({ ...d, onReady: async (E) => { const { createCalAutomations } = await import('./automations.js'); E.automations = createCalAutomations(E.__c, E, E.links); } });
}
