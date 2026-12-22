// E.stores: each store has its own aisle order (set by hand, else learned from the order you tick), and items are kept at a store.
import * as Aisle from './aisle.js';
import { itemStore, itemCategory, openQty } from './lines.js';

export function createStores(E) {
  const { journal } = E;
  const key = (n) => String(n || '').trim().slice(0, 60);
  const sectionsFor = (s, name) => { const own = (s.stores || []).find((x) => x.name === name), base = own && Array.isArray(own.sections) ? own.sections : Aisle.orderFor((s.aisle || {})[name]); return base.concat(Aisle.DEFAULT_SECTIONS.filter((x) => !base.includes(x))); };
  const put = async (name, patch, msg) => { const s = await E.settings(), list = (s.stores || []).filter((x) => x.name !== name), old = (s.stores || []).find((x) => x.name === name) || { name }; const t = journal.tx('store'); await t.put('settings', 'grocery', { stores: list.concat({ ...old, ...patch }) }); return t.done(msg); };
  const S = {
    order: async (name) => sectionsFor(await E.settings(), name),
    list: async () => { const s = await E.settings(), products = await E.products(), count = {};
      for (const p of products) count[p.store || 'Other'] = (count[p.store || 'Other'] || 0) + 1;
      const names = [...new Set((s.stores || []).filter((x) => !x.gone).map((x) => x.name).concat(Object.keys(count)))];
      return names.map((name) => ({ name, sections: sectionsFor(s, name), custom: !!((s.stores || []).find((x) => x.name === name) || {}).sections, count: count[name] || 0 })); },
    add: async (name) => { name = key(name); if (!name) return { error: 'Give the store a name' }; if ((await S.list()).some((x) => x.name.toLowerCase() === name.toLowerCase())) return { error: 'You have that store already' }; return put(name, { gone: false }, name + ' added'); },
    setOrder: async (name, sections) => put(name, { sections: sections.filter((x, i) => sections.indexOf(x) === i), gone: false }, 'Aisle order saved'),
    move: async (name, section, d) => { const o = await S.order(name), i = o.indexOf(section), j = i + d; if (i < 0 || j < 0 || j >= o.length) return { error: 'It is at the end already' }; o.splice(i, 1); o.splice(j, 0, section); return S.setOrder(name, o); },
    reset: async (name) => put(name, { sections: null }, 'Aisle order learned again'),
    rename: async (from, to, msg) => {
      to = key(to); if (!to || to === from) return { error: 'Give the store a new name' };
      const s = await E.settings(), t = journal.tx('rename store'), old = (s.stores || []).find((x) => x.name === from) || {};
      for (const p of (await E.products()).filter((x) => x.store === from)) await t.put('products', p.id, { store: to });
      for (const x of await E.allLines()) if (x.store === from || x.atStore === from) await t.put('shopLines', x.id, { ...(x.store === from ? { store: to } : {}), ...(x.atStore === from ? { atStore: to } : {}) });
      const stores = (s.stores || []).filter((x) => x.name !== from && x.name !== to); if (to !== 'Other') stores.push({ ...old, name: to, gone: false });
      await t.put('settings', 'grocery', { stores, ...((s.aisle || {})[from] ? { aisle: { ...s.aisle, [to]: s.aisle[from] } } : {}) }); return t.done(msg || from + ' is now ' + to);
    },
    remove: async (name) => (name === 'Other' ? { error: 'Other stays' } : S.rename(name, 'Other', name + ' removed. Its items are under Other.')),
    assign: async (productId, store) => { const p = await E.product(productId); store = key(store); if (!p || !store) return { error: 'Pick a store' }; const t = journal.tx('store'); await t.put('products', productId, { store }); return t.done(p.name + ' is bought at ' + store); },
    assignLine: async (lineId, store) => { const x = await E.line(lineId); store = key(store); if (!x || !store) return { error: 'Pick a store' }; const t = journal.tx('store'); await t.put('shopLines', lineId, { atStore: store }); return t.done('Moved to ' + store + ' for this trip'); },
    // the week's lines by store, each in that store's aisle order: what shopping mode and Send to my store show
    grouped: async (week) => {
      const s = await E.settings(), products = await E.products(), lines = (await E.ensureWeek(week || s.activeWeek, { preview: true })).lines, by = new Map();
      for (const x of lines) { const st = itemStore(x, products); (by.get(st) || by.set(st, []).get(st)).push(x); }
      return [...by].map(([name, list]) => { const sec = (x) => Aisle.sectionOf(itemCategory(x, products));
        return { store: name, n: list.length, total: Math.round(list.reduce((a, x) => a + openQty(x) * (x.unitPrice || 0), 0) * 100) / 100, sections: sectionsFor(s, name).map((section) => ({ section, lines: list.filter((x) => sec(x) === section) })).filter((g) => g.lines.length) }; }).sort((a, b) => b.n - a.n);
    },
  };
  return S;
}
