// doors/unsent.js and identity.unsentChanges (docs/ACCOUNTS.md §5): a sign-out with changes not yet on the server asks first; waiting sends
// them, then the sign-out goes on; only "Sign out and lose them" drops them. Sign out everywhere asks before it revokes anything.
import test from 'node:test';
import assert from 'node:assert/strict';
import { guardUnsent, UNSENT } from './unsent.js';
import { accountAct } from './account.js';
import { createIdentity } from '../core/identity/identity.js';

const auth = () => ({ onChange: (cb) => { queueMicrotask(() => cb(null)); return () => {}; }, refresh: async () => {} });
const bus = { emit() {}, on() {} };
function writes({ pending = 0, queued = false } = {}) {       // queued: the device holds writes from earlier (offline) that are not acknowledged
  let release; const done = new Promise((r) => { release = r; }); if (!queued) release();
  return { w: { pending: () => pending, sent: () => done }, send: () => release() };
}

test('identity.unsentChanges: none, writes in flight this visit, or an old offline queue that does not empty in time', async () => {
  assert.equal(await createIdentity({ auth: auth(), functions: {}, store: {}, bus }).unsentChanges(20), false, 'no writes port (dev): never unsent');
  assert.equal(await createIdentity({ auth: auth(), functions: {}, store: {}, bus, writes: writes().w }).unsentChanges(20), false);
  assert.equal(await createIdentity({ auth: auth(), functions: {}, store: {}, bus, writes: writes({ pending: 2 }).w }).unsentChanges(20), true);
  assert.equal(await createIdentity({ auth: auth(), functions: {}, store: {}, bus, writes: { pending: () => 0, sent: () => Promise.reject(new Error('terminated')) } }).unsentChanges(20), true, 'a failed check counts as unsent');
  assert.equal(await createIdentity({ auth: auth(), functions: {}, store: {}, bus, writes: { pending: () => 0, sent: () => { throw new Error('sync throw'); } } }).unsentChanges(20), true);
  const q = writes({ queued: true }); const id = createIdentity({ auth: auth(), functions: {}, store: {}, bus, writes: q.w });
  assert.equal(await id.unsentChanges(20), true); let sent = false; const w = id.waitUntilSent().then(() => { sent = true; });
  await new Promise((r) => setTimeout(r, 10)); assert.equal(sent, false, 'waits'); q.send(); await w; assert.equal(sent, true); assert.equal(await id.unsentChanges(20), false);
});

test('guardUnsent: nothing unsent goes on at once; wait (also Escape) sends first; "lose them" is the only drop', async () => {
  const asked = []; const notes = [];
  const id = (unsent, sentAfter = 0) => { const o = { unsent, unsentChanges: async () => o.unsent, waitUntilSent: () => new Promise((r) => setTimeout(() => { o.unsent = false; r(); }, sentAfter)) }; return o; };
  assert.equal(await guardUnsent({ identity: id(false), ask: async (d) => { asked.push(d); return true; } }), 'none'); assert.equal(asked.length, 0);
  const t0 = Date.now(); assert.equal(await guardUnsent({ identity: id(true, 30), ask: async (d) => { asked.push(d); return false; }, note: (m) => notes.push(m) }), 'waited');
  assert.ok(Date.now() - t0 >= 25, 'the sign-out waited for the changes');
  assert.deepEqual(asked[0], { title: 'Changes not sent yet', body: 'You have changes that haven’t synced. Stay signed in until they’re sent?', confirm: 'Sign out and lose them', cancel: 'Yes, wait', danger: true });
  assert.deepEqual(notes, [UNSENT.sending()]);
  assert.equal(await guardUnsent({ identity: id(true, 10_000), ask: async () => true }), 'dropped', 'drop does not wait');
  // a check that fails asks (fail closed); choosing to lose them still signs out
  const failing = []; assert.equal(await guardUnsent({ identity: { unsentChanges: async () => { throw new Error('x'); } }, ask: async (d) => { failing.push(d.title); return true; } }), 'dropped'); assert.deepEqual(failing, ['Changes not sent yet']);
  // changes made while it waited: asked again before the sign-out goes on
  let n = 0; const busy = { unsentChanges: async () => n < 2, waitUntilSent: async () => { n++; } }; const asks = [];
  assert.equal(await guardUnsent({ identity: busy, ask: async (d) => { asks.push(d.title); return false; }, note: () => {} }), 'waited'); assert.equal(asks.length, 2, 'asked again after the first wait'); assert.equal(n, 2);
});
