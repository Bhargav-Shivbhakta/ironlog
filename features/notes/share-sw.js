// Share to Home Hub (Web Share Target): app/sw.js imports this and hands it the POST first. The chooser is the Notes page ("Shared to Notes": save as a
// note, make or add to a list, or send it on to Grocery), so it opens whether or not Notes is on Today. The words travel after the # (the part a browser
// never sends to a server). An app installed before this keeps its old Grocery target until the phone refreshes it (family-share-sw.js still answers).
self.ntShare = function (req) {
  const u = new URL(req.url);
  if (req.method !== 'POST' || !/\/app\/share-target$/.test(u.pathname)) return null;
  return req.formData().catch(() => new FormData()).then((f) => {
    const q = new URLSearchParams({ noteshare: '1' }); for (const k of ['title', 'text', 'url']) { const v = f.get(k); if (typeof v === 'string' && v) q.set(k, v.slice(0, 4000)); }
    return Response.redirect(new URL('./', u).href + '#notes?' + q.toString(), 303);
  });
};
