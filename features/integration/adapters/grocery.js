// What Grocery provides (contract.js PROVIDES.grocery): the list, the pantry, allergen tags, the trip, and what Diet reads as stock.
import { remaining, itemName } from '../../../engines/grocery/lines.js';

export function createGroceryAdapter(h) {
  const G = () => h.engine('grocery');
  const week = async () => (await (await G()).settings()).activeWeek;
  const norm = (s) => String(s || '').trim().toLowerCase();
  const api = {
    // the stock as Diet reads and writes it (the live `{products, inventory, ...}` shape; what Diet writes back becomes stock moves)
    async dietInventory() { return (await G()).dietInventory(); },
    async listed() { const g = await G(), w = await week(), p = await g.products(); return (await g.linesOf(w)).filter((x) => remaining(x) > 0).map((x) => itemName(x, p)); },
    // add lines by name (Diet's AUT-031/033 "add to list"): matched to a product by name, else a loose item. token = the line ids, to take them off again
    async addLines(lines) {
      const g = await G(), p = await g.products(), ids = [];
      for (const l of lines) { const prod = p.find((x) => norm(x.name) === norm(l.name) || (l.productId && x.id === l.productId)); const r = await g.addLine(prod ? { productId: prod.id, qty: l.qty || 1 } : { name: l.name, qty: l.qty || 1 }); if (r && r.line) ids.push(r.line.id); }
      return ids;
    },
    async removeLines(token) { const g = await G(); for (const id of token || []) await g.removeLine(id); },
    // one line for another app (Skin sends a bottle that ran low and learns when it was bought): add by name -> a token; remove(token); line(id) -> what was bought
    async add({ name, qty = 1 }) { const ids = await api.addLines([{ name, qty }]); return ids[0] == null ? null : ids[0]; },
    // the person already bought these (a Notes list): into the pantry -> {count, undo}
    async stockIn(lines) { return (await G()).stockIn(lines); },
    async remove(token) { if (token != null) await api.removeLines([token]); },
    async line(id) { const g = await G(), l = await g.store.get({ kind: 'shopLines', id, owner: null }).catch(() => null); if (!l || l.deleted) return null; const p = await g.products(); return { name: itemName({ id, ...l }, p), qty: Math.max(1, l.bought || l.qty || 1), date: h.today(), key: id }; },
    // the meal plan builds the list: needs [{productId, name, qty, unit}] -> rows to add (stock and what is already listed taken off); apply returns {undo}
    async fromPlan(needs) { return (await G()).fromPlan(needs); },
    async addPlan(rows) { const r = await (await G()).addPlan(rows); return { count: rows.length, undo: r.undo, msg: r.msg }; },
    async pantry() { return (await G()).pantryMap(); },
    async pantryNames(ids) { const p = await (await G()).products(); return (ids || []).map((id) => (p.find((x) => x.id === id) || {}).name).filter(Boolean); },
    async products() { return (await G()).products(); },
    // allergen tags on a product (the household's pantry); Diet reads them through its `groceryProductId` link
    async tagAllergens(productId, { allergens, mayContain, source = 'label' }) {
      const g = await G(), prev = await g.product(productId); if (!prev) return { ok: false };
      const put = (d) => g.store.create('products', d, { id: productId }), old = { allergens: prev.allergens || [], mayContain: prev.mayContain || [], allergenSource: prev.allergenSource || null };
      await put({ allergens: allergens || old.allergens, mayContain: mayContain || old.mayContain, allergenSource: source }); g.emit('product.saved', { productId });
      return { ok: true, undo: async () => { await put(old); g.emit('product.saved', { productId }); } };
    },
    async taggedProducts() { return (await (await G()).products()).map((p) => ({ id: p.id, name: p.name, allergens: p.allergens || [], mayContain: p.mayContain || [], source: p.allergenSource || null })); },
    // the week's planned cost (Budget's food limit counts it)
    async plannedCost() { const g = await G(), w = await week(), p = await g.products(); return Math.round((await g.linesOf(w)).reduce((s, x) => s + remaining(x) * ((p.find((q) => q.id === x.productId) || {}).price || x.price || 0), 0) * 100) / 100; },
    async trip() { const g = await G(), w = await week(), p = await g.products(), by = {}; for (const x of await g.linesOf(w)) { if (remaining(x) <= 0) continue; const pr = p.find((q) => q.id === x.productId), st = (pr && pr.store) || x.store || 'Other'; (by[st] = by[st] || []).push(itemName(x, p)); } return { id: 'trip:' + w, week: w, stores: Object.entries(by).map(([name, items]) => ({ name, items })), done: false }; },
    async lowStock() { return (await G()).lowStock(); },
    async addLow() { const r = await (await G()).addLow(); return { undo: r && r.undo }; },
    async finishTrip() { const g = await G(), w = await week(); return g.finishTrip(w); },
  };
  return api;
}
