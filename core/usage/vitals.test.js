// Real-user speed (core/usage/vitals.js; launch audit B4): LCP, INP, CLS, TTFB of one page load, the door's name and nothing else,
// sent once when the page is hidden, off whenever the screen counts are off (the person's switch, GPC, Do Not Track, demo, other hosts).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as V from './vitals.js';

function win({ gpc = false, dnt = null, mode = 'firebase', href = 'https://wrenna.app/app/training/', host = 'wrenna.app', off = false } = {}) {
  const sent = [], on = {}, ls = new Map(off ? [['hub.featureCounts', '0']] : []), observers = [];
  globalThis.localStorage = { getItem: (k) => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => ls.set(k, String(v)), removeItem: (k) => ls.delete(k) };
  class PO {
    constructor(cb) { this.cb = cb; this.left = []; observers.push(this); }
    observe(o) { this.type = o.type; this.opts = o; }
    disconnect() { this.gone = true; }
    takeRecords() { const l = this.left; this.left = []; return l; }
    static supportedEntryTypes = ['largest-contentful-paint', 'layout-shift', 'event', 'first-input', 'navigation'];
  }
  const emit = (type, entries) => observers.filter((o) => o.type === type && !o.gone).forEach((o) => o.cb({ getEntries: () => entries }));
  const w = { location: { href, protocol: new URL(href).protocol, hostname: host }, HUB_CONFIG: { mode }, PerformanceObserver: PO, Blob: class { constructor(p) { this.t = p.join(''); } },
    performance: { getEntriesByType: (t) => (t === 'navigation' ? [{ responseStart: 312.4, activationStart: 0 }] : []) },
    navigator: { globalPrivacyControl: gpc, doNotTrack: dnt, sendBeacon: (u, b) => { sent.push({ u, b: b.t }); return true; } },
    document: { visibilityState: 'visible' }, addEventListener: (k, f) => { on[k] = f; }, removeEventListener: (k) => { delete on[k]; } };
  return { w, sent, on, emit, observers };
}

test('vitals: LCP, INP, CLS and TTFB of this load and the door, nothing else, once, to our own /api/feature-count when the page is hidden', () => {
  const { w, sent, on, emit, observers } = win(); const h = V.start({ door: 'training', win: w });
  assert.ok(h); assert.deepEqual(observers.map((o) => o.type).sort(), ['event', 'first-input', 'largest-contentful-paint', 'layout-shift']);
  assert.ok(observers.every((o) => o.opts.buffered === true)); assert.equal(observers.find((o) => o.type === 'event').opts.durationThreshold, 40);
  emit('largest-contentful-paint', [{ startTime: 800 }, { startTime: 1432.6 }]);
  emit('layout-shift', [{ startTime: 100, value: 0.05 }, { startTime: 600, value: 0.04 }, { startTime: 900, value: 0.5, hadRecentInput: true }, { startTime: 3000, value: 0.01 }]);
  emit('event', [{ interactionId: 1, duration: 48 }, { interactionId: 1, duration: 96 }, { interactionId: 2, duration: 64 }, { interactionId: 0, duration: 900 }]);
  observers.find((o) => o.type === 'event').left = [{ interactionId: 3, duration: 120 }];     // delivered only by takeRecords at hide time
  w.document.visibilityState = 'hidden'; on.visibilitychange();
  assert.equal(sent.length, 1); assert.equal(sent[0].u, 'https://wrenna.app/api/feature-count');
  const body = JSON.parse(sent[0].b);
  assert.deepEqual(body, { vitals: { door: 'training', ttfb: 312, lcp: 1433, cls: 0.09, inp: 120 } });
  assert.doesNotMatch(sent[0].b, /uid|user|id"|time|href|agent|width/i, 'no id, address, time or device');
  assert.ok(observers.every((o) => o.gone), 'observers stop after the one report'); assert.equal(on.pagehide, undefined);
  assert.equal(h.flush(), false, 'never a second report for the same load');
});
test('vitals: off with the person\'s switch, Global Privacy Control, Do Not Track, the demo, GitHub Pages or plain http; a bad door name sends nothing', () => {
  for (const o of [{ off: true }, { gpc: true }, { dnt: '1' }, { mode: 'dev' }, { href: 'https://someone.github.io/ironlog/app/', host: 'someone.github.io' }, { href: 'http://localhost/app/', host: 'localhost' }]) {
    const { w, sent } = win(o); assert.equal(V.start({ door: 'training', win: w }), null, JSON.stringify(o)); assert.equal(sent.length, 0);
  }
  const { w, sent } = win(); assert.equal(V.start({ door: 'Training/../x', win: w }), null); assert.equal(sent.length, 0);
  const t = win(); const h = V.start({ door: 'diet', win: t.w }); globalThis.localStorage.setItem('hub.featureCounts', '0');
  t.on.pagehide(); assert.equal(t.sent.length, 0, 'turned off after the page opened: nothing is sent'); assert.ok(h);
});
test('vitals: CLS is the worst session window (1 s gap, 5 s cap, input-led shifts left out); INP ignores one interaction in fifty', () => {
  assert.equal(V.clsOf([]), 0);
  assert.equal(Math.round(V.clsOf([{ startTime: 0, value: 0.1 }, { startTime: 900, value: 0.1 }, { startTime: 2500, value: 0.15 }]) * 100) / 100, 0.2);
  assert.equal(Math.round(V.clsOf([0, 900, 1800, 2700, 3600, 4500, 5400].map((t) => ({ startTime: t, value: 0.02 }))) * 100) / 100, 0.12, 'a window stops at 5 s');
  assert.equal(V.inpOf([]), null); assert.equal(V.inpOf([{ interactionId: 1, duration: 50 }]), 50);
  const many = Array.from({ length: 120 }, (_, i) => ({ interactionId: i + 1, duration: i + 1 }));
  assert.equal(V.inpOf(many), 118, '120 interactions: the third slowest');
});
test('vitals: started by every door page (doors/boot.js), after the page is up, and never blocks the boot', async () => {
  const fs = await import('node:fs'); const boot = fs.readFileSync(new URL('../../doors/boot.js', import.meta.url), 'utf8');
  assert.match(boot, /import\('\.\.\/core\/usage\/vitals\.js'\)\.then\(\(v\) => v\.start\(\{ door \}\)\)\.catch\(/);
});
