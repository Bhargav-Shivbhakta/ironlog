// Made-up sample data for the Grocery tests (no real person, store or price). The live app's own catalogue is read from apps/grocery.html at test time.
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const TODAY = '2026-12-17';
export const ZONES = ['UTC', 'America/Los_Angeles', 'Pacific/Auckland'];
export const SAMPLE_PRODUCTS = [
  { id: 'p-milk', name: 'Oat milk', store: 'Supermarket', note: '', price: 1.9, link: '', category: 'food', purchaseUnit: 'l', purchaseQty: 1, servingUnit: 'cup', servingSize: 240, allergens: ['soy'], mayContain: [], allergenSource: 'label' },
  { id: 'p-eggs', name: 'Eggs', store: 'Market', note: '', price: 3.9, link: '', category: 'food', purchaseUnit: 'piece', purchaseQty: 12, servingUnit: 'piece', servingSize: 1, allergens: ['eggs'], mayContain: [], allergenSource: 'label' },
  { id: 'p-rice', name: 'Basmati rice', store: 'Supermarket', note: '', price: 6.5, link: '', category: 'food', purchaseUnit: 'kg', purchaseQty: 2, servingUnit: 'g', servingSize: 1, allergens: [], mayContain: [], allergenSource: 'label' },
  { id: 'p-bread', name: 'Bread', store: 'Market', note: '', price: 2.8, link: '', category: 'food', purchaseUnit: 'piece', purchaseQty: 1, servingUnit: 'slice', servingSize: 1, allergens: ['wheat', 'gluten'], mayContain: ['sesame'], allergenSource: 'label' },
  { id: 'p-soap', name: 'Dish soap', store: 'Supermarket', note: '', price: 3, link: '', category: 'household', purchaseUnit: 'ml', purchaseQty: 500, servingUnit: 'ml', servingSize: 1, allergens: [], mayContain: [], allergenSource: null },
  { id: 'p-cream', name: 'Face cream', store: 'Pharmacy', note: '', price: 12, link: '', category: 'skin', purchaseUnit: 'piece', purchaseQty: 1, servingUnit: 'piece', servingSize: 1, allergens: [], mayContain: [], allergenSource: null },
];
export const SAMPLE_CYCLE = { 1: [{ p: 'p-milk', q: 2 }, { p: 'p-eggs', q: 1 }, { p: 'p-rice', q: 1 }], 2: [{ p: 'p-milk', q: 2 }, { p: 'p-bread', q: 2 }], 3: [{ p: 'p-milk', q: 2 }], 4: [{ p: 'p-milk', q: 2 }, { p: 'p-eggs', q: 1 }], 5: [], 6: [{ p: 'p-rice', q: 1 }], 7: [{ p: 'p-milk', q: 2 }], 8: [{ p: 'p-milk', q: 2 }, { p: 'p-eggs', q: 1 }] };
export const SAMPLE_EVERY = [{ p: 'p-soap', q: 1 }];
