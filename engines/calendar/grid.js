// The hour grid for Day and Week: where a block sits, side by side when events overlap, 5-minute snapping, the now-line, and what a drag or an edge-resize means.
// Pure maths: no page, no store. Times are minutes from midnight.
export const STEP = 5, MIN_LEN = 5, DAY = 1440;
export const snap = (m, step = STEP) => Math.round(m / step) * step;
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
// the hours a grid shows: the working window, widened so every timed item is inside it
export function hoursFor(items, win = { from: '08:00', to: '21:00' }) {
  const tm = (s) => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '')); return m ? +m[1] * 60 + +m[2] : null; };
  let a = tm(win.from) ?? 480, b = tm(win.to) ?? 1260;
  for (const i of items) if (i.t != null) { a = Math.min(a, i.t); b = Math.max(b, Math.min(DAY, i.t + (i.dur || 30))); }
  a = Math.floor(clamp(a, 0, DAY - 60) / 60) * 60; b = Math.ceil(clamp(b, a + 60, DAY) / 60) * 60;
  return { from: a, to: b };
}
// overlap layout: items that touch share a cluster; inside it each takes the first free lane. Returns [{item, top, len, lane, lanes}] (top and len in minutes)
export function layout(items, { len = 30 } = {}) {
  const xs = items.filter((i) => i.t != null).map((i) => ({ item: i, top: i.t, len: Math.min(DAY - i.t, Math.max(MIN_LEN, i.dur || len)) })).sort((a, b) => a.top - b.top || b.len - a.len);
  const out = []; let cluster = [], end = -1;
  const flush = () => { const n = cluster.reduce((m, x) => Math.max(m, x.lane + 1), 1); for (const x of cluster) { x.lanes = n; out.push(x); } cluster = []; };
  const laneEnds = [];
  for (const x of xs) {
    if (cluster.length && x.top >= end) { flush(); laneEnds.length = 0; end = -1; }
    let l = laneEnds.findIndex((e) => e <= x.top); if (l < 0) { l = laneEnds.length; laneEnds.push(0); }
    laneEnds[l] = x.top + x.len; x.lane = l; cluster.push(x); end = Math.max(end, x.top + x.len);
  }
  if (cluster.length) flush();
  return out;
}
// the now-line: minutes into the grid, or null when it is outside it or the day is not today
export const nowAt = (nowMin, hrs, isToday) => (isToday && nowMin >= hrs.from && nowMin <= hrs.to ? nowMin : null);
// a pointer position (px from the grid top) to snapped minutes
export const minuteAt = (px, pxPerHour, hrs) => clamp(snap(hrs.from + (px / pxPerHour) * 60), 0, DAY - MIN_LEN);
// dragging a block: its start follows the pointer, length stays; keeps the block inside the day
export const dragTo = (it, newStart) => { const len = Math.max(MIN_LEN, it.dur || 30), t = clamp(snap(newStart), 0, DAY - len); return { time: t, minutes: len }; };
// dragging the bottom edge: the end follows the pointer; never shorter than one step, never past midnight
export const resizeTo = (it, newEnd) => { const e = clamp(snap(newEnd), it.t + MIN_LEN, DAY); return { minutes: e - it.t }; };
// keys: Alt+Up/Down moves 5 minutes (Alt+Shift: an hour), Shift+Up/Down changes the length 5 minutes
export const keyMove = (it, dir, big) => dragTo(it, it.t + dir * (big ? 60 : STEP));
export const keyResize = (it, dir) => resizeTo(it, it.t + (it.dur || 30) + dir * STEP);
export const label = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
