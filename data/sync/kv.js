// Small key-value store for device-only state (pending actions, sync marks, coverage).
// The in-memory one is for tests; the browser one (IndexedDB) is built with the UI shell and has the same three methods.
export function memoryKv(initial = {}) {
  const m = new Map(Object.entries(initial));
  return { get: async (k) => (m.has(k) ? JSON.parse(m.get(k)) : undefined), set: async (k, v) => { m.set(k, JSON.stringify(v)); }, del: async (k) => { m.delete(k); }, keys: async (prefix = '') => [...m.keys()].filter((k) => k.startsWith(prefix)), _m: m };
}
