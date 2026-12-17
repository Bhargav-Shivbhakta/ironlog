// Product stock: each tick uses up a measured part of the product, each untick gives exactly that back (the usage ledger). Ported from the live app
// (ensureProductStateSeeded, recordProductUse, restoreProductUse, productPercent, productStatusLabel) and skin-core.js (low, setStep, productName).
export const LOW = 30, BUY_SOON = 15;                                   // percent
export const roundDose = (n) => Math.round(Number(n || 0) * 10) / 10;
// products: [{id, name, capacity}]; state = {[id]: {capacity, remaining, refills}}. A missing entry starts full; a bad number is repaired.
export function seed(state, products) {
  state = state && typeof state === 'object' ? state : {};
  for (const p of products) {
    if (!state[p.id]) state[p.id] = { capacity: p.capacity, remaining: p.capacity, refills: 0 };
    else { const s = state[p.id]; s.capacity = Number(s.capacity) || p.capacity; s.remaining = Math.max(0, Number(s.remaining) || 0); s.refills = Number(s.refills) || 0; }
  }
  return state;
}
export function use(state, ledger, key, id, weight) { const p = state[id]; if (!p || ledger[key]) return false; p.remaining = Math.max(0, p.remaining - weight); ledger[key] = { productId: id, weight }; return true; }
export function restore(state, ledger, key) { const e = ledger[key]; if (!e) return false; const p = state[e.productId]; if (p) p.remaining = Math.min(p.capacity, p.remaining + Number(e.weight || 1)); delete ledger[key]; return true; }
export const pct = (state, id) => { const p = state[id]; return p && p.capacity ? Math.max(0, Math.min(100, Math.round(p.remaining / p.capacity * 100))) : 0; };
export const statusLabel = (p) => (p <= BUY_SOON ? 'Buy soon' : p <= LOW ? 'Running low' : 'Healthy');
export const low = (state, products) => products.filter((p) => pct(state, p.id) <= LOW).map((p) => ({ id: p.id, name: p.name, pct: pct(state, p.id) }));
export const buySoon = (state, products) => low(state, products).filter((p) => p.pct <= BUY_SOON);
// tick or untick one step; returns what changed (the caller saves). step = {product?, weight?}
export function setStep(st, key, step, on) {
  const had = !!st.log[key], pid = step.product || '', w = step.weight != null ? step.weight : 1;
  if (on && !had) { st.log[key] = true; if (pid) use(st.state, st.ledger, key, pid, w); return { changed: true, stock: !!pid }; }
  if (!on && had) { delete st.log[key]; if (pid) restore(st.state, st.ledger, key); return { changed: true, stock: !!pid }; }
  return { changed: false, stock: false };
}
// the product name under a step, unless the step text already names it (the live rule: the product's first two words)
export function productName(product, stepText) {
  if (!product) return '';
  const norm = String(stepText).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ');
  const keys = product.name.split(/[\s—-]+/).slice(0, 2).map((w) => w.replace(/[^A-Za-z0-9]/g, '').toLowerCase()).filter(Boolean);
  return !keys.length || !keys.every((k) => norm.indexOf(k) !== -1) ? product.name : '';
}
// refilled: full again, one more refill, the "sent to Grocery" mark cleared
export function refill(state, id) { const p = state[id]; if (!p) return false; p.remaining = p.capacity; p.refills = (p.refills || 0) + 1; return true; }
// a Grocery purchase refills a product once per purchase line (the live syncGroceryRefills): log = [{key, name, qty, date}], sent = date it was sent
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
export function syncRefills(state, products, sentOn, purchaseLog) {
  const changed = [];
  for (const p of products) {
    const sent = sentOn[p.name]; if (!sent) continue; const ps = state[p.id]; if (!ps) continue; ps.groceryRefills = ps.groceryRefills || [];
    for (const l of purchaseLog.filter((x) => norm(x.name) === norm(p.name) && x.qty > 0 && x.date >= sent)) {
      const k = l.key + '|' + l.qty; if (ps.groceryRefills.indexOf(k) !== -1) continue;
      ps.groceryRefills.push(k); ps.groceryRefills = ps.groceryRefills.slice(-20); ps.remaining = ps.capacity; ps.refills = (ps.refills || 0) + 1;
      if (changed.indexOf(p.name) === -1) changed.push(p.name);
    }
  }
  return changed;
}
// ledger kept small: ticks older than keepDays are folded into one number per product per month (undo of old days is not offered)
export function trimLedger(ledger, today, keepDays, daysBetween) {
  const keep = {}, folded = {};
  for (const k of Object.keys(ledger)) {
    const date = k.slice(0, 10);
    if (daysBetween(date, today) <= keepDays) keep[k] = ledger[k];
    else { const m = date.slice(0, 7), e = ledger[k]; folded[m] = folded[m] || {}; folded[m][e.productId] = roundDose((folded[m][e.productId] || 0) + Number(e.weight || 1)); }
  }
  return { ledger: keep, folded };
}
// cost per use: price / uses in a full container; a refill price can differ
export const costPerUse = (price, capacity) => (price > 0 && capacity > 0 ? Math.round(price / capacity * 100) / 100 : null);
