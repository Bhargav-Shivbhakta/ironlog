// What other apps call (Notes, Skin, Diet): add and remove a list line, and put a bought list straight into the pantry.
// Every call returns {…, undo}: one Undo for the whole change. Nothing here reads the whole history.
import { matchItem } from './addtext.js';
import { defaultExpiry } from './expiry.js';
import { num } from './units.js';

export function createApi(E, { Ln }) {
  const { journal, today } = E;
  const X = {};
  // grocery.line.add({name, qty, store?, category?, productId?, week?}) -> {id, msg, undo}; a name that is in the catalogue is linked to its product
  X.lineApi = {
    add: async ({ name = '', qty = 1, store, category, productId = null, week = null, source = null } = {}) => {
      const n = String(name || '').trim().slice(0, 120); if (!productId && !n) return { error: 'Give the item a name' };
      let pid = productId; if (!pid) { const hit = matchItem({ name: n, qty }, await E.products()); if (hit.product) pid = hit.product.id; }
      const r = await E.addLine({ productId: pid, name: n, qty: num(qty) || 1, store: store || 'Other', category: category || 'food', week, source });
      return r.error ? r : { id: r.line && r.line.id, msg: r.msg, canUndo: r.canUndo !== false, undo: r.undo || (async () => {}), duplicate: r.canUndo === false };
    },
    remove: async (id) => { const r = await E.removeLine(id); return r.error ? r : { id, msg: r.msg, undo: r.undo }; },
  };
  // grocery.stockIn([{name, qty, section?}]) -> {count, undo}: the person already bought these (a Notes list): they go into the pantry, new names become products
  X.stockIn = async (lines = []) => {
    const list = (Array.isArray(lines) ? lines : []).map((l) => ({ name: String((l && l.name) || '').trim().slice(0, 120), qty: num(l && l.qty) || 1 })).filter((l) => l.name).slice(0, 200);
    if (!list.length) return { count: 0, msg: 'Nothing to put away', undo: async () => {} };
    let count = 0;
    const r = await journal.group('Stock in', async () => {
      for (const l of list) {
        const products = await E.products(); let p = matchItem(l, products).product;
        if (!p) { const s = await E.saveProduct({ name: l.name, store: 'Other', purchaseUnit: 'each', purchaseQty: 1, category: 'food' }); if (s.error) continue; p = s.product; }
        await E.move({ productId: p.id, delta: l.qty * (p.purchaseQty || 1), reason: 'stockin', sourceKind: 'notes' });
        const inv = (await E.pantryMap())[p.id];
        if (!(inv && inv.expiry)) { const t = journal.tx('expiry'); await t.put('pantry', p.id, { productId: p.id, expiry: defaultExpiry(p, today()), expiryEstimated: true, lastPurchased: today() }); t.done('expiry'); }
        count++;
      }
      return { msg: count + (count === 1 ? ' item' : ' items') + ' put in the pantry', canUndo: true };
    });
    return { ...r, count };
  };
  return X;
}
