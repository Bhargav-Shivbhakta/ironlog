// Newest wins, per list (the live mergeLists, used when the old one-document state is read once) and per item (the new rule: each item is its own record).
export function mergeLists(remote, local) {
  const by = {}; remote.forEach((l) => { by[l.id] = l; });
  local.forEach((l) => { if (!by[l.id] || (l.u || 0) >= (by[l.id].u || 0)) by[l.id] = l; });
  return Object.keys(by).map((k) => by[k]);
}
// two copies of one record: the one with the later `updatedAt` wins, ties go to the larger writer id so every device picks the same one
export const newest = (a, b) => { const ta = Number(a.updatedAt) || 0, tb = Number(b.updatedAt) || 0; return ta !== tb ? (ta > tb ? a : b) : String(a.updatedBy || '') >= String(b.updatedBy || '') ? a : b; };
export function mergeRecords(a, b) { const by = new Map(); for (const r of [...a, ...b]) by.set(r.id, by.has(r.id) ? newest(by.get(r.id), r) : r); return [...by.values()]; }
