// Widget registry: each feature registers {type, app, title, icon, sizes?, load(size)} (architecture 6.7).
// load(size) returns the body HTML (or a promise of it); the frame draws everything else.
import { SIZES } from './layout.js';

export function createRegistry() {
  const defs = new Map();
  return {
    register(d) {
      for (const k of ['type', 'app', 'title', 'icon']) if (!d || typeof d[k] !== 'string' || !d[k]) throw new Error(`Widget needs a ${k}`);
      if (typeof d.load !== 'function') throw new Error('Widget needs a load(size) function');
      if (defs.has(d.type)) throw new Error(`Widget ${d.type} is already registered`);
      const sizes = d.sizes || Object.keys(SIZES);
      if (!sizes.every(s => SIZES[s])) throw new Error('Widget lists an unknown size');
      defs.set(d.type, { ...d, sizes });
    },
    get: t => defs.get(t),
    list: () => [...defs.values()],
    supports: (t, size) => !!defs.get(t) && defs.get(t).sizes.includes(size),
    async load(t, size) {
      const d = defs.get(t);
      if (!d) throw new Error('Unknown widget: ' + t);
      return d.load(size);
    },
  };
}
