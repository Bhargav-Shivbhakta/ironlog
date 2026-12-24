// The timeline's maths (S-03, S-07): lanes for overlapping items, drag to move and resize with a 5-minute snap, the overlap warning, the nearest free time,
// and the time-chip fallback for people who do not drag. Pure numbers (minutes); the screen draws them and passes the pointer's change in minutes.
import { STEP, snap } from './clock.js';

export const MIN_LEN = 5;
// items [{id, start, end}] -> same items with {lane, lanes}: side-by-side columns for items that overlap (a cluster shares its width)
export function lanes(items) {
  const s = items.map((x) => ({ ...x })).sort((a, b) => a.start - b.start || b.end - a.end), out = []; let cluster = [], end = -1;
  const flush = () => { const n = Math.max(1, ...cluster.map((c) => c.lane + 1)); cluster.forEach((c) => { c.lanes = n; }); out.push(...cluster); cluster = []; };
  for (const it of s) {
    if (cluster.length && it.start >= end) { flush(); end = -1; }
    const used = new Set(cluster.filter((c) => c.end > it.start).map((c) => c.lane)); let l = 0; while (used.has(l)) l++;
    it.lane = l; cluster.push(it); end = Math.max(end, it.end);
  }
  if (cluster.length) flush();
  return out;
}
const clampDay = (s, e, lo, hi, step = STEP) => { const len = e - s; if (s < lo) return [lo, lo + len]; if (e > hi) { const a = Math.floor((hi - len) / step) * step; return [a, a + len]; } return [s, e]; };
// move the whole item by `delta` minutes
export function move(it, delta, { step = STEP, lo = 0, hi = 1440 } = {}) {
  const len = it.end - it.start, s = snap(it.start + delta, step), [a, b] = clampDay(s, s + len, lo, hi, step);
  return { start: a, end: b };
}
// drag the top or the bottom edge
export function resize(it, edge, delta, { step = STEP, lo = 0, hi = 1440, min = MIN_LEN } = {}) {
  if (edge === 'start') { const s = Math.min(snap(it.start + delta, step), it.end - min); return { start: Math.max(lo, s), end: it.end }; }
  const e = Math.max(snap(it.end + delta, step), it.start + min); return { start: it.start, end: Math.min(hi, e) };
}
// the others it would sit on top of (by name), for the warning "This overlaps with ..."; events and blocks both count, the item itself does not
export function overlapping(cand, items, selfId) {
  return items.filter((x) => x.id !== selfId && !x.ghost && cand.start < x.end && cand.end > x.start).map((x) => x.title || x.activity || x.id);
}
export const warning = (names) => (names.length ? 'This overlaps with ' + names.slice(0, 2).join(' and ') + (names.length > 2 ? ' and ' + (names.length - 2) + ' more' : '') + '.' : null);
// when a drop would overlap: the nearest start (in either direction) where it fits without overlap, on the 5-minute grid
export function nearestFree(it, items, { lo = 0, hi = 1440, step = STEP } = {}) {
  const len = it.end - it.start, others = items.filter((x) => x.id !== it.id && !x.ghost);
  const fits = (s) => s >= lo && s + len <= hi && !others.some((x) => s < x.end && s + len > x.start);
  for (let d = 0; d <= hi - lo; d += step) { if (fits(it.start + d)) return it.start + d; if (d && fits(it.start - d)) return it.start - d; }
  return null;
}
// the fallback to dragging (a time chip): the choices around the current start, in 5/15/30/60 steps, as minutes
export const chipChoices = (start, end) => { const len = end - start; return [-60, -30, -15, -5, 5, 15, 30, 60].map((d) => ({ delta: d, start: start + d, end: start + d + len })).filter((c) => c.start >= 0 && c.end <= 1440); };
// press-and-hold to lift (phones): a drag only starts after this long without scrolling (so scrolling never moves a block)
export const HOLD_MS = 350, HOLD_SLOP_PX = 8;
export const liftsOnHold = (heldMs, movedPx) => heldMs >= HOLD_MS && movedPx <= HOLD_SLOP_PX;

// Push later items back (rating gap 9): after `moved` lands on the blocks after it, each one that now overlaps slides later just enough, in a chain, until
// a gap absorbs the shift. A locked block ("Stays put"), an event or a done block stops the chain: -> {pushes:[{id, title, from:{start,end}, to:{start,end}}], blockedBy}
export function ripple(moved, items, { hi = 1440 } = {}) {
  const later = (items || []).filter((x) => x.id !== moved.id && !x.ghost && x.type !== 'travel' && x.type !== 'source' && x.end > moved.start && x.start >= moved.start).sort((a, b) => a.start - b.start || a.end - b.end);
  const pushes = []; let end = moved.end;
  for (const b of later) {
    if (b.start >= end) break;
    if (b.type !== 'block' || b.fixed || b.locked || b.done || b.movable === false) return { pushes, blockedBy: b.title || b.id };
    const shift = end - b.start, to = { start: b.start + shift, end: b.end + shift };
    if (to.end > hi) return { pushes, blockedBy: 'the end of the day' };
    pushes.push({ id: b.id, title: b.title, from: { start: b.start, end: b.end }, to }); end = to.end;
  }
  return { pushes, blockedBy: null };
}
