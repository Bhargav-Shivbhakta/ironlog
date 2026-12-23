// A screen's reads that the cache answers are all microtasks: a widget working through dozens of them is ONE task (80 ms and more on a slowed phone).
// Every read passes here; once this task has run for `budget` ms the next one starts a new task, so a tap or a scroll gets in between.
export function createSlicer({ budget = 24, now = () => performance.now(), next = nextTask } = {}) {
  let since = 0, waiting = null;
  return () => {
    if (waiting) return waiting;
    if (!since) { since = now(); next(() => { since = 0; }); return null; }       // the marker runs when this task ends by itself
    if (now() - since < budget) return null;
    return (waiting = new Promise((ok) => next(() => { waiting = null; since = 0; ok(); })));
  };
}
// a MessageChannel turn: setTimeout(0) is held to 4 ms once nested
function nextTask(fn) {
  if (typeof MessageChannel !== 'function' || typeof process !== 'undefined') return void setTimeout(fn, 0);
  const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); fn(); }; c.port2.postMessage(0);
}
