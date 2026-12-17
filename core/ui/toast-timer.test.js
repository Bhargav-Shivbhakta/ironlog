import test from 'node:test';
import assert from 'node:assert/strict';
import { createTimer, TOAST_MS, TOAST_PLAIN_MS, MIN_RESUME_MS } from './toast-timer.js';

// a fake clock: setTimeout/clearTimeout/now driven by tick()
function clock() {
  let t = 0, id = 0; const q = new Map();
  return {
    now: () => t,
    setTimeout: (fn, ms) => { q.set(++id, { fn, at: t + ms }); return id; },
    clearTimeout: i => q.delete(i),
    tick(ms) { const end = t + ms; for (;;) { const nx = [...q].filter(([, x]) => x.at <= end).sort((a, b) => a[1].at - b[1].at)[0]; if (!nx) break; t = nx[1].at; q.delete(nx[0]); nx[1].fn(); } t = end; },
    pending: () => q.size,
  };
}

test('standard toast lasts 7 s', () => {
  assert.equal(TOAST_MS, 7000);
  const c = clock(); let gone = 0; const tm = createTimer({ onExpire: () => gone++, ...c });
  tm.start(); c.tick(6999); assert.equal(gone, 0); c.tick(1); assert.equal(gone, 1);
});
test('pause stops the clock, resume gives back at least the minimum', () => {
  const c = clock(); let gone = 0; const tm = createTimer({ onExpire: () => gone++, ...c });
  tm.start(); c.tick(2000); tm.pause(); c.tick(60000); assert.equal(gone, 0, 'paused toast never expires');
  tm.resume(); c.tick(4999); assert.equal(gone, 0); c.tick(1); assert.equal(gone, 1, 'remaining 5000 ms');
});
test('resume late in the life still leaves MIN_RESUME_MS to reach Undo', () => {
  const c = clock(); let gone = 0; const tm = createTimer({ onExpire: () => gone++, ...c });
  tm.start(); c.tick(6800); tm.pause(); tm.resume(); c.tick(MIN_RESUME_MS - 1); assert.equal(gone, 0); c.tick(1); assert.equal(gone, 1);
});
test('several holds (pointer and focus) need all to be released', () => {
  const c = clock(); let gone = 0; const tm = createTimer({ onExpire: () => gone++, ...c });
  tm.start(); tm.pause('pointer'); tm.pause('focus'); tm.resume('pointer'); c.tick(20000); assert.equal(gone, 0);
  tm.resume('focus'); c.tick(7000); assert.equal(gone, 1);
});
test('cancel clears the timer; start again restarts the full time', () => {
  const c = clock(); let gone = 0; const tm = createTimer({ onExpire: () => gone++, ...c });
  tm.start(); c.tick(3000); tm.cancel(); assert.equal(c.pending(), 0); c.tick(10000); assert.equal(gone, 0);
  tm.start(); c.tick(6999); assert.equal(gone, 0); c.tick(1); assert.equal(gone, 1);
});
test('expire fires once only', () => {
  const c = clock(); let gone = 0; const tm = createTimer({ onExpire: () => gone++, ...c });
  tm.start(); c.tick(7000); tm.resume(); tm.pause(); tm.resume(); c.tick(20000); assert.equal(gone, 1);
});
test('a message-only toast lasts 4 s (custom duration)', () => {
  assert.equal(TOAST_PLAIN_MS, 4000);
  const c = clock(); let gone = 0; const tm = createTimer({ onExpire: () => gone++, duration: TOAST_PLAIN_MS, ...c });
  tm.start(); c.tick(3999); assert.equal(gone, 0); c.tick(1); assert.equal(gone, 1);
});
