// The file store for photo ciphertext: one file per photo (never inside a document). The real one is Firebase Storage behind this interface
// {put(path, bytes), get(path), remove(path), list(prefix)}; the app injects it. Memory version for tests and the dev page, with switches to break it.
export function memoryStorage() {
  const files = new Map(), s = { files, down: false, failNext: 0, puts: 0 };
  const guard = () => { if (s.down) throw Object.assign(new Error('offline'), { code: 'offline' }); if (s.failNext > 0) { s.failNext--; throw Object.assign(new Error('boom'), { code: 'upstream' }); } };
  return Object.assign(s, {
    put: async (path, bytes) => { guard(); s.puts++; files.set(path, new Uint8Array(bytes)); return true; },
    get: async (path) => { guard(); const f = files.get(path); if (!f) throw Object.assign(new Error('not found'), { code: 'not_found' }); return new Uint8Array(f); },
    remove: async (path) => { guard(); files.delete(path); return true; },
    list: async (prefix) => { guard(); return [...files.keys()].filter((k) => k.startsWith(prefix)); },
  });
}
