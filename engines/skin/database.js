// The open product database: Open Beauty Facts (world.openbeautyfacts.org, data under ODbL; the screens show that line). On by default (CEO 2026-12-23); only the barcode, or the words a person types and searches, is sent. The person can turn it off.
// Only the words or the barcode searched for are sent. Crowd-sourced: entries can be wrong or incomplete, so everything found is shown for the person to check.
export const HOST = 'https://world.openbeautyfacts.org';
export const CREDIT = 'From Open Beauty Facts (ODbL). Check it against your pack.';
const FIELDS = 'code,product_name,brands,quantity,ingredients_text_en,ingredients_text,categories_tags';
const MSG = { off: 'Turn on the product database in Skin settings.', offline: 'You are offline. Nothing was sent.', not_found: 'Not in the database. Type it instead.', upstream: 'The database is not answering. Try again later.', bad_input: 'Type a name, or a barcode of 8 to 14 digits.' };
const fail = (code) => ({ ok: false, code, say: MSG[code] });
export const splitIngredients = (t) => String(t || '').replace(/^\s*ingredients?\s*:/i, '').split(/[,;•·]/).map((x) => x.replace(/[_*]/g, '').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 60)).filter(Boolean).slice(0, 100);
export function normalise(p) {
  const name = String((p && p.product_name) || '').trim(); if (!name) return null;
  const brand = String(p.brands || '').split(',')[0].trim();
  return { code: String(p.code || ''), name: (brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `${name}, ${brand}` : name).slice(0, 80), brand, size: String(p.quantity || '').slice(0, 20), ingredients: splitIngredients(p.ingredients_text_en || p.ingredients_text), category: (p.categories_tags || []).slice(-1)[0] || '' };
}
// enabled: () => boolean (the person's switch); fetcher: the browser's fetch
export function createDatabase({ enabled = () => false, fetcher = (u, o) => fetch(u, o), online = () => (typeof navigator === 'undefined' ? true : navigator.onLine !== false), timeoutMs = 10000 } = {}) {
  async function get(url) {
    if (!enabled()) return fail('off'); if (!online()) return fail('offline');
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), timeoutMs);
    try { const r = await fetcher(url, { signal: ac.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); if (r.status === 404) return fail('not_found'); if (!r.ok) return fail('upstream'); return { ok: true, data: await r.json() }; }
    catch { return fail('upstream'); } finally { clearTimeout(t); }
  }
  const list = (r) => { if (!r.ok) return r; const items = ((r.data && r.data.products) || []).map(normalise).filter(Boolean); return items.length ? { ok: true, items } : fail('not_found'); };
  const q = (o) => Object.entries(o).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
  return {
    async barcode(code) {
      const c = String(code || '').replace(/\s/g, ''); if (!/^\d{8,14}$/.test(c)) return fail('bad_input');
      const r = await get(`${HOST}/api/v2/product/${c}.json?fields=${FIELDS}`); if (!r.ok) return r;
      const item = r.data && r.data.status !== 0 ? normalise(r.data.product) : null; return item ? { ok: true, item: { ...item, code: c } } : fail('not_found');
    },
    async search(words, size = 10) {
      const w = String(words || '').trim().slice(0, 80); if (w.length < 2) return fail('bad_input');
      return list(await get(`${HOST}/cgi/search.pl?${q({ search_terms: w, search_simple: 1, action: 'process', json: 1, page_size: size, fields: FIELDS })}`));
    },
    async category(tag, size = 50) {
      if (!tag) return fail('not_found');
      return list(await get(`${HOST}/cgi/search.pl?${q({ action: 'process', tagtype_0: 'categories', tag_contains_0: 'contains', tag_0: tag, json: 1, page_size: size, fields: FIELDS })}`));
    },
  };
}
