// Registers the new app's own worker (app/sw.js, scope /app/) and tells the page when an update is waiting.
// onUpdate(apply): called once with a function; calling apply() makes the waiting worker take over and reloads the page.
export async function registerSw({ win = window, onUpdate = () => {} } = {}) {
  const nav = win.navigator; if (!nav || !nav.serviceWorker) return null;
  const reg = await nav.serviceWorker.register(new URL('../app/sw.js', import.meta.url).href, { scope: new URL('../app/', import.meta.url).pathname }).catch(() => null); if (!reg) return null;
  // What this page loaded before the worker took control (the first visit) was never cached by it: hand the list over, so the second visit needs the network for nothing but the page
  if (nav.serviceWorker.ready) nav.serviceWorker.ready.then((r) => setTimeout(() => { try { const urls = win.performance.getEntriesByType('resource').map((e) => e.name).filter((u) => u.startsWith(win.location.origin) && /\.(js|css|svg|json)(\?|$)/.test(u)); if (r.active && urls.length) r.active.postMessage({ type: 'CACHE_URLS', urls }); } catch {} }, 3000)).catch(() => {});
  let told = false;
  const waiting = (w) => { if (told || !w || !nav.serviceWorker.controller) return; told = true; onUpdate(() => { nav.serviceWorker.addEventListener('controllerchange', () => win.location.reload(), { once: true }); w.postMessage({ type: 'SKIP_WAITING' }); }); };
  waiting(reg.waiting);
  reg.addEventListener('updatefound', () => { const w = reg.installing; if (w) w.addEventListener('statechange', () => { if (w.state === 'installed') waiting(w); }); });
  return reg;
}
