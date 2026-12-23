// The one entry point the Today door calls: registers the real Notes 
import { installNotes } from './widget.js';
import { hookLaptop } from './laptop-hook.js';

export async function registerNotes({ registry, bus, today, nowMin, engine = null, onOpen = () => {}, saveFile, events = null, dev = {}, look, kv = null }) {
  const d = engine ? null : await (await import('./dev.js')).createDevNotes({ bus, today, nowMin, ...dev }), eng = engine || d.engine;
  const widget = hookLaptop(installNotes({ kv, engine: eng, registry, today, onOpen, saveFile, events, look, insights: async (e) => (await import('./insights.js')).notesInsights(e, { bus, today }) }));
  if (typeof location !== 'undefined' && /[?&]noteshare=1(&|$)/.test(location.search + location.hash)) {
    const q = new URLSearchParams(location.hash.includes('?') ? location.hash.slice(location.hash.indexOf('?') + 1) : location.search), share = { title: q.get('title') || '', text: q.get('text') || '', url: q.get('url') || '' };
    if (history.replaceState) history.replaceState(history.state, '', location.pathname + '#notes');     // first, so a reload never asks again
    const pic = q.get('img') === '1' ? await (await import('../share-image.js')).takeShared() : null;
    if (pic) { share.image = pic; share.imageUrl = URL.createObjectURL(pic); if (!share.title && !share.text && !share.url) share.title = 'Shared photo'; }
    if (share.title || share.text || share.url) widget.show('shared', { share });
  }
  if (typeof location !== 'undefined' && /[?&]lap=1(&|$)/.test(location.search) && !engine) widget.route({ name: 'notes' });   // dev page
  return { widget, engine: eng, dev: d };
}
