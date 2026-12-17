// Registers the new app's own worker (app/sw.js, scope /app/) and tells the page when an update is waiting.
// onUpdate(apply): called once with a function; calling apply() makes the waiting worker take over and reloads the page.
export async function registerSw({ win = window, onUpdate = () => {} } = {}) {
  const nav = win.navigator; if (!nav || !nav.serviceWorker) return null;
  const reg = await nav.serviceWorker.register(new URL('../app/sw.js', import.meta.url).href, { scope: new URL('../app/', import.meta.url).pathname }).catch(() => null); if (!reg) return null;
  let told = false;
  const waiting = (w) => { if (told || !w || !nav.serviceWorker.controller) return; told = true; onUpdate(() => { nav.serviceWorker.addEventListener('controllerchange', () => win.location.reload(), { once: true }); w.postMessage({ type: 'SKIP_WAITING' }); }); };
  waiting(reg.waiting);
  reg.addEventListener('updatefound', () => { const w = reg.installing; if (w) w.addEventListener('statechange', () => { if (w.state === 'installed') waiting(w); }); });
  return reg;
}
