// A picture shared into Wrenna cannot travel in an address: the app's service worker (features/notes/share-sw.js) leaves it in this cache and the page
// takes it from there, once. It never leaves the phone here. The two names must match share-sw.js (a classic script, so it cannot import them).
export const SHARE_CACHE = 'wrenna-share', SHARE_KEY = 'https://share.invalid/image';
export async function takeShared() {
  try { const c = await caches.open(SHARE_CACHE), r = await c.match(SHARE_KEY); if (!r) return null; const b = await r.blob(); await c.delete(SHARE_KEY); return b.size && /^image\//.test(b.type) ? b : null; } catch { return null; }
}
// put back for the next page (Grocery) to take
export async function keepShared(blob) { try { await (await caches.open(SHARE_CACHE)).put(SHARE_KEY, new Response(blob, { headers: { 'content-type': blob.type } })); return true; } catch { return false; } }
