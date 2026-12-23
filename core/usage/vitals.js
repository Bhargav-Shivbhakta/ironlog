// Real-user speed (launch audit B4): LCP, INP, CLS and TTFB of this page load, measured with the browser's own PerformanceObserver (the
// web-vitals definitions, no outside script) and sent ONCE, when the page is first hidden, with the door's name, to our own server
// (POST /api/feature-count, functions/ops/web-vitals.js). Nothing else: no id, no address, no time, no screen size, no browser.
// The server keeps only which bin each number falls in. Off exactly when the screen counts are off (core/usage/counts.js allowed(): the
// person's "Share anonymous usage counts" in Settings › Privacy, Global Privacy Control, Do Not Track, the demo, hosts other than ours);
// our own off switch is config/flags.killSwitch.webVitals.
import { allowed } from './counts.js';

const DOOR = /^[a-z]{2,12}$/;
const round = (m, v) => (m === 'cls' ? Math.round(v * 1000) / 1000 : Math.round(v));

// CLS: the largest "session window" of layout shifts not caused by input (gap < 1 s, window < 5 s), as web-vitals defines it
export function clsOf(entries) {
  let best = 0, cur = 0, first = 0, last = 0;
  for (const e of entries) {
    if (e.hadRecentInput) continue;
    if (cur && e.startTime - last < 1000 && e.startTime - first < 5000) cur += e.value; else { cur = e.value; first = e.startTime; }
    last = e.startTime; if (cur > best) best = cur;
  }
  return best;
}
// INP: the slowest interaction, ignoring one in fifty (the 98th percentile for long sessions), as web-vitals approximates it
export function inpOf(entries) {
  const by = new Map();
  for (const e of entries) { if (!e.interactionId) continue; by.set(e.interactionId, Math.max(by.get(e.interactionId) || 0, e.duration)); }
  const d = [...by.values()].sort((a, b) => b - a); if (!d.length) return null;
  return d[Math.min(d.length - 1, Math.floor(d.length / 50))];
}

// start({door, win, send}): once per page load. Returns {stop, values()} (values() is for tests and the console).
export function start({ door, win = globalThis, send } = {}) {
  const PO = win.PerformanceObserver, perf = win.performance;
  if (!DOOR.test(String(door || '')) || !PO || !perf || !allowed(win)) return null;
  const shifts = [], events = []; let lcp = null, sent = false; const obs = [];
  const watch = (type, fn, opts = {}) => { try { if (PO.supportedEntryTypes && !PO.supportedEntryTypes.includes(type)) return; const o = new PO((l) => fn(l.getEntries())); o.observe({ type, buffered: true, ...opts }); obs.push([o, fn]); } catch { /* not in this browser */ } };
  watch('largest-contentful-paint', (es) => { const e = es[es.length - 1]; if (e) lcp = e.startTime; });
  watch('layout-shift', (es) => shifts.push(...es));
  watch('event', (es) => events.push(...es), { durationThreshold: 40 });
  watch('first-input', (es) => events.push(...es));
  const values = () => {
    const nav = perf.getEntriesByType && perf.getEntriesByType('navigation')[0], v = {};
    if (nav && nav.responseStart > 0) v.ttfb = Math.max(0, nav.responseStart - (nav.activationStart || 0));
    if (lcp != null) v.lcp = Math.max(0, lcp - ((nav && nav.activationStart) || 0));
    v.cls = clsOf(shifts); const inp = inpOf(events); if (inp != null) v.inp = inp;
    for (const k of Object.keys(v)) v[k] = round(k, v[k]);
    return v;
  };
  const post = send || ((text) => {
    const url = new URL('../api/feature-count', new URL('./', win.location.href).href.replace(/\/app\/.*$/, '/app/')).href;
    try { if (win.navigator.sendBeacon && win.navigator.sendBeacon(url, new win.Blob([text], { type: 'text/plain' }))) return; } catch { /* fall through */ }
    try { win.fetch(url, { method: 'POST', body: text, keepalive: true, credentials: 'omit', headers: { 'content-type': 'text/plain' } }).catch(() => {}); } catch { /* nothing */ }
  });
  const flush = () => {
    if (sent || !allowed(win)) return false; sent = true;
    for (const [o, fn] of obs) { try { const late = o.takeRecords ? o.takeRecords() : []; if (late.length) fn(late); } catch { /* nothing */ } }     // entries not yet delivered
    post(JSON.stringify({ vitals: { door, ...values() } })); stop(); return true;
  };
  const onHide = () => { if (win.document && win.document.visibilityState === 'hidden') flush(); };
  win.addEventListener('visibilitychange', onHide); win.addEventListener('pagehide', flush);
  function stop() { win.removeEventListener('visibilitychange', onHide); win.removeEventListener('pagehide', flush); for (const [o] of obs) { try { o.disconnect(); } catch { /* nothing */ } } }
  return { stop, flush, values };
}
