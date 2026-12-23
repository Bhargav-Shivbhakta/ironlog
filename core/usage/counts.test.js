// Anonymous product counts (core/usage/counts.js; MK-5): names and numbers only, off by the person's switch, GPC / Do Not Track, the demo and other hosts.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from './counts.js';

function win({ gpc = false, dnt = null, mode = 'firebase', href = 'https://wrenna.app/app/diet/', host = 'wrenna.app' } = {}) {
  const sent = [], on = {}, ls = new Map();
  globalThis.localStorage = { getItem: (k) => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => ls.set(k, String(v)), removeItem: (k) => ls.delete(k) };
  const w = { location: { href, protocol: new URL(href).protocol, hostname: host }, HUB_CONFIG: { mode }, navigator: { globalPrivacyControl: gpc, doNotTrack: dnt, sendBeacon: (u, b) => { sent.push({ u, b }); return true; } },
    document: { visibilityState: 'visible' }, addEventListener: (k, f) => { on[k] = f; }, setInterval: () => 0 };
  return { w, sent, on, ls };
}
const router = () => { const fns = new Set(); let cur = { name: 'today' }; return { current: () => cur, on: (f) => { fns.add(f); return () => fns.delete(f); }, go: (n) => { cur = { name: n }; fns.forEach((f) => f(cur)); } }; };
const blobText = async (b) => (typeof b.text === 'function' ? b.text() : String(b));

test('counts: screen names and numbers only, one request when the page is hidden, to our own /api/feature-count', async () => {
  C._reset(); const { w, sent, on } = win(); const r = router(); C.follow(r, { win: w });
  r.go('grocery'); r.go('grocery'); r.go('diet-recipes'); r.go('budget-subs'); r.go('nonsense-nobody-knows');
  w.document.visibilityState = 'hidden'; on.visibilitychange();
  assert.equal(sent.length, 1); assert.equal(sent[0].u, 'https://wrenna.app/api/feature-count');
  const body = JSON.parse(await blobText(sent[0].b));
  assert.deepEqual(body, { counts: { 'open.today': 1, 'open.grocery': 2, 'open.diet-recipes': 1, 'open.budget': 1 } }, 'an unknown page counts as its app; an unknown name not at all');
  assert.deepEqual(Object.keys(body), ['counts']); assert.doesNotMatch(JSON.stringify(body), /uid|id"|time|at"|user|device/i, 'no id, no time');
  on.pagehide(); assert.equal(sent.length, 1, 'nothing new: nothing sent');
});
test('counts: off with the person\'s switch, Global Privacy Control, Do Not Track, the demo, GitHub Pages or plain http', async () => {
  for (const o of [{ gpc: true }, { dnt: '1' }, { mode: 'dev' }, { href: 'https://someone.github.io/ironlog/app/', host: 'someone.github.io' }, { href: 'http://localhost/app/', host: 'localhost' }]) {
    C._reset(); const { w, sent, on } = win(o); const r = router(); C.follow(r, { win: w }); r.go('diet'); on.pagehide(); assert.equal(sent.length, 0, JSON.stringify(o));
  }
  C._reset(); const { w, sent, on, ls } = win(); const r = router(); C.follow(r, { win: w });
  assert.equal(C.choice(), true, 'on unless turned off'); C.setChoice(false); assert.equal(ls.get('hub.featureCounts'), '0');
  r.go('diet'); on.pagehide(); assert.equal(sent.length, 0, 'turned off: the counts so far are dropped and nothing is sent');
  C.setChoice(true); assert.equal(ls.has('hub.featureCounts'), false); r.go('diet'); on.pagehide(); assert.equal(sent.length, 1);
});
test('counts: at most 40 names and 50 a name in one request', async () => {
  C._reset(); const { w, sent, on } = win(); const r = router(); C.follow(r, { win: w });
  for (let i = 0; i < 80; i++) r.go('water');
  on.pagehide(); const b = JSON.parse(await blobText(sent[0].b)); assert.equal(b.counts['open.water'], 50);
});
