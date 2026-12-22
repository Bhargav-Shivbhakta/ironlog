// The one entry point the Today door calls: registers the real Notes 
import { installNotes } from './widget.js';

export async function registerNotes({ registry, bus, today, nowMin, engine = null, onOpen = () => {}, saveFile, events = null, dev = {}, look, kv = null }) {
  const d = engine ? null : await (await import('./dev.js')).createDevNotes({ bus, today, nowMin, ...dev }), eng = engine || d.engine;
  const widget = installNotes({ kv, engine: eng, registry, today, onOpen, saveFile, events, look, insights: async (e) => (await import('./insights.js')).notesInsights(e, { bus, today }) });
  if (typeof location !== 'undefined') { const m = /[?&]noteshare=1(&|$)/.test(location.search + location.hash); if (m) { const q = new URLSearchParams(location.hash.includes('?') ? location.hash.slice(location.hash.indexOf('?') + 1) : location.search), share = { title: q.get('title') || '', text: q.get('text') || '', url: q.get('url') || '' }; if (share.title || share.text || share.url) widget.show('shared', { share }); } }
  return { widget, engine: eng, dev: d };
}
