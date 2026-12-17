// Batch rules (DATA-MODEL §3.5, architecture 07 §7.5). Firestore allows 20 rule lookups per batch.
// Each unit says how many lookups it costs: own record 0, household record 1, a pantry pair 2,
// a partner record plus its history entry 11 and always alone.
export const MAX_OWN = 100;       // our cap on documents per batch when no lookups are needed
export const MAX_LOOKUPS = 20;

// units: [{lookups, docs, alone?}] in order -> array of batches (arrays of units), order kept.
export function splitBatches(units) {
  const out = []; let cur = []; let lookups = 0; let docs = 0;
  const close = () => { if (cur.length) out.push(cur); cur = []; lookups = 0; docs = 0; };
  for (const u of units) {
    if (u.alone) { close(); out.push([u]); continue; }
    const d = u.docs ?? 1;
    if (cur.length && (lookups + u.lookups > MAX_LOOKUPS || docs + d > MAX_OWN)) close();
    cur.push(u); lookups += u.lookups; docs += d;
  }
  close();
  return out;
}
