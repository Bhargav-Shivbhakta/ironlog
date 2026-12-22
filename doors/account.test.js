// doors/account.js on a tiny fake DOM: the verify banner (show, hide for this visit, send again, "I've confirmed"), the call watcher,
// and the Account rows for Sign out everywhere (ask once, server first, a plain message when it fails).
import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyBanner, watchCalls, isUnverified, accountBlock, accountAct, TEXT } from './account.js';

function fakeWin() {
  const body = []; const store = new Map();
  const el = () => { const e = { innerHTML: '', style: {}, attrs: {}, className: '', handlers: [], setAttribute(k, v) { e.attrs[k] = v; }, addEventListener(t, f) { e.handlers.push(f); }, remove() { const i = body.indexOf(e); if (i > -1) body.splice(i, 1); } }; return e; };
  const click = async (e, v) => { for (const h of e.handlers) await h({ target: { closest: () => ({ dataset: { v }, disabled: false }) } }); };
  return { body, click, win: { sessionStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }, document: { createElement: el, body: { append: (e) => body.push(e) } } } };
}
const ident = (o = {}) => { const s = { verified: false, sent: 0, checks: 0, ...o }; return Object.assign(s, { emailVerified: () => s.verified, sendVerification: async () => { if (s.sendFails) throw new Error('x'); s.sent++; }, checkVerified: async () => { s.checks++; return s.okOnCheck === true ? (s.verified = true) : false; } }); };

test('banner: shown only while unverified, with the calm title; hide lasts the visit; send again and confirm', async () => {
  const f = fakeWin(), id = ident(); const b = verifyBanner({ win: f.win, identity: id });
  assert.equal(b.start(), true); assert.equal(f.body.length, 1); assert.match(b.el.innerHTML, /Check your inbox to finish setting up/); assert.equal(b.el.attrs.role, 'status');
  await f.click(b.el, 'send'); assert.equal(id.sent, 1); assert.match(b.el.innerHTML, /Sent\. Check your inbox/);
  await f.click(b.el, 'check'); assert.match(b.el.innerHTML, /Not confirmed yet/);
  id.sendFails = true; await f.click(b.el, 'send'); assert.match(b.el.innerHTML, /did not work/);
  await f.click(b.el, 'hide'); assert.equal(f.body.length, 0); assert.equal(verifyBanner({ win: f.win, identity: id }).start(), false, 'hidden for this visit');
  id.okOnCheck = true; const b2 = verifyBanner({ win: f.win, identity: id }); b2.show(); await f.click(b2.el, 'check'); assert.equal(f.body.length, 0, 'gone once confirmed');
  const done = verifyBanner({ win: fakeWin().win, identity: ident({ verified: true }) }); assert.equal(done.start(), false);
});

test('a server refusal for an unverified email brings the banner back with why; the error still reaches the app; other errors do nothing', async () => {
  const f = fakeWin(), id = ident(); const b = verifyBanner({ win: f.win, identity: id });
  const call = watchCalls(async (n) => { if (n === 'aiRun') throw Object.assign(new Error('auth.emailUnverified'), { code: 'functions/failed-precondition', details: { code: 'auth.emailUnverified' } }); if (n === 'x') throw Object.assign(new Error('rate.limited'), { code: 'functions/resource-exhausted' }); return { ok: n }; }, b);
  assert.deepEqual(await call('foodSearch', {}), { ok: 'foodSearch' }); assert.equal(f.body.length, 0);
  await assert.rejects(call('x', {})); assert.equal(f.body.length, 0);
  await assert.rejects(call('aiRun', {}), (e) => isUnverified(e)); assert.equal(f.body.length, 1); assert.ok(b.el.innerHTML.includes(TEXT.needed));
  assert.equal(isUnverified({ code: 'auth.emailUnverified' }), true); assert.equal(isUnverified({ message: 'auth.emailUnverifiedX' }), false); assert.equal(watchCalls(undefined, b), undefined);
});

test('Account rows: email row only while unverified; Sign out everywhere asks once, revokes on the server, then signs out here; a failure keeps you signed in and says so', async () => {
  const id = ident(); let order = [];
  id.signOutEverywhere = async () => { order.push('everywhere'); };
  assert.match(accountBlock({ identity: id }), /Send the link again/); assert.doesNotMatch(accountBlock({ identity: ident({ verified: true }) }), /Send the link again/);
  assert.match(accountBlock({ identity: id }), /data-act="acc.everywhere"/); assert.match(accountBlock({ identity: id, sure: true }), /Yes, sign out everywhere/);
  assert.deepEqual(await accountAct('acc.everywhere', { identity: id }), { sure: true }); assert.deepEqual(await accountAct('acc.everywhere.no', { identity: id }), { sure: false });
  assert.deepEqual(await accountAct('acc.everywhere.yes', { identity: id, signOut: async () => order.push('local') }), { signedOut: true }); assert.deepEqual(order, ['everywhere', 'local']);
  order = []; id.signOutEverywhere = async () => { throw Object.assign(new Error('x'), { code: 'functions/unavailable' }); };
  await assert.rejects(accountAct('acc.everywhere.yes', { identity: id, signOut: async () => order.push('local') }), /still signed in/); assert.deepEqual(order, []);
  assert.equal((await accountAct('acc.verify.send', { identity: id })).said, TEXT.sent); assert.equal(await accountAct('other', { identity: id }), null);
});
