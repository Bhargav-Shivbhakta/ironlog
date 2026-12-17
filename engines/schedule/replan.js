// Replan (S-04, AUT-050): a block whose end passed untouched gets a proposal for a new time. Pure and deterministic; it never writes and never runs by itself:
// the engine turns a proposal into a card, and a tap applies it with an Undo (docs/product/schedule-ten.md section 5, test 1).
// Order of tries for a missed block: (1) the first open window today that fits, (2) a time today that fits if later movable blocks make room (they slide later),
// (3) tomorrow: the same time if it is free, else the first open window. A block that was moved twice already, or whose kind may not move, gets no proposal.
import { toMin, hm, span } from './clock.js';

export const MAX_MOVES = 2;
const up5 = (m) => Math.ceil(m / 5) * 5;
// item: {id, start:min, end:min, movable, done}. day = {date, items[], dayStart, dayEnd}
// A missed block: not done, can move, its end is before now, and it is not an overnight block.
export function missed(items, now, moved = {}) {
  return items.filter((b) => !b.done && !b.fixed && b.movable && b.end <= now && b.end > b.start).map((b) => ({ ...b, tooMany: (moved[b.id] || 0) >= MAX_MOVES }));
}
// open windows from `from` to `to` among `busy` [{start,end}] (sorted by the caller or not)
export function windows(busy, from, to) {
  const b = busy.filter((x) => x.end > from && x.start < to).sort((x, y) => x.start - y.start), out = []; let c = from;
  for (const x of b) { if (x.start > c) out.push({ start: c, end: Math.min(x.start, to) }); c = Math.max(c, x.end); }
  if (c < to) out.push({ start: c, end: to });
  return out.filter((w) => w.end > w.start);
}
// try to place `len` minutes at or after `t0` today when the later movable blocks may slide. Returns {start, pushes:[{id, to}]} or null.
function withPush(len, t0, items, dayEnd, ignoreIds) {
  const later = items.filter((b) => !ignoreIds.has(b.id) && b.end > t0).sort((a, b) => a.start - b.start);
  for (let t = up5(t0); t + len <= dayEnd; t += 5) {
    let end = t + len, ok = true; const pushes = [];
    for (const b of later) {
      if (b.end <= t || b.start >= end) continue;               // clear of it
      if (!b.movable || b.done || b.fixed || b.start < t0) { ok = false; break; }
      const to = Math.max(b.start, end), shift = to - b.start; if (shift <= 0) continue;
      if (b.end + shift > dayEnd) { ok = false; break; }
      pushes.push({ id: b.id, to: { start: b.start + shift, end: b.end + shift } }); end = b.end + shift;   // it pushes the next one in turn
    }
    if (ok) return { start: t, pushes };
  }
  return null;
}
// plan(day, now, opts) -> {moves:[{id, kind:'move'|'tomorrow'|'push', from:{date,start,end}, to:{date,start,end}, why}], skipped:[{id, why}], applied:false}
// opts: {moved: {id: n}, tomorrow: {date, items, dayStart, dayEnd}, allowPush: true}
export function plan(day, now, opts = {}) {
  const items = day.items.map((b) => ({ ...b })), todo = missed(items, now, opts.moved).sort((a, b) => a.start - b.start), moves = [], skipped = [], taken = new Set();
  const busyNow = () => items.filter((b) => !b.done && b.end > now && !taken.has(b.id)).map((b) => ({ start: b.start, end: b.end })).concat(moves.filter((m) => m.to.date === day.date).map((m) => ({ start: m.to.start, end: m.to.end })));
  for (const m of todo) {
    if (m.tooMany) { skipped.push({ id: m.id, why: 'Moved twice already. Leave it or skip today.' }); continue; }
    const len = m.end - m.start, from = { date: day.date, start: m.start, end: m.end };
    const win = windows(busyNow(), up5(now), day.dayEnd).find((w) => w.end - up5(Math.max(w.start, now)) >= len);
    if (win) { const s = up5(Math.max(win.start, now)); moves.push({ id: m.id, kind: 'move', from, to: { date: day.date, start: s, end: s + len }, why: 'The first free time today.' }); continue; }
    const p = opts.allowPush === false ? null : withPush(len, now, items.filter((b) => !moves.some((x) => x.id === b.id)), day.dayEnd, new Set([m.id]));
    if (p) {
      moves.push({ id: m.id, kind: 'move', from, to: { date: day.date, start: p.start, end: p.start + len }, why: 'Later items slide to make room.' });
      for (const q of p.pushes) { const it = items.find((b) => b.id === q.id); moves.push({ id: q.id, kind: 'push', from: { date: day.date, start: it.start, end: it.end }, to: { date: day.date, ...q.to }, why: 'Makes room for ' + (m.title || 'the missed block') + '.' }); taken.add(q.id); }
      continue;
    }
    const tm = opts.tomorrow;
    if (!tm) { skipped.push({ id: m.id, why: 'No room left today.' }); continue; }
    const tb = tm.items.filter((b) => !b.done).map((b) => ({ start: b.start, end: b.end })), tw = windows(tb, tm.dayStart, tm.dayEnd);
    const same = tw.find((w) => w.start <= m.start && w.end >= m.start + len), any = tw.find((w) => w.end - w.start >= len);
    const s = same ? m.start : any ? any.start : null;
    if (s == null) { skipped.push({ id: m.id, why: 'No room today or tomorrow.' }); continue; }
    tm.items = tm.items.concat([{ id: m.id, start: s, end: s + len, movable: true }]);
    moves.push({ id: m.id, kind: 'tomorrow', from, to: { date: tm.date, start: s, end: s + len }, why: same ? 'Same time tomorrow.' : 'The first free time tomorrow.' });
  }
  return { moves, skipped, applied: false };
}
// the words on the card: "Gym missed. Move to 18:30?" (one block) or "2 blocks missed. Move them?"
export function cardText(res, titleOf = (id) => id) {
  const mv = res.moves.filter((m) => m.kind !== 'push');
  if (!mv.length && !res.skipped.length) return null;
  if (mv.length === 1 && !res.skipped.length) { const m = mv[0]; return { title: titleOf(m.id) + ' missed', ask: 'Move to ' + hm(m.to.start) + (m.kind === 'tomorrow' ? ' tomorrow' : '') + '?', yes: 'Move', no: 'Skip today' }; }
  if (!mv.length) return { title: res.skipped.length + (res.skipped.length === 1 ? ' block' : ' blocks') + ' missed', ask: 'There is no room to move ' + (res.skipped.length === 1 ? 'it.' : 'them.'), yes: null, no: 'Skip today' };
  return { title: mv.length + ' blocks missed', ask: 'Move them to the next free times?', yes: 'Move all', no: 'Skip today' };
}
export const spanOf = (b) => span(b);
export { toMin };
