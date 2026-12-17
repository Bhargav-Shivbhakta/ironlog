// Retailer offers and loyalty cards. Offers come from the server adapter (services.offers); matching them to the person's products, and the card list, are done here on the device. Pure.
import { matchProduct } from './receipts.js';
import { round } from './units.js';

export const newCard = ({ id, store, number, label = '' }) => ({ id, store: String(store || '').trim().slice(0, 60), number: String(number || '').replace(/\s+/g, '').slice(0, 40), label: String(label).trim().slice(0, 40) });
export const validCard = (c) => (!c.store ? 'Type the store' : !/^[A-Za-z0-9-]{4,40}$/.test(c.number) ? 'Type the card number (4 or more letters and numbers)' : null);
// today: 'YYYY-MM-DD'. Keeps offers still running, matches each to a product (>= 60% of its words), says what it saves and whether a card is needed and held.
export function matchOffers(offers, products, cards = [], today, weekLines = []) {
  const held = new Set(cards.map((c) => c.store.toLowerCase()));
  return offers.filter((o) => (!o.to || o.to >= today) && (!o.from || o.from <= today)).map((o) => {
    const m = matchProduct(o.productName, products), p = m && m.product, save = o.was != null ? round(o.was - o.price, 2) : p && p.price > o.price ? round(p.price - o.price, 2) : 0;
    return { ...o, productId: p ? p.id : null, productName: p ? p.name : o.productName, save, onList: !!(p && weekLines.some((l) => l.productId === p.id)), card: o.cardRequired ? (held.has(o.store.toLowerCase()) ? 'held' : 'needed') : 'none' };
  }).filter((o) => o.productId && o.save > 0 && o.card !== 'needed').sort((a, b) => (b.onList - a.onList) || b.save - a.save);
}
