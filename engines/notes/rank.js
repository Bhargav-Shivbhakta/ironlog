// Order without rewriting a list: every item has a number `order`; moving or adding items gives ONLY those items a number between their new neighbours, so a move is one record write.
// Items on the longest run that kept its relative order are the anchors and are never touched.
export const STEP = 1024;
export const byOrder = (a, b) => (a.order || 0) - (b.order || 0) || (a.id < b.id ? -1 : 1);
export const sorted = (items) => items.slice().sort(byOrder);
export const after = (items) => (items.length ? Math.max(...items.map((i) => i.order || 0)) + STEP : STEP);
// longest increasing run of old positions (new items are -1 and never anchors): the set of indexes in `seq` that keep their place
function lis(seq) {
  const tails = [], idx = [], prev = new Array(seq.length).fill(-1);
  seq.forEach((v, i) => { if (v < 0) return; let lo = 0, hi = tails.length; while (lo < hi) { const m = (lo + hi) >> 1; if (tails[m] < v) lo = m + 1; else hi = m; } tails[lo] = v; idx[lo] = i; prev[i] = lo ? idx[lo - 1] : -1; });
  const keep = new Set(); let k = idx[tails.length - 1]; while (k != null && k >= 0) { keep.add(k); k = prev[k]; } return keep;
}
// oldItems: the items as stored (with `order`); next: the wanted order (existing ids and new ones). -> {items: next with `order`, changed: [{id, order}] for items that need a write}
export function place(oldItems, next) {
  const pos = new Map(sorted(oldItems).map((x, i) => [x.id, i])), had = new Map(oldItems.map((x) => [x.id, x.order || 0])), keep = lis(next.map((x) => (pos.has(x.id) ? pos.get(x.id) : -1)));
  const out = next.map((x, i) => ({ ...x, order: keep.has(i) ? had.get(x.id) : null })); let tight = false;
  for (let i = 0; i < out.length;) {
    if (out[i].order != null) { i++; continue; } let j = i; while (j < out.length && out[j].order == null) j++;
    const lo = i > 0 ? out[i - 1].order : null, hi = j < out.length ? out[j].order : null, n = j - i; if (lo != null && hi != null && (hi - lo) / (n + 1) < 1e-6) tight = true;
    for (let k = 0; k < n; k++) out[i + k].order = lo == null && hi == null ? (k + 1) * STEP : hi == null ? lo + (k + 1) * STEP : lo == null ? hi - (n - k) * STEP : lo + ((hi - lo) * (k + 1)) / (n + 1);
    i = j;
  }
  if (tight) out.forEach((x, i) => { x.order = (i + 1) * STEP; });                       // a gap ran out: number the whole list again (rare)
  return { items: out, changed: out.filter((x) => !had.has(x.id) || had.get(x.id) !== x.order).map((x) => ({ id: x.id, order: x.order })) };
}
export const patches = (oldItems, next) => place(oldItems, next).changed.filter((p) => oldItems.some((o) => o.id === p.id));
