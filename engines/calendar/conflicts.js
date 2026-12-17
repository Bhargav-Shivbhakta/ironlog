// Clashes (live findScheduleConflicts + the widget's freeFrom). Items are {id, title, start, end} in minutes of one day.
// A clash is a real overlap; an item with no end lasts 45 minutes (as the live app); a deadline on a busy day is a softer warning.
export const DEFAULT_LEN = 45;
// live findScheduleConflicts, over already-expanded items of the day: {id, title, time:'HH:MM', endTime?} and routine blocks {start, end, activity}
export function clashes(startT, endT, { items = [], blocks = [], excludeId = null, toMin }) {
  if (!startT) return [];
  const start = toMin(startT), end = endT && toMin(endT) > start ? toMin(endT) : start + DEFAULT_LEN, out = [];
  for (const it of items) { if (it.id === excludeId || !it.time) continue; const a = toMin(it.time), b = it.endTime && toMin(it.endTime) > a ? toMin(it.endTime) : a + DEFAULT_LEN; if (start < b && end > a) out.push(it.title); }
  for (const bl of blocks) { if (!bl.start || !bl.end) continue; const a = toMin(bl.start), b = toMin(bl.end); if (start < b && end > a) out.push(bl.activity || bl.title || bl.name); }
  return [...new Set(out)];
}
// minute ranges: the first start at or after `from` (rounded up to 15) where `len` minutes are free; null when none before 24:00
export function freeFrom(from, len, busy) {
  let s = from;
  for (let k = 0; k < 60; k++) { const hit = busy.filter((b) => s < b.end && s + len > b.start); if (!hit.length) return s + len <= 1440 ? s : null; s = Math.ceil(Math.max(...hit.map((b) => b.end)) / 15) * 15; }
  return null;
}
// a deadline (bill, task, renewal) on a day that already holds `limit` or more timed items
export const heavyDay = (n, limit = 5) => n >= limit;
