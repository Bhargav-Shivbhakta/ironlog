// Anonymous product counts (LAUNCH-READINESS MK-5): which screens are opened, by name and number only, sent to our own server
// (POST /api/feature-count, functions/ops/feature-count.js). No id of any kind, no time of day, no order, no third party, nothing typed.
// Counts wait in memory and go in one small request when the page is hidden (sendBeacon), or every 10 minutes while it stays open.
// Off when: the person turned "Share anonymous usage counts" off (Settings › Privacy; device setting `hub.featureCounts` = '0'), the browser
// sends Global Privacy Control or Do Not Track, the door runs the demo, or the page is not served by our hosting (the old Hub on GitHub Pages
// has no endpoint). The server has its own off switch too (config/flags.killSwitch.featureCounts).
import { ROUTES } from '../router/routes.js';
const PREF = 'hub.featureCounts';
const EVERY_MS = 10 * 60 * 1000, MAX_NAMES = 40, MAX_EACH = 50;
let names = null;            // the known names (the route table), set by start()
let pending = new Map(), timer = null, w = null, started = false;

const store = () => { try { return globalThis.localStorage || null; } catch { return null; } };
export function choice() { try { return store()?.getItem(PREF) !== '0'; } catch { return true; } }
export function setChoice(on) { try { const s = store(); if (!s) return; if (on) s.removeItem(PREF); else s.setItem(PREF, '0'); } catch { /* private mode */ } if (!on) pending.clear(); }
// the browser's own "do not track me" signals always win
export function browserSaysNo(nav = globalThis.navigator) { return !!nav && (nav.globalPrivacyControl === true || nav.doNotTrack === '1' || nav.doNotTrack === 'yes'); }
export function allowed(win = w || globalThis) {
  const loc = win.location || {}, cfg = win.HUB_CONFIG || {};
  return choice() && !browserSaysNo(win.navigator) && cfg.mode === 'firebase' && loc.protocol === 'https:' && !/\.github\.io$/.test(loc.hostname || '');
}
// a route name -> the name counted: the route itself when it is on the list, else its app's home ("budget-subs" -> "open.budget")
export function nameOf(route) {
  const r = String(route || ''); if (!names) return null;
  if (names.has('open.' + r)) return 'open.' + r;
  const home = 'open.' + r.split('-')[0]; return names.has(home) ? home : null;
}
export function count(route) {
  if (!started || !allowed()) return false;
  const n = nameOf(route); if (!n) return false;
  if (!pending.has(n) && pending.size >= MAX_NAMES) return false;
  pending.set(n, Math.min(MAX_EACH, (pending.get(n) || 0) + 1)); return true;
}
export function body() { return pending.size ? JSON.stringify({ counts: Object.fromEntries(pending) }) : null; }
export function flush() {
  const b = body(); if (!b || !w) return false;
  pending = new Map();
  if (!allowed()) return false;
  const url = new URL('../api/feature-count', new URL('./', w.location.href).href.replace(/\/app\/.*$/, '/app/')).href;
  try { if (w.navigator.sendBeacon && w.navigator.sendBeacon(url, new Blob([b], { type: 'text/plain' }))) return true; } catch { /* fall through */ }
  try { w.fetch(url, { method: 'POST', body: b, keepalive: true, credentials: 'omit', headers: { 'content-type': 'text/plain' } }).catch(() => {}); } catch { /* nothing */ }
  return true;
}
// start({win, routes}): once per page; routes = the route table's names (core/router/routes.js ROUTES keys)
export function start({ win = globalThis, routes = [] } = {}) {
  if (started) return; started = true; w = win; names = new Set(routes.map((r) => 'open.' + r));
  win.addEventListener?.('visibilitychange', () => { if (win.document.visibilityState === 'hidden') flush(); });
  win.addEventListener?.('pagehide', () => flush());
  timer = win.setInterval ? win.setInterval(flush, EVERY_MS) : null;
}
// the shell's one call (features/app.js): count the first screen and every screen after it
export function follow(router, { win = globalThis } = {}) {
  start({ win, routes: Object.keys(ROUTES) });
  const cur = router.current && router.current(); if (cur) count(cur.name);
  return router.on((r) => count(r && r.name));
}
export function _reset() { pending = new Map(); names = null; started = false; w = null; if (timer) clearInterval(timer); timer = null; }
