// The one entry point the Today door calls: registers the real Clock widget in the registry.
//   const w = await registerClock({ registry, bus, today, hhmm, kv, engine?, deps?, look?, dev? })
// With no `engine` (the dev build) it makes an in-memory one with made-up data. With real data the door passes its own engine
// (createClock({store, bus, kv, now, zone, deps})) and its automations (createClockAutomations(engine, {kv, bus})).
import { installClock } from './widget.js';
import { createDevClock } from './dev.js';

export async function registerClock({ registry, bus, today, hhmm, kv = null, engine = null, auto = null, autoLoader = null, deps = {}, look, dev = {}, openApp, audio }) {
  const d = engine ? null : await createDevClock({ bus, today, hhmm, kv, deps, ...dev });
  const widget = installClock({ engine: engine || d.engine, auto, autoLoader: autoLoader || (d && d.autoLoader), registry, openApp, audio, ...(dev.tickMs ? { tickMs: dev.tickMs } : {}) });
  // the door's onOpen('clock', {focus}) entry: Calendar and others start a focus session for an event or block
  const onOpen = async (app, args = {}) => { if (app && app !== 'clock') return null; if (args.focus) return widget.focusFrom(args.focus); if (args.sheet) return widget.show(args.sheet); return widget.show('clock'); };
  return { onOpen, widget, engine: engine || d.engine, dev: d };
}
