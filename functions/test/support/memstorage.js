'use strict';
// In-memory stand-in for the bucket port (ctx.storage): put, get, remove, signedUrl, deletePrefix, list.
function memStorage() {
  const files = new Map();
  return { files, put: async (p, b, t) => { files.set(p, { buf: Buffer.from(b), type: t }); }, get: async (p) => (files.has(p) ? files.get(p).buf : null), remove: async (p) => { files.delete(p); }, removeSized: async (p) => { if (!files.has(p)) return null; const n = files.get(p).buf.length; files.delete(p); return n; },
    signedUrl: async (p, ttl) => `https://storage.example.invalid/${p}?ttl=${ttl}&sig=test`, deletePrefix: async (pre) => { for (const k of [...files.keys()]) if (k.startsWith(pre)) files.delete(k); }, list: async (pre) => [...files.keys()].filter((k) => k.startsWith(pre)) };
}
module.exports = { memStorage };
