// Give the main thread back so a tap or a scroll is not stuck behind our work (S rule: no task over 50 ms). scheduler.yield() where it exists, else a macrotask.
export const yieldToMain = () => (globalThis.scheduler && typeof globalThis.scheduler.yield === 'function' ? globalThis.scheduler.yield() : new Promise((r) => setTimeout(r, 0)));
// Run `items` through `fn` one by one, yielding when a slice has taken longer than `budget` ms (default 12): long lists never make one long task.
export async function inSlices(items, fn, { budget = 12, now = () => performance.now() } = {}) {
  let t0 = now(); for (const it of items) { await fn(it); if (now() - t0 > budget) { await yieldToMain(); t0 = now(); } }
}
// Run `fn` when the main thread is idle (requestIdleCallback; a timer where it does not exist), at the latest after `timeout` ms. Returns a promise of fn's result.
export const idle = (fn, timeout = 1500) => new Promise((ok, no) => { const run = () => { try { ok(fn()); } catch (e) { no(e); } }; if (typeof globalThis.requestIdleCallback === 'function') globalThis.requestIdleCallback(run, { timeout }); else setTimeout(run, 50); });
// Wait for the next frame to be painted, then continue in a new task: each widget lands in its own frame (scheduler.yield() resumes at once, so fills would batch into one long frame).
export const yieldFrame = () => new Promise((r) => { if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => setTimeout(r, 0)); else setTimeout(r, 0); });
