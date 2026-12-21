// Draws every sheet from the model once (used by the tests): returns the names that drew without throwing and without "undefined" or "NaN" in the HTML.
import * as A from './sheets-a.js';
import * as B from './sheets-b.js';
import * as PC from './sheets-c.js';
export async function sheetsSmoke(m, X = {}) {
  const D = m.D, id = D.items[0] && D.items[0].id, ok = [], all = { list: A.listSheet, item: A.itemSheet, add: A.addSheet, pantry: A.pantrySheet, finish: A.finishSheet, scan: B.scanSheet, receipt: B.receiptSheet, ai: B.aiSheet, prices: B.pricesSheet, more: B.moreSheet, settings: B.settingsSheet, history: B.historySheet, insights: B.insightsSheet, starter: B.starterSheet, helper: B.helperSheet, subs: B.subsSheet, offers: B.offersSheet, photo: B.photoSheet, products: PC.productsSheet, product: PC.productSheet, cook: B.cookSheet, weight: B.weightSheet };
  for (const [n, f] of Object.entries(all)) { const c = f(m, { id, pid: (D.products[0] || {}).id, cards: [], hist: [], book: {}, choices: {}, ...X }); const h = (c.t || '') + c.b + (c.f || ''); if (/undefined|NaN|\[object/.test(h)) throw new Error(n + ' draws undefined'); ok.push(n); }
  return ok;
}
