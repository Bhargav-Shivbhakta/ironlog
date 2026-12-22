// A double tap makes one change: the second tap of a pair (same spot, under 450 ms) on an add, tick or delete is ignored. Only pointer taps count
// (event.detail 0 is the keyboard or a replayed tap). Steppers and arrows are not guarded: tapping them fast is how they are used.
let last = null;
export function secondTap(e) {
  if (!e.detail) return false;
  const now = e.timeStamp, pair = !!last && now - last.t < 450 && Math.abs(e.clientX - last.x) < 25 && Math.abs(e.clientY - last.y) < 25;
  last = { t: now, x: e.clientX, y: e.clientY }; return pair;
}
