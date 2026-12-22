// Web Share Target for the app's service worker (app/sw.js adds: importScripts('../features/grocery/family-share-sw.js') and, first in its fetch handler,
// `const shared = self.hhShare(e.request); if (shared) return e.respondWith(shared);`). The share arrives as a POST that never leaves the phone: the worker
// turns it into the Grocery page with the words after the # (the part a browser never sends to a server), where "Check what we heard" opens.
self.hhShare = function (req) {
  const u = new URL(req.url);
  if (req.method !== 'POST' || !/\/app\/grocery\/share-target$/.test(u.pathname)) return null;
  return req.formData().catch(() => new FormData()).then((f) => {
    const q = new URLSearchParams({ shared: '1' }); for (const k of ['title', 'text', 'url']) { const v = f.get(k); if (typeof v === 'string' && v) q.set(k, v.slice(0, 2000)); }
    return Response.redirect(new URL('./', u).href + '#grocery?' + q.toString(), 303);
  });
};
