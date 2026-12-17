// Today's saved state on the device (data/sync/kv.js interface, IndexedDB in the browser): one layout per size class
// (layouts/{compact, medium, expanded}, 06 §6.7) with its added empty pages, plus small device preferences.
// The data engine will take this over when widgets have synced settings (W-OPEN-1); the callers will not change.
import { SIZES } from '../../core/widgets/layout.js';
import { defaultLayout, layoutKey } from './layout-model.js';

const LKEY = (k) => 'today.layout.' + layoutKey(k);
const PKEY = (n) => 'today.pref.' + n;

export function cleanLayout(list) {
  if (!Array.isArray(list)) return null;
  const seen = new Set(), out = [];
  for (const w of list) {
    if (!w || typeof w.type !== 'string' || !w.type || !SIZES[w.size]) continue;
    let id = typeof w.id === 'string' && w.id ? w.id : w.type + '-1';
    for (let n = 2; seen.has(id); n++) id = `${w.type}-${n}`;
    seen.add(id);
    const o = { id, type: w.type, size: w.size };
    if (w.br === true) o.br = true;
    if (w.settings && typeof w.settings === 'object') o.settings = w.settings;
    out.push(o);
  }
  return out;
}

export function createTodayStore(kv) {
  return {
    async load(sizeClass) {
      const raw = await kv.get(LKEY(sizeClass)).catch(() => undefined);
      const layout = raw && cleanLayout(raw.layout);
      if (!layout) return { layout: defaultLayout(sizeClass), xpages: 0, saved: false };
      return { layout, xpages: Math.max(0, Math.min(10, +raw.xpages || 0)), saved: true };
    },
    save(sizeClass, { layout, xpages = 0 }) { return kv.set(LKEY(sizeClass), { layout, xpages, v: 1 }); },
    reset(sizeClass) { return kv.del(LKEY(sizeClass)); },
    pref: (name, def) => kv.get(PKEY(name)).then((v) => (v === undefined ? def : v)).catch(() => def),
    setPref: (name, v) => kv.set(PKEY(name), v),
  };
}
