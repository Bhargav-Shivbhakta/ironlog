// The one entry point the Today door calls: registers the real To-Do and Up next widgets in the registry (replacing the placeholders).
//   const d = await registerTodo({ registry, bus, today, nowMin, kv, engine?, store?, sources?, call?, onOpen? })
// With no `engine` (the dev build) it makes an in-memory one with made-up data. With real data the door passes the engine
// (createTodo({store, bus, today, nowMin, me, people, partnerId, ports, kv, tz})), the other apps' Up next sources and `call` = the server adapters (README "Server contract").
// The Today view (widget.js, views, model) is the only code loaded up front. The outside services, the pretend dev engine, the sheets, menus and controls load when first needed.
import { installTodo } from './widget.js';
import { hookLaptop } from './laptop-hook.js';
import { setHour24 } from '../../engines/todo/dates.js';
export { PAGE_ROUTES } from './pages.js';

export async function registerTodo({ registry, bus, today, nowMin, kv = null, engine = null, store = null, sources = null, call = null, onOpen = () => {}, router = null, blocks = null, device = {}, dev = {}, look, here = null, hour24 = () => true }) {
  setHour24(hour24);   // the 12/24-hour setting (the Clock's): one time format in rows, chips, sheets, settings and toasts
  const [{ createServices }, { taskSource, scheduleSource, calendarSource }, { createUpNext }, devMod] = await Promise.all([import('./services.js'), import('../../engines/todo/sources.js'), import('../../engines/todo/upnext.js'), engine ? null : import('./dev.js')]);
  const d = engine ? null : await devMod.createDevTodo({ bus, today, nowMin, kv, ...dev });
  const eng = engine || d.engine, st = store || (d && d.store), callFn = call || (d && d.call) || null;
  const services = createServices({ engine: eng, call: callFn, device });
  const own = { todo: taskSource(eng, { nameOf: (id) => id, me: eng.ctx().me }), ...(st ? { schedule: scheduleSource({ store: st }), calendar: calendarSource({ store: st }) } : {}) };
  const src = sources || (d && d.sources) || own;
  const upnext = createUpNext({ sources: src, today, nowMin, bus, kv, enabled: () => (eng.settings().upnext || {}).sources || null, tomorrowFrom: (eng.settings().upnext || {}).tomorrowFrom || 1080,
    partner: () => { const c = eng.ctx(); return (c.people || []).find((p) => p.id !== c.me) || null; } });
  const widget = hookLaptop(installTodo({ engine: eng, store: st, upnext, services, registry, today, kv, bus, onOpen, router, blocks: blocks || (() => eng.blockLabels()), look, here }));
  return { widget, engine: eng, upnext, services, dev: d };
}
