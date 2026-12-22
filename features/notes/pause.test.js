// Fail 1 of the 2026-12-21 review: pause() shared one MessageChannel, so a second call replaced the first one's handler and the first promise never resolved (no toast, no Undo, sheets not redrawn).
// A stand-in channel delivers messages on the next turn, so the old code fails here without hanging the test run.
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.MessageChannel = class { constructor() { const port1 = { onmessage: null, close() {} }; this.port1 = port1; this.port2 = { postMessage: () => setImmediate(() => port1.onmessage && port1.onmessage({})) }; } };
const { pause } = await import('./widget.js');

test('overlapping pause() calls all resolve', async () => {
  let done = 0; const all = [pause(), pause(), pause()].map((p) => p.then(() => { done++; }));
  await Promise.race([Promise.all(all), new Promise((r) => setTimeout(r, 300))]);
  assert.equal(done, 3, 'only ' + done + ' of 3 resolved');
});
