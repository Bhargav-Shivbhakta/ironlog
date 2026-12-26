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
    const c = testCtx({ t: NOW, flags, closed: true }); assert.equal(await G.open(c), false, JSON.stringify(flags));
  }
  assert.equal(await code(G.requireOpen(testCtx({ flags: {}, closed: true }))), 'account.signupClosed');
  assert.equal(await code(G.requireOpen(testCtx({ flags: { signupsOpen: true, killSwitch: { signups: true } }, closed: true }))), 'feature.off');
  assert.equal(await G.open(testCtx({ flags: { signupsOpen: true } })), true);
  const broken = testCtx({ closed: true }); broken.flags = async () => { throw new Error('down'); }; assert.equal(await G.open(broken), false, 'flags unreadable = closed');
});
test('closed: no sign-up ticket, no blocking-function pass, no age step for a new account; nothing is written', async () => {
  const c = testCtx({ t: NOW, closed: true });
  assert.equal(await code(A.signupTicket(c, ticket())), 'account.signupClosed');
  assert.equal(c._.db.paths('signupTickets/').length, 0);
  c._.db.seed(A.ticketPath('new@example.test'), { ageBand: '30-44', birthYear: 1990, version: 'v', at: NOW, expires: NOW + 60000 });
  assert.equal(await code(A.beforeCreate(c, { email: 'new@example.test' })), 'account.signupClosed', 'even with a live ticket');
  assert.equal(await code(A.completeSignup(c, req('stranger', { birthDate: '1990-01-01', accept: ALL }))), 'account.signupClosed');
  assert.equal(c._.db.read('users/stranger'), undefined); assert.equal(c._.db.read('users/stranger/account/consent'), undefined);
});
test('closed: an owner already in a household still finishes the age step (no age band yet) and keeps it', async () => {
  const c = testCtx({ t: NOW, closed: true }); c._.db.seed('users/own1', { displayName: 'Me', householdId: 'h_1' });
  assert.equal(await code(A.completeSignup(c, req('own1', { birthDate: '1990-01-01', accept: ALL }))), 'ok');
  assert.equal(c._.db.read('users/own1').ageBand, '30-44');
});
test('closed: nobody creates or joins a household from the app; the release owner setup still can', async () => {
  const c = testCtx({ t: NOW, closed: true }); for (const u of ['a', 'b', 'x']) c._.db.seed(`users/${u}`, { displayName: u, householdId: '' });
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
const C = require('../sharing/circles'); const PUSH = require('../push/register'); const ING = require('../adapters/ingest'); const AI = require('../ai/door');
const closedWorld = () => { const c = testCtx({ t: NOW, closed: true }); for (const u of ['a', 'b', 'n']) c._.db.seed(`users/${u}`, { displayName: u, householdId: '' }); return c; };
test('closed: callables that keep data for the caller refuse an account with no household (circles, push, health tokens, AI)', async () => {
  const c = closedWorld(); const tok = 'x'.repeat(40);
  assert.equal(await code(C.createCircle(c, req('n', { app: 'todo', name: 'Trip', age16: true }))), 'account.signupClosed');
  assert.equal(await code(C.acceptCircleInvite(c, req('n', { code: 'ABCDEFGH', age16: true }))), 'account.signupClosed');
  assert.equal(await code(PUSH.register(c, req('n', { token: tok, door: 'today', platform: 'web' }))), 'account.signupClosed');
  assert.equal(await code(ING.createToken(c, req('n', {}))), 'account.signupClosed');
  assert.equal(await code(AI.run(c, req('n', { task: 'todo.breakDown', input: { title: 'x' } }))), 'account.signupClosed');
  assert.equal(c._.db.paths('circles/').length + c._.db.paths('users/n/pushSubscriptions/').length + c._.db.paths('healthTokens/').length, 0, 'nothing written');
});
test('closed: an owner in a household gets past the gate in each of them (the next check answers instead)', async () => {
  const c = closedWorld(); c._.db.seed('users/a', { displayName: 'a', householdId: 'h_1' }); const tok = 'x'.repeat(40);
  assert.notEqual(await code(C.createCircle(c, req('a', { app: 'todo', name: 'Trip', age16: true }))), 'account.signupClosed');
  assert.notEqual(await code(PUSH.register(c, req('a', { token: tok, door: 'today', platform: 'web' }))), 'account.signupClosed');
  assert.notEqual(await code(ING.createToken(c, req('a', {}))), 'account.signupClosed');
  assert.notEqual(await code(AI.run(c, req('a', { task: 'todo.breakDown', input: { title: 'x' } }))), 'account.signupClosed');
});
test('closed: an owner who leaves or is removed is stamped wasMember and can start a household again or rejoin by invite', async () => {
  const c = closedWorld();
  await H.createHousehold(c, req('a'), { setup: true }); const { code: inv } = await H.createInvite(c, req('a')); await H.joinHousehold(c, req('b', { code: inv }), { setup: true });
  assert.equal(c._.db.read('users/a').wasMember, true); assert.equal(c._.db.read('users/b').wasMember, true);
  await H.removeMember(c, req('a', { uid: 'b' })); assert.equal(c._.db.read('users/b').householdId, ''); assert.equal(c._.db.read('users/b').wasMember, true);
  const { code: again } = await H.createInvite(c, req('a'));
  assert.equal(await code(H.joinHousehold(c, req('b', { code: again }))), 'ok', 'removed, then back by invite while sign-up is closed');
  await H.leaveHousehold(c, req('b')); assert.equal(await code(H.createHousehold(c, req('b'))), 'ok', 'left, then a household of their own');
  assert.equal(await code(C.createCircle(c, req('b', { app: 'todo', name: 'Trip', age16: true }))), 'ok', 'and the other gated callables');
  assert.equal(await code(H.createHousehold(c, req('n'))), 'account.signupClosed', 'never a member: still closed');
});
const BYOK = require('../ai/byok'); const CAL = require('../calendar/sync');
test('closed: own AI key (save, turn on) and a new calendar link refuse an account with no household; owners get past; turning a key off always works', async () => {
  const c = closedWorld(); c._.db.seed('users/a', { displayName: 'a', householdId: 'h_1' });
  assert.equal(await code(BYOK.save(c, req('n', { key: 'sk-ant-api03-' + 'x'.repeat(90) }))), 'account.signupClosed');
  assert.equal(await code(BYOK.toggle(c, req('n', { enabled: true }))), 'account.signupClosed');
  assert.equal(await code(CAL.run(c, req('n', { op: 'connect', provider: 'google' }))), 'account.signupClosed');
  assert.equal(c._.db.paths('userSecrets/').length + c._.db.paths('calendarStates/').length, 0, 'nothing written');
  assert.notEqual(await code(BYOK.save(c, req('a', { key: 'not-a-key' }))), 'account.signupClosed');
  assert.notEqual(await code(BYOK.toggle(c, req('a', { enabled: true }))), 'account.signupClosed');
  assert.notEqual(await code(CAL.run(c, req('a', { op: 'connect', provider: 'google' }))), 'account.signupClosed');
  assert.notEqual(await code(BYOK.toggle(c, req('n', { enabled: false }))), 'account.signupClosed', 'off is never gated');
  assert.notEqual(await code(CAL.run(c, req('n', { op: 'status' }))), 'account.signupClosed', 'reading status is not gated');
});
