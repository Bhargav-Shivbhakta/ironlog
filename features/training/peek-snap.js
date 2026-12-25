// The last first screen the full Training widget drew, kept on the device (kv training.peek, the account's own: hub-core.js accountKv) so the peek can draw today's
// widget at once from it, without the reads (model-read.js, engines/training/read.js: 400 days of workouts, the plan, progression). Only today's state is used; a
// state from another day, or of another shape, is ignored and the peek reads as before (peek-read.js). The full widget loads on idle as always and redraws from the
// store, so anything changed on another device since shows a moment later. Reads here never write.
export const SNAP_KEY = 'training.peek', SNAP_V = 1;

// the state to draw today's widget from, or null
export async function readSnap(kv, today) {
  try { const o = kv && (await kv.get(SNAP_KEY)); return o && o.v === SNAP_V && o.date === today && o.S && Array.isArray(o.S.ex) && o.S.date === today ? o.S : null; } catch { return null; }
}
// the full widget keeps its state after each draw (at most one write in `wait` ms); a past day the person opened is not kept
export function snapSaver(kv, today, wait = 400) {
  let t = 0, last = '';
  return (S) => {
    if (!kv || !S || S.past || S.date !== today()) return;
    clearTimeout(t); t = setTimeout(() => {
      let j; try { j = JSON.stringify({ v: SNAP_V, date: S.date, S }); } catch { return; }
      if (j === last) return; last = j; Promise.resolve(kv.set(SNAP_KEY, JSON.parse(j))).catch(() => {});
    }, wait);
  };
}
