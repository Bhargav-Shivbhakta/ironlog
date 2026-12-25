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
  // the "Shared to Wrenna" picker sends words here (features/notes/acts3.js nt.shtodo): they wait in the capture sheet until the person adds them
  if (typeof location !== 'undefined' && /[?&]todoshare=1(&|$)/.test(location.hash)) {
    const q = new URLSearchParams(location.hash.slice(location.hash.indexOf('?') + 1)), share = { title: q.get('title') || '', text: q.get('text') || '', url: q.get('url') || '' };
    if (history.replaceState) history.replaceState(history.state, '', location.pathname + location.search + '#todo');     // first, so a reload never asks again
    // shown once the door has drawn its first screen: on a laptop the sheet is a page, and the door's first #todo route would close a page opened before it
    let wait = !!(share.title || share.text || share.url), timer = 0;
    const show = () => { if (!wait) return; wait = false; clearTimeout(timer); widget.loadUi().then(() => widget.show('capture', { text: [share.title, share.text, share.url].filter(Boolean).join('\n'), preview: widget.ctx.previewShare(share), share })).catch((e) => console.error(e)); };
    if (wait) { const route = widget.route; widget.route = async (r) => { const out = await route(r); show(); return out; }; timer = setTimeout(show, 4000); }          // a door that never routes to To-Do still shows it
  }
  return { widget, engine: eng, upnext, services, dev: d };
}
