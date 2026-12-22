// The outside services Grocery uses, built COMPLETE on the client against the server adapter interface (functions/adapters/receipts, functions/adapters/ai):
// barcode lookup (Open Food Facts, called straight from the PWA: it needs no key), receipt photo, AI list from text or voice, helper link.
// Every call goes through `call(name, payload)` (the callable-function door; rejects with {code}). Every failure gives {ok:false, code, message, fallback}:
// a plain message and what to do instead. A service whose switch is off, or whose key the server does not have yet, never calls out.
import { fromOpenFoodFacts } from './allergens.js';
import { parseItems } from './addtext.js';

export const MESSAGES = {
  off: ['This is switched off.', 'settings'], nokey: ['This is not available yet.', 'manual'], offline: ['You are offline.', 'queue'], signin: ['Sign in again to use this.', 'signin'],
  limit: ['You have used today’s allowance.', 'rules'], busy: ['Too many tries. Wait a minute.', 'retry'], timeout: ['That took too long.', 'retry'], unreadable: ['Could not read that.', 'manual'],
  notfound: ['Not found.', 'manual'], badcode: ['That is not a valid barcode.', 'manual'], server: ['Something went wrong on our side.', 'retry'], denied: ['You can’t do this here.', 'rules'], toobig: ['That photo is too big.', 'retry'],
};
const CODE = { 'unauthenticated': 'signin', 'permission-denied': 'denied', 'resource-exhausted': 'limit', 'unavailable': 'offline', 'deadline-exceeded': 'timeout', 'failed-precondition': 'nokey', 'invalid-argument': 'unreadable', 'not-found': 'notfound', 'internal': 'server', 'aborted': 'busy', 'too-many-requests': 'busy' };
export const fail = (code, extra = {}) => ({ ok: false, code, message: MESSAGES[code][0], fallback: MESSAGES[code][1], ...extra });
export const mapError = (e) => { const c = e && (e.code || '').replace(/^functions\//, ''); return fail(CODE[c] || (e && e.status === 429 ? 'busy' : e && e.status >= 500 ? 'server' : e && e.name === 'AbortError' ? 'timeout' : 'server')); };

// EAN-13, EAN-8, UPC-A (12) and the check digit
export function validBarcode(code) {
  const c = String(code || '').replace(/\s+/g, ''); if (!/^\d{8}$|^\d{12,14}$/.test(c)) return null;
  const d = c.split('').map(Number), check = d.pop(); let s = 0; d.reverse().forEach((x, i) => { s += x * (i % 2 === 0 ? 3 : 1); });
  return (10 - (s % 10)) % 10 === check ? c : null;
}
const MEASURE = /^(kg|g|grams?|lbs?|pounds?|oz|ml|l|litres?|liters?|cups?|tbsp|tsp|tablespoons?|teaspoons?|pinch|cloves?|slices?|sprigs?)$/i;
const OFF = (c) => 'https://world.openfoodfacts.org/api/v2/product/' + c + '.json?fields=code,product_name,brands,quantity,product_quantity,product_quantity_unit,categories_tags,allergens_tags,traces_tags,states_tags,nutriments';
// the same free, keyless service for things that are not food (household, personal care): asked only when the food database does not know the code
const MORE_DBS = [['openproductsfacts', 'household', 'Open Products Facts'], ['openbeautyfacts', 'skin', 'Open Beauty Facts']];
const CATS = [['dairies', 'Dairy'], ['fruits', 'Produce'], ['vegetables', 'Produce'], ['beverages', 'Drinks'], ['meats', 'Meat and fish'], ['fishes', 'Meat and fish'], ['breads', 'Bakery'], ['frozen', 'Frozen']];
export function productFromOff(code, j) {
  const o = j.product, tags = fromOpenFoodFacts(o), cat = (o.categories_tags || []).join(' '), n = o.nutriments || {};
  const q = parseFloat(o.product_quantity) || 1, u = ['g', 'kg', 'ml', 'l', 'oz', 'lb'].includes(String(o.product_quantity_unit || '').toLowerCase()) ? String(o.product_quantity_unit).toLowerCase() : /ml|cl|l\b/i.test(o.quantity || '') ? 'ml' : 'g';
  return { barcode: code, name: [o.brands && String(o.brands).split(',')[0], o.product_name].filter(Boolean).join(' ').trim() || 'Unnamed product', note: o.quantity || '', category: 'food', section: (CATS.find(([k]) => cat.includes(k)) || [])[1] || null,
    purchaseUnit: u, purchaseQty: q, servingUnit: u, servingSize: 1, allergens: tags.allergens, mayContain: tags.mayContain, allergenSource: tags.allergenSource,
    macros: { calories: +(n['energy-kcal_100g'] || 0), protein: +(n.proteins_100g || 0), carbs: +(n.carbohydrates_100g || 0), sugar: +(n.sugars_100g || 0), fat: +(n.fat_100g || 0), satfat: +(n['saturated-fat_100g'] || 0), sodium: +(n.sodium_100g || 0) * 1000 }, macrosPer: '100 ' + u };
}

export function createServices({ call, fetchJson, kv, online = () => true, flags = {}, now = Date.now, timeoutMs = 12000 } = {}) {
  const S = { state: { barcode: true, receipts: false, ai: false, helper: false, offers: false, photo: false, ...flags } };
  const key = 'grocery.services', quKey = 'grocery.queue';
  const withTimeout = (p, ms = timeoutMs) => { let t; return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => rej(Object.assign(new Error('timeout'), { code: 'deadline-exceeded' })), ms); })]).finally(() => clearTimeout(t)); };
  // ---- switches: the person's own toggle AND the server saying the key is there ----
  S.toggles = async () => ({ barcode: true, receipts: false, ai: false, helper: false, offers: false, photo: false, ...((kv && (await kv.get(key))) || {}) });
  S.setToggle = async (name, on) => { const t = await S.toggles(); t[name] = !!on; if (kv) await kv.set(key, t); return t; };
  S.refresh = async () => { if (!call || !online()) return S.state; try { const r = await withTimeout(call('grocery.status', {}), 6000); S.state = { ...S.state, ...r, photo: r.photo != null ? r.photo : r.vision }; } catch { /* keep what we knew */ } return S.state; };
  S.available = async (name) => { const t = await S.toggles(); return t[name] ? (S.state[name] ? null : fail('nokey')) : fail('off'); };
  S.settingsRows = async () => { const t = await S.toggles(); return ['barcode', 'receipts', 'ai', 'photo', 'offers', 'helper'].map((n) => ({ name: n, on: !!t[n], keyReady: !!S.state[n], enabled: !!t[n] && !!S.state[n] })); };

  // ---- barcode: scan -> check digit -> cache -> Open Food Facts -> a catalogue draft with allergen tags ----
  S.barcode = async (raw) => {
    const code = validBarcode(raw); if (!code) return fail('badcode', { code0: 'badcode' });
    const off = await S.available('barcode'); if (off) return { ...off, barcode: code };
    const hit = kv && (await kv.get('grocery.off.' + code)); if (hit) return { ok: true, cached: true, product: hit };
    if (!online()) return { ...fail('offline'), barcode: code };
    try {
      let r = await withTimeout(fetchJson(OFF(code))), source = 'Open Food Facts', category = 'food';
      if (!r || (r.status === 0 && !r.product)) for (const [host, cat, name] of MORE_DBS) {
        let x = null; try { x = await withTimeout(fetchJson(OFF(code).replace('openfoodfacts', host))); } catch { /* not there, or unreachable: the next one */ }
        if (x && x.product) { r = x; source = name; category = cat; break; }
      }
      if (!r || (r.status === 0 && !r.product)) return { ...fail('notfound'), barcode: code };
      if (!r.product) return { ...fail('unreadable'), barcode: code };
      const product = { ...productFromOff(code, r), category }; if (kv) await kv.set('grocery.off.' + code, product); return { ok: true, product, source };
    } catch (e) { return { ...mapError(e), barcode: code }; }
  };
  // ---- one call through the door, with the queue for when there is no signal ----
  async function door(name, payload, service, { queue = false } = {}) {
    const off = await S.available(service); if (off) return off;
    if (!online()) { if (queue && kv) { const q = (await kv.get(quKey)) || []; q.push({ name, payload, at: now() }); await kv.set(quKey, q.slice(-20)); return { ...fail('offline'), queued: true }; } return fail('offline'); }
    try { return { ok: true, data: await withTimeout(call(name, payload), 30000) }; } catch (e) { return mapError(e); }
  }
  S.queued = async () => (kv && (await kv.get(quKey))) || [];
  S.drain = async () => { const q = await S.queued(), out = []; if (!q.length || !online()) return out; await kv.set(quKey, []); for (const j of q) out.push({ job: j, result: await door(j.name, j.payload, j.name.startsWith('receipts') ? 'receipts' : j.payload && j.payload.task === 'grocery.pantryFromPhoto' ? 'photo' : 'ai') }); return out; };
  // ---- receipt photo: image already shrunk on the device (<= 1.5 MB) ----
  S.receipt = async ({ image, hints = {} }) => {
    if (!image || !image.base64) return fail('unreadable'); if (image.base64.length * 0.75 > 1.5 * 1024 * 1024) return fail('toobig');
    const r = await door('receipts.read', { image: { mediaType: image.mime || 'image/jpeg', data: image.base64 }, hints: { currency: hints.currency || 'USD', stores: (hints.stores || []).slice(0, 10), productNames: (hints.productNames || []).slice(0, 200) } }, 'receipts', { queue: true }); if (!r.ok) return r;
    const d = r.data || {}; if (d.source === 'manual') return fail('unreadable'); if (!Array.isArray(d.lines) || !d.lines.length) return fail('unreadable');
    const major = (v) => (Number.isFinite(v) ? v / 100 : null), line = (l) => { const qty = +l.qty > 0 ? +l.qty : 1, sum = Number.isFinite(+l.lineTotal) && l.lineTotal != null ? +l.lineTotal : major(l.priceMinor); return { text: String(l.text || l.name || ''), qty, unitPrice: +l.unitPrice || (sum != null ? Math.round((sum / qty) * 100) / 100 : 0), lineTotal: sum }; };
    return { ok: true, receipt: { store: d.store || d.merchant || null, date: d.date || null, total: d.total != null && Number.isFinite(+d.total) ? +d.total : major(d.totalMinor), currency: d.currency || 'USD', confidence: d.confidence ?? null, lines: d.lines.map(line) } };
  };
  // ---- photo or screenshot of a written list: the server's notes.readImage through the AI port (never the receipt reader); the person checks every line ----
  S.listPhoto = async ({ image } = {}) => {
    if (!image || !image.base64) return fail('unreadable');
    const off = await S.available('ai'); if (off) return off;
    if (!online()) return fail('offline');
    const { createAi } = await import('../notes/ai.js');
    const r = await createAi({ call, resize: (i) => ({ mediaType: i.mime || 'image/jpeg', data: i.base64 }) }).readImage(image, { hint: 'list' });
    if (!r.ok) return { ...fail('unreadable'), message: r.message || 'Could not read that photo.' };
    const lines = (r.items.length ? r.items.map((x) => x.t) : String(r.text || '').split('\n')).filter(Boolean);
    return lines.length ? { ok: true, lines } : fail('unreadable');
  };
  // ---- AI list from text or voice: rules first (never a network call), the door only when asked or the rules found nothing ----
  S.listFromText = async (text, { known = [], useAi = false } = {}) => {
    const rules = parseItems(text).map((i) => ({ name: i.name, qty: i.qty })), phrase = /\b(for|serves?)\s+(\d+|two|three|four|five|six)\b|\b(ingredients|recipe|dinner|lunch)\b/i.test(text);
    if (rules.length && !useAi && !phrase) return { ok: true, source: 'rules', lines: rules };
    const r = await door('ai.run', { task: 'grocery.listFromText', input: { text: String(text).slice(0, 2000), known: known.slice(0, 200).map((n) => String(n).slice(0, 60)) } }, 'ai');
    if (!r.ok) return rules.length ? { ok: true, source: 'rules', lines: rules, note: r.message } : r;
    const lines = ((r.data.proposal || {}).lines || []).filter((l) => l && l.name).map((l) => { const unit = String(l.unit || '').slice(0, 12), measure = MEASURE.test(unit);   // "200 g" is one thing to buy, not two hundred
      return { name: String(l.name).slice(0, 60), qty: measure ? 1 : Math.max(1, Math.min(99, Math.round(+l.qty) || 1)), unit, note: measure && +l.qty ? +l.qty + ' ' + unit : '' }; });
    return lines.length ? { ok: true, source: 'ai', lines, usage: r.data.usage || null } : rules.length ? { ok: true, source: 'rules', lines: rules } : fail('unreadable');
  };
  // ---- a recipe page or a video's page by its link: the server reads that one page (functions/grocery-recipe.js); no AI needed for a site that publishes its ingredients ----
  S.recipeLink = async (url) => {
    if (!call) return fail('nokey'); if (!online()) return fail('offline');
    try { const d = (await withTimeout(call('recipe.fetch', { url }), 15000)) || {}; return { ok: true, title: String(d.title || '').slice(0, 120), ingredients: (Array.isArray(d.ingredients) ? d.ingredients : []).map(String).slice(0, 80), text: String(d.text || '').slice(0, 2000) }; }
    catch (e) { return mapError(e); }
  };
  // ---- retailer offers (adapter behind a toggle): this week's offers for the person's stores, matched to their products on the device ----
  S.offers = async ({ stores = [], productNames = [], country = 'US', locationId = '' } = {}) => {
    const r = await door('offers.list', { stores: stores.slice(0, 10), productNames: productNames.slice(0, 200), country, ...(locationId ? { locationId } : {}) }, 'offers'); if (!r.ok) return r;
    if ((r.data || {}).needStore) return { ok: false, code: 'nostore', message: 'Pick your Kroger store first: More, Send, Kroger cart.', fallback: 'manual' };
    const list = (Array.isArray((r.data || {}).offers) ? r.data.offers : []).filter((o) => o && o.productName && Number.isFinite(+o.price)).map((o) => ({ store: String(o.store || '').slice(0, 60), productName: String(o.productName).slice(0, 80), price: +o.price, was: Number.isFinite(+o.was) ? +o.was : null, from: o.from || null, to: o.to || null, cardRequired: !!o.cardRequired, url: typeof o.url === 'string' && /^https:/.test(o.url) ? o.url : null }));
    return list.length ? { ok: true, offers: list } : { ok: true, offers: [], empty: true };
  };
  // ---- fridge / pantry photo (AI door, vision): proposes what is in stock and roughly how much; the person confirms ----
  S.pantryPhoto = async ({ image, known = [] } = {}) => {
    if (!image || !image.base64) return fail('unreadable'); if (image.base64.length * 0.75 > 1.5 * 1024 * 1024) return fail('toobig');
    const r = await door('ai.run', { task: 'grocery.pantryFromPhoto', input: { image: { mediaType: image.mime || 'image/jpeg', data: image.base64 }, known: known.slice(0, 200).map((n) => String(n).slice(0, 60)) } }, 'photo', { queue: true }); if (!r.ok) return r;
    const items = (((r.data || {}).proposal || {}).items || []).filter((i) => i && i.name).map((i) => ({ name: String(i.name).slice(0, 60), level: ['plenty', 'some', 'low'].includes(i.level) ? i.level : 'some', confidence: i.confidence ?? null }));
    return items.length ? { ok: true, items, usage: r.data.usage || null } : fail('unreadable');
  };
  // ---- helper link: a person with no account sees the list only, ticks and adds notes; ends after the trip or in 24 h ----
  S.helperLink = { create: (w) => door('helperLink.create', { week: w }, 'helper'), revoke: (id) => door('helperLink.revoke', { id }, 'helper') };
  return S;
}
