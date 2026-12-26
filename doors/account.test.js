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
  // through the door's sign-out (doors/session.js does the revoke, then this device); without one, the server revoke alone
  assert.deepEqual(await accountAct('acc.everywhere.yes', { identity: id, signOut: async (o) => order.push(['door', o]) }), { signedOut: true }); assert.deepEqual(order, [['door', { everywhere: true }]]);
  order = []; assert.deepEqual(await accountAct('acc.everywhere.yes', { identity: id, guard: async () => order.push('guard') }), { signedOut: true }); assert.deepEqual(order, ['guard', 'everywhere']);
  order = []; id.signOutEverywhere = async () => { throw Object.assign(new Error('x'), { code: 'functions/unavailable' }); };
  await assert.rejects(accountAct('acc.everywhere.yes', { identity: id, signOut: async () => { throw Object.assign(new Error('x'), { code: 'functions/unavailable' }); } }), /No connection\. You are still signed in/); assert.deepEqual(order, []);
  await assert.rejects(accountAct('acc.everywhere.yes', { identity: id, guard: async () => {} }), /No connection\. You are still signed in/);
  assert.equal((await accountAct('acc.verify.send', { identity: id })).said, TEXT.sent); assert.equal(await accountAct('other', { identity: id }), null);
});

test('Account rows (docs/ACCOUNTS.md): change email and change password ask for the current password, say plainly what happened, keep what was typed when refused; resend waits a minute', async () => {
  const calls = []; const id = ident({ verified: true });
  Object.assign(id, { email: () => 'sam@example.test',
    changeEmail: async (to, pw) => { calls.push(['email', to, pw]); if (pw !== 'right-pass-ok') throw Object.assign(new Error('x'), { code: 'auth/wrong-password' }); },
    changePassword: async (cur, next) => { calls.push(['pw', cur, next]); if (cur !== 'right-pass-ok') throw Object.assign(new Error('x'), { code: 'auth/invalid-credential' }); if (next.length < 10) throw Object.assign(new Error('x'), { code: 'auth/weak-password' }); } });
  const closed = accountBlock({ identity: id });
  assert.match(closed, /sam@example\.test/); assert.match(closed, /data-act="acc.email"/); assert.match(closed, /data-act="acc.pw"/); assert.doesNotMatch(closed, /type="password"/);
  assert.deepEqual(await accountAct('acc.email', { identity: id }), { sure: false, open: 'email' });
  const em = accountBlock({ identity: id, open: 'email', draft: 'new@x.test' });
  assert.match(em, /autocomplete="email"[^>]*value="new@x\.test"/); assert.match(em, /autocomplete="current-password"/); assert.match(em, /autocomplete="username" value="sam@example\.test" hidden/);
  const pwb = accountBlock({ identity: id, open: 'password' });
  assert.match(pwb, /autocomplete="new-password" minlength="10"/); assert.match(pwb, /autocomplete="current-password"/);
  const sheet = (vals) => ({ querySelector: (sel) => { const k = /data-acc="(\w+)"/.exec(sel)[1]; return k in vals ? { value: vals[k] } : null; } });
  await assert.rejects(accountAct('acc.email.go', { identity: id, el: sheet({ newEmail: 'new@x.test' }) }), (e) => /Type the new email and your password/.test(e.message) && e.keep.draft === 'new@x.test');
  await assert.rejects(accountAct('acc.email.go', { identity: id, el: sheet({ newEmail: 'new@x.test', password: 'nope' }) }), (e) => e.message === 'That password is not right.' && e.keep.open === 'email');
  const ok = await accountAct('acc.email.go', { identity: id, el: sheet({ newEmail: ' new@x.test ', password: 'right-pass-ok' }) });
  assert.equal(ok.open, null); assert.match(ok.said, /Link sent to new@x\.test\. .*changes only then/);
  await assert.rejects(accountAct('acc.pw.go', { identity: id, el: sheet({ password: 'nope', newPassword: 'brand-new-pass' }) }), (e) => e.message === 'Your current password is not right.');
  await assert.rejects(accountAct('acc.pw.go', { identity: id, el: sheet({ password: 'right-pass-ok', newPassword: 'short' }) }), (e) => /at least 10 characters/.test(e.message));
  assert.match((await accountAct('acc.pw.go', { identity: id, el: sheet({ password: 'right-pass-ok', newPassword: 'brand-new-pass' }) })).said, /Password changed/);
  assert.deepEqual(await accountAct('acc.close', { identity: id }), { sure: false, open: null });
  // resend: the identity's one-minute wait shows as its own sentence, in the banner and in the rows
  const u = ident(); u.sendVerification = async () => { throw Object.assign(new Error('x'), { code: 'auth/cooldown', waitSec: 40 }); };
  await assert.rejects(accountAct('acc.verify.send', { identity: u }), (e) => e.message === TEXT.wait);
  const f = fakeWin(); const b = verifyBanner({ win: f.win, identity: u }); b.show(); await f.click(b.el, 'send'); assert.ok(b.el.innerHTML.includes(TEXT.wait));
});
