// Settings › Privacy additions (features/privacy/rows.js) and the essential-cookies notice (features/privacy/cookie-notice.js; LG-4, off by default).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PRIVACY_GROUP } from './rows.js';
import * as N from './cookie-notice.js';
import * as C from '../../core/usage/counts.js';

const fakeDoc = () => {
  const ls = new Map(), kids = [];
  const mkEl = () => { const el = { attrs: {}, style: {}, children: [], listeners: {}, setAttribute(k, v) { this.attrs[k] = v; }, set innerHTML(h) { this._html = h; this.parts = { p: { textContent: '' }, more: { textContent: '', href: '' }, ok: { addEventListener: (k, f) => { el.listeners.ok = f; } } }; }, querySelector(s) { return s === 'p' ? this.parts.p : s === '[data-cookie-more]' ? this.parts.more : this.parts.ok; }, remove() { kids.splice(kids.indexOf(el), 1); } }; return el; };
  const w = { location: { href: 'https://wrenna.app/app/diet/' }, localStorage: { getItem: (k) => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => ls.set(k, v), removeItem: (k) => ls.delete(k) } };
  const doc = { defaultView: w, createElement: mkEl, body: { appendChild: (e) => kids.push(e) }, querySelector: () => (kids.length ? kids[0] : null) };
  return { doc, w, kids, ls };
};
test('cookie notice: OFF by default (LG-4); with the switch on it shows once per version, one line, a link to the cookies page and OK', () => {
  assert.equal(N.COOKIE_NOTICE, false, 'stays off until the lawyer decides');
  const a = fakeDoc(); assert.equal(N.maybeShow(a.doc), null); assert.equal(a.kids.length, 0);
  const el = N.maybeShow(a.doc, { flag: true }); assert.ok(el); assert.equal(el.parts.p.textContent, N.NOTICE.text);
  assert.equal(el.parts.more.href, 'https://wrenna.app/app/legal/cookies.html'); assert.equal(el.attrs.role, 'region');
  assert.equal(N.maybeShow(a.doc, { flag: true }), null, 'never twice on the screen');
  el.listeners.ok(); assert.equal(a.kids.length, 0); assert.equal(a.ls.get('hub.cookieNotice'), N.VERSION);
  assert.equal(N.maybeShow(a.doc, { flag: true }), null, 'seen: not again');
  assert.ok(N.NOTICE.text.length <= 110 && !/\n/.test(N.NOTICE.text), 'one short line (RULES U-10)');
  assert.ok(fs.existsSync(new URL('../../app/legal/cookies.html', import.meta.url)));
  assert.match(fs.readFileSync(new URL('../../app/legal/cookies.html', import.meta.url), 'utf8'), new RegExp(N.NOTICE.text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), 'the legal page has the same words');
});
test('Settings › Privacy rows: the counts switch (owner privacy.counts) turns the counts off and on, with Undo; the cookies row only while its switch is on', async () => {
  const ls = new Map(); globalThis.localStorage = { getItem: (k) => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => ls.set(k, v), removeItem: (k) => ls.delete(k) };
  const [counts, cookies] = PRIVACY_GROUP.rows;
  assert.equal(counts.kind, 'toggle'); assert.equal(counts.owner, 'privacy.counts'); assert.equal(counts.value(), true);
  const undo = await counts.set({}, false); assert.equal(C.choice(), false); assert.equal(counts.value(), false); await undo(); assert.equal(C.choice(), true);
  assert.equal(cookies.show(), false, 'hidden while the notice switch is off');
  try { const { check } = await import('../settings/rows.js'); assert.deepEqual(check([{ id: 'privacy', groups: [PRIVACY_GROUP] }]), []); } catch (e) { if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; }
});
