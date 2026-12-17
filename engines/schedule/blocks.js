// A day's blocks: weekday names, the old saved formats, alternating-week variants, validation, progress, the block you are in.
// Ported from apps/schedule.html: migrateOldTemplateFormat, weekParity, resolveDayBlocks, currentBlockIndex, routineProgress, overlapWithPrev, the editor's save checks.
// General, not personal: the live app swapped one person's Saturday between two versions by a fixed date. Here any weekday of any routine can carry
// `variants {ref, every, alts[]}`: weeks counted from a date the person picks, every 2 (A/B), 3 or 4 weeks. The base blocks are week 0.
import { daysBetween, weekday } from '../time/civil.js';
import { toMin, sortKey, DAY_TURN } from './clock.js';

export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const WEEK_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const dayName = (dateKey) => DAY_NAMES[weekday(dateKey)];

// the oldest saved shape had five keys (MonWed, TueThu, Fri, Sat, Sun); live migrateOldTemplateFormat
export function migrateOld(loaded) {
  if (!loaded) return loaded;
  if (loaded.MonWed || loaded.TueThu || loaded.Fri || loaded.Sat || loaded.Sun) {
    return { Monday: loaded.MonWed || [], Wednesday: loaded.MonWed || [], Tuesday: loaded.TueThu || [], Thursday: loaded.TueThu || [], Friday: loaded.Fri || [], Saturday: loaded.Sat || [], Sunday: loaded.Sun || [] };
  }
  return loaded;
}

// weeks since `ref` (a date key), 0-based; floor so a date before the reference still alternates cleanly (live weekParity: ref 2026-01-03, every 2)
export const weekIndex = (ref, dateKey, every = 2) => ((Math.floor(daysBetween(ref, dateKey) / 7) % every) + every) % every;
export const parity = (dateKey, ref = '2026-01-03') => weekIndex(ref, dateKey, 2);
// day = {blocks, variants?: {ref, every?, alts: [blocks, ...]}}; a block list for that date
export function resolveDay(day, dateKey) {
  if (!day) return [];
  const v = day.variants;
  if (!v || !Array.isArray(v.alts) || !v.ref) return day.blocks || [];
  const i = weekIndex(v.ref, dateKey, v.every || v.alts.length + 1);
  return i === 0 ? day.blocks || [] : v.alts[i - 1] || day.blocks || [];
}

// sorted for display and for the "block you are in": a block before 04:30 belongs to the end of the routine day
export const sorted = (blocks) => blocks.map((b, o) => ({ b, o })).sort((x, y) => (sortKey(x.b) - sortKey(y.b)) || (x.o - y.o)).map((x) => x.b);
// live currentBlockIndex: the last block that has started; nowMin is minutes in the routine day (before 04:30 add 1440)
export function currentIndex(blocks, nowMin) {
  let idx = -1;
  blocks.forEach((b, i) => { if (toMin(b.start) <= nowMin) idx = i; });
  return idx;
}
// live overlapWithPrev (the editor row warning)
export function overlapWithPrev(blocks, i) {
  if (i === 0) return false;
  const a = blocks[i - 1], b = blocks[i];
  if (!a.end || !b.start) return false;
  const aEnd = toMin(a.end) < toMin(a.start) ? 1440 : toMin(a.end);
  return toMin(b.start) < aEnd && toMin(b.start) >= toMin(a.start);
}
// every overlap in a day: [[i, j], ...] with i before j (an overnight block ends at 1440 for this check, as above)
export function overlapsIn(blocks) {
  const r = blocks.map((b) => { const s = toMin(b.start), e = toMin(b.end); return { s, e: e > s ? e : 1440 }; }), out = [];
  for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) if (r[i].s < r[j].e && r[i].e > r[j].s) out.push([i, j]);
  return out;
}
// the editor's Save checks: every named block needs a start and a different end. Returns {day, index, message} or null (live save()).
export function validateWeek(week, order = WEEK_ORDER) {
  for (const day of order) {
    const bl = week[day] || [];
    for (let i = 0; i < bl.length; i++) {
      const b = bl[i];
      if (!(b.activity || '').trim()) continue;
      if (!b.start || !b.end || b.start === b.end) return { day, index: i, message: day + ': \u201c' + b.activity.trim() + '\u201d needs a start and a different end time.' };
    }
  }
  return null;
}
// the editor's Save: drop blank names, trim, sort by routine time keeping the typed order for equal starts; returns the new list and where each old index went
export function normaliseDay(draft) {
  const kept = draft.map((b, i) => ({ b, i })).filter((x) => (x.b.activity || '').trim())
    .map((x, order) => ({ ...x, order })).sort((x, y) => (sortKey(x.b) - sortKey(y.b)) || (x.order - y.order));
  const map = {};
  return { blocks: kept.map((x, ni) => { map[x.i] = ni; return { ...x.b, activity: x.b.activity.trim() }; }), map };
}
// progress of a day: done = ids ticked (a Set). Live routineProgress counted ticks by position; ids replace positions.
export function progress(blocks, done) { return { done: blocks.filter((b) => done.has(b.id)).length, total: blocks.length }; }
export const progressByIndex = (blocks, ticked) => ({ done: blocks.filter((_, i) => ticked(i)).length, total: blocks.length });

// ids: a block keeps its id for life; a new one is made from the time and name so two devices that add the same block make the same id
const slug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'block';
export function blockId(b, taken = new Set()) {
  const base = 'b-' + String(b.start || '').replace(':', '') + '-' + slug(b.activity); let id = base, n = 1;
  while (taken.has(id)) id = base + '-' + ++n;
  return id;
}
export function withIds(blocks) { const taken = new Set(blocks.map((b) => b.id).filter(Boolean)); return blocks.map((b) => { if (b.id) return b; const id = blockId(b, taken); taken.add(id); return { ...b, id }; }); }
// one-time move of the old tick log ("date:index" -> true) to one blockDone record per tick (DATA-MODEL 4.4); `blocksFor(date)` returns that date's blocks as they were
export function legacyTicks(log, blocksFor) {
  const out = [], bad = [];
  for (const [k, v] of Object.entries(log || {})) {
    const m = /^(\d{4}-\d{2}-\d{2}):(\d+)$/.exec(k);
    if (!m || !v) { if (!m) bad.push(k); continue; }
    const b = (blocksFor(m[1]) || [])[+m[2]];
    if (b && b.id) out.push({ date: m[1], blockId: b.id, done: true, source: 'manual' }); else bad.push(k);
  }
  return { ticks: out, unmapped: bad };
}
export { DAY_TURN };
