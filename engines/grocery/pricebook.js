// The price book (Must #3, #13): what each product cost, last / average / cheapest store, from the person's own ticked lines.
// A bought line is {productId, store, purchasedQty, actualPrice ?? unitPrice, boughtAt (date)}. Never scraped, never a feed.
import { round } from './units.js';
import { itemStore } from './lines.js';

const paid = (x) => x.actualPrice ?? x.unitPrice ?? 0;
// lines: every line the person has bought (any week). Returns {productId: {last, lastDate, avg, n, stores: {store: {avg, n}}, cheapest}}
export function priceBook(lines, products) {
  const book = {};
  for (const x of lines.filter((l) => l.productId && (l.purchasedQty || 0) > 0 && paid(l) > 0).sort((a, b) => String(a.boughtAt || '').localeCompare(String(b.boughtAt || '')))) {
    const b = (book[x.productId] = book[x.productId] || { last: 0, lastDate: null, sum: 0, n: 0, stores: {} }), st = itemStore(x, products), s = (b.stores[st] = b.stores[st] || { sum: 0, n: 0 });
    b.last = paid(x); b.lastDate = x.boughtAt || null; b.sum += paid(x); b.n++; s.sum += paid(x); s.n++;
  }
  for (const b of Object.values(book)) {
    b.avg = round(b.sum / b.n, 2);
    for (const s of Object.values(b.stores)) s.avg = round(s.sum / s.n, 2);
    const names = Object.keys(b.stores); b.cheapest = names.length > 1 ? names.sort((a, c) => b.stores[a].avg - b.stores[c].avg)[0] : null;
    delete b.sum; for (const s of Object.values(b.stores)) delete s.sum;
  }
  return book;
}
// "Cheaper at the market": only when another store is cheaper by at least 5% and by at least `minSave` per package, on 2+ buys at each
export function cheaperElsewhere(book, productId, store, { minPct = 0.05, minSave = 0.2 } = {}) {
  const b = book[productId]; if (!b || !b.cheapest || b.cheapest === store || !b.stores[store] || b.stores[store].n < 2 || b.stores[b.cheapest].n < 2) return null;
  const here = b.stores[store].avg, there = b.stores[b.cheapest].avg, save = round(here - there, 2);
  return save >= minSave && save / here >= minPct ? { store: b.cheapest, save } : null;
}
// the price a tick fills in: the last price paid, else the catalogue price
export const prefillPrice = (book, product) => (book[product && product.id] && book[product.id].last) || (product && product.price) || 0;
