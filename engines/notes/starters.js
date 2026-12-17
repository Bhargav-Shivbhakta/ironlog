// Starter lists and templates. The first three are the live Checklists starters word for word ("Toiletries|Toothbrush" = an item with sub-items); the rest are new.
// A template is any list saved with its shape; using one makes a fresh list with every item unticked.
import { STEP } from './rank.js';

export const STARTERS = [
  { title: 'Packing for a trip', items: ['Passport / ID', 'Phone charger', 'Toiletries|Toothbrush|Toothpaste|Skincare', 'Medications', 'Clothes|Tops|Bottoms|Underwear and socks', 'Wallet and cards', 'Headphones'] },
  { title: 'Weekly reset', items: ['Tidy the living room', 'Laundry', 'Change bed sheets', 'Meal prep', 'Plan next week', 'Take out the bins'], reset: { freq: 'weekly', weekday: 0, time: '09:00' }, remind: 'day' },
  { title: 'Moving out day', items: ['Final cleaning', 'Photograph every room', 'Return keys', 'Forward mail', 'Switch off utilities', 'Check every cupboard'] },
  { title: 'Check every cupboard', items: ['Kitchen', 'Bathroom', 'Hall', 'Bedroom'] },
  { title: 'Shopping list', items: [], shopping: true },
];
// the items of a starter or template as an ordered array with parents: [{id, t, done:false, parent, order}]
export function expand(def, mk = (i) => 'i' + i) {
  const out = [];
  (def.items || []).forEach((x) => {
    const p = String(x).split('|'), top = { id: mk(out.length), t: p[0], done: false, parent: null, order: (out.length + 1) * STEP }; out.push(top);
    p.slice(1).forEach((c) => out.push({ id: mk(out.length), t: c, done: false, parent: top.id, order: (out.length + 1) * STEP }));
  });
  return out;
}
// save a list as a template: the shape only (text and parents), nothing ticked
export const toTemplate = (items) => items.map((i) => ({ t: i.t, parent: i.parent || null, id: i.id, ...(i.section ? { section: i.section } : {}) }));
// use a template: new ids, parents re-pointed, unticked
export function fromTemplate(tpl, mk = (i) => 'i' + i) {
  const map = {}, out = tpl.map((i, k) => { const id = mk(k); map[i.id != null ? i.id : k] = id; return { id, t: i.t, done: false, parent: i.parent || null, order: (k + 1) * STEP, ...(i.section ? { section: i.section } : {}) }; });
  return out.map((i) => ({ ...i, parent: i.parent ? map[i.parent] || null : null }));
}
// the name shown under "Start from a template": "Starter · 6 items" or "Your template · 4 items"
export const describeStarter = (def, kind) => kind + ' · ' + (def.items ? expand(def).length : (def.tpl || []).length) + ' items';
