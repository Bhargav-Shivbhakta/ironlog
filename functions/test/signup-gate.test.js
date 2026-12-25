'use strict';
// The sign-up gate (account/gate.js; CEO 2026-12-25 "coming soon"): no new account or household until config/flags.signupsOpen is true.
// The owners (already in a household) keep working; the release's owner setup passes {setup: true}.
const test = require('node:test'); const assert = require('node:assert/strict');
const { testCtx, req } = require('./support/ctx');
const A = require('../account/account'); const H = require('../sharing/household'); const G = require('../account/gate');
const NOW = Date.UTC(2026, 11, 25, 12); const ALL = { terms: true, privacy: true, notMedical: true, healthData: true };
const code = (p) => p.then(() => 'ok', (e) => e.code);
const ticket = (email = 'new@example.test') => ({ app: { appId: 'web' }, data: { email, birthDate: '1990-01-01', accept: ALL } });

test('gate: closed when the flag is missing, false or not exactly true; the kill switch wins over open', async () => {
  for (const flags of [{}, { signupsOpen: false }, { signupsOpen: 'true' }, { signupsOpen: 1 }, { signupsOpen: true, killSwitch: { signups: true } }]) {
    const c = testCtx({ t: NOW, flags }); assert.equal(await G.open(c), false, JSON.stringify(flags));
  }
  assert.equal(await code(G.requireOpen(testCtx({ flags: {} }))), 'account.signupClosed');
  assert.equal(await code(G.requireOpen(testCtx({ flags: { signupsOpen: true, killSwitch: { signups: true } } }))), 'feature.off');
  assert.equal(await G.open(testCtx({ flags: { signupsOpen: true } })), true);
  const broken = testCtx(); broken.flags = async () => { throw new Error('down'); }; assert.equal(await G.open(broken), false, 'flags unreadable = closed');
});
test('closed: no sign-up ticket, no blocking-function pass, no age step for a new account; nothing is written', async () => {
  const c = testCtx({ t: NOW });
  assert.equal(await code(A.signupTicket(c, ticket())), 'account.signupClosed');
  assert.equal(c._.db.paths('signupTickets/').length, 0);
  c._.db.seed(A.ticketPath('new@example.test'), { ageBand: '30-44', birthYear: 1990, version: 'v', at: NOW, expires: NOW + 60000 });
  assert.equal(await code(A.beforeCreate(c, { email: 'new@example.test' })), 'account.signupClosed', 'even with a live ticket');
  assert.equal(await code(A.completeSignup(c, req('stranger', { birthDate: '1990-01-01', accept: ALL }))), 'account.signupClosed');
  assert.equal(c._.db.read('users/stranger'), undefined); assert.equal(c._.db.read('users/stranger/account/consent'), undefined);
});
test('closed: an owner already in a household still finishes the age step (no age band yet) and keeps it', async () => {
  const c = testCtx({ t: NOW }); c._.db.seed('users/own1', { displayName: 'Me', householdId: 'h_1' });
  assert.equal(await code(A.completeSignup(c, req('own1', { birthDate: '1990-01-01', accept: ALL }))), 'ok');
  assert.equal(c._.db.read('users/own1').ageBand, '30-44');
});
test('closed: nobody creates or joins a household from the app; the release owner setup still can', async () => {
  const c = testCtx({ t: NOW }); for (const u of ['a', 'b', 'x']) c._.db.seed(`users/${u}`, { displayName: u, householdId: '' });
  assert.equal(await code(H.createHousehold(c, req('x'))), 'account.signupClosed');
  assert.equal(c._.db.paths('households/').length, 0);
  const { householdId } = await H.createHousehold(c, req('a'), { setup: true }); assert.ok(householdId);
  const { code: inv } = await H.createInvite(c, req('a'));
  assert.equal(await code(H.joinHousehold(c, req('x', { code: inv }))), 'account.signupClosed', 'an invite code is not enough while closed');
  await H.joinHousehold(c, req('b', { code: inv }), { setup: true });
  assert.equal(c._.db.read('users/b').householdId, householdId);
  assert.equal(await code(H.createHousehold(c, req('a'))), 'household.exists', 'an owner already in one gets the usual answer');
});
test('open: sign-up and a new household work; the kill switch closes them again', async () => {
  const c = testCtx({ t: NOW, flags: { signupsOpen: true } }); c._.db.seed('users/n1', { displayName: 'n', householdId: '' });
  assert.equal(await code(A.signupTicket(c, ticket())), 'ok');
  assert.equal(await code(H.createHousehold(c, req('n1'))), 'ok');
  const k = testCtx({ t: NOW, flags: { signupsOpen: true, killSwitch: { signups: true } } }); k._.db.seed('users/n2', { displayName: 'n', householdId: '' });
  assert.equal(await code(A.signupTicket(k, ticket())), 'feature.off'); assert.equal(await code(H.createHousehold(k, req('n2'))), 'feature.off');
});
test('the switch is in the admin site, marked dangerous, and the server reads exactly that path', () => {
  const F = require('../admin/flags'); const f = F.byId.get('signupsOpen');
  assert.ok(f && f.danger && f.group === 'Features'); assert.deepEqual(f.path, ['signupsOpen']);
  assert.equal(F.read(F.write({}, f, true), f), true); assert.equal(F.read({}, f), false, 'missing = off');
});
