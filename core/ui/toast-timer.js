// The toast's clock: 7 s with an action, 4 s without, pauses while held (pointer, focus, touch), never gives less than MIN_RESUME_MS back.
// Pure: the clock is injected, so tests need no browser.
export const TOAST_MS = 7000;        // with an action (Undo, Retry)
export const TOAST_PLAIN_MS = 4000;  // message only (components-surfaces.md)
export const MIN_RESUME_MS = 1500;

export function createTimer({ onExpire, duration = TOAST_MS, setTimeout: st = globalThis.setTimeout, clearTimeout: ct = globalThis.clearTimeout, now = Date.now }) {
  let id = null, left = duration, began = 0, done = true;
  const holds = new Set();
  const arm = () => { began = now(); id = st(() => { id = null; if (!done) { done = true; onExpire(); } }, left); };
  const disarm = () => { if (id != null) { ct(id); id = null; } };
  return {
    start() { disarm(); holds.clear(); left = duration; done = false; arm(); },
    pause(who = 'hold') {
      if (done) return;
      const was = holds.size; holds.add(who);
      if (!was) { disarm(); left = Math.max(MIN_RESUME_MS, left - (now() - began)); }
    },
    resume(who = 'hold') {
      if (done || !holds.delete(who)) return;
      if (!holds.size) arm();
    },
    cancel() { disarm(); done = true; holds.clear(); },
    get remaining() { return left; },
    get running() { return id != null; },
  };
}
