// Share to Home Hub (Web Share Target) for Notes: app/sw.js would importScripts this, then `self.ntShare(request)`. NOT wired yet: the manifest has one
// share target and Grocery owns it (the patch that makes this the chooser needs the CEO's yes). The shared words never leave the phone.
self.ntShare = function (req) {
  const u = new URL(req.url);
  if (req.method !== 'POST' || !/\/app\/share-target$/.test(u.pathname)) return null;
  return req.formData().then((f) => {
    const q = new URLSearchParams({ noteshare: '1' }); for (const k of ['title', 'text', 'url']) { const v = f.get(k); if (typeof v === 'string' && v) q.set(k, v.slice(0, 4000)); }
    return Response.redirect(new URL('./?' + q.toString(), u).href, 303);
  }).catch(() => Response.redirect(new URL('./', u).href, 303));
};
