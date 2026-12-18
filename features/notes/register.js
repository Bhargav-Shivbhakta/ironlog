// The one entry point the Today door calls: registers the real Notes widget in the registry (replacing the pl
import { installNotes } from './widget.js';

export async function registerNotes({ registry, bus, today, nowMin, engine = null, onOpen = () => {}, saveFile, events = null, dev = {}, look, kv = null }) {
  const d = engine ? null : await (await import('./dev.js')).createDevNotes({ bus, today, nowMin, ...dev }), eng = engine || d.engine;
  const widget = installNotes({ kv, engine: eng, registry, today, onOpen, saveFile, events, look, insights: async (e) => (await import('./insights.js')).notesInsights(e, { bus, today }) });
  return { widget, engine: eng, dev: d };
}
