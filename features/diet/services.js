// Client side of the outside services Diet uses: AI (photo, voice, meal plan, swaps) through the AI door, and the food database (search, barcode)
// through the food adapter (Open Food Facts free, FatSecret when the server holds a key). Everything here is complete on the client: request building,
// response checking, every error as a plain message with a fallback, and a per-feature switch that stays off until the server says its key exists.
// The server side is another builder's job: the contract is written in README.md ("Server contract"). `transport(path, body)` does the HTTP call
// (the app passes a fetch wrapper that adds the sign-in token and App Check); here it is injected so tests and the dev page can fake the server.
import { planWeek, recipeImport } from '../../engines/diet/index.js';
import { createFoodDb } from './food-db.js';

export const PATHS = Object.freeze({ capabilities: 'diet/capabilities', photo: 'ai/diet/photo', voice: 'ai/diet/voice', estimate: 'ai/diet/estimate', plan: 'ai/diet/plan', swap: 'ai/diet/swap', search: 'food/search', barcode: 'food/barcode', recipe: 'ai/diet/recipe' });
export const FEATURES = Object.freeze([
  { key: 'photo', title: 'Photo logging', needs: 'ai', line: 'Take a photo of your plate and confirm the items.' },
  { key: 'voice', title: 'Voice logging', needs: 'ai', line: 'Say what you ate and confirm the items.' },
  { key: 'estimate', title: 'Ask Wren about a food', needs: 'ai', on: true, line: 'Wren estimates a food you type. You check it before it is saved.' },
  { key: 'plan', title: 'AI meal plan and swaps', needs: 'ai', line: 'A plan that uses your pantry and fits your budget. Without it, the rules plan runs.' },
  { key: 'search', title: 'Food database search', needs: 'food', line: 'Search packaged and restaurant foods.' },
  { key: 'barcode', title: 'Barcode lookup', needs: 'food', line: 'Scan a barcode and fill in the label.' },
  { key: 'offbarcode', title: 'Barcode lookup with Open Food Facts', needs: 'none', on: true, line: 'Only the barcode number is sent to Open Food Facts, nothing about you.' },
  { key: 'fooddb', title: 'Free food databases', needs: 'none', on: true, line: 'Search Open Food Facts and USDA FoodData Central. Only the words you search are sent, nothing about you.' },
  { key: 'link', title: 'Recipes from a web page', needs: 'ai', line: 'Paste a link and check the ingredients before saving.' },
]);
// error code -> what we say, and what the screen does instead
export const ERRORS = Object.freeze({
  not_configured: { say: 'This is not switched on yet.', fallback: 'manual' }, offline: { say: 'You are offline. Nothing was sent.', fallback: 'manual' },
  timeout: { say: 'That took too long. Try again, or add it by hand.', fallback: 'manual', retry: true }, rate_limited: { say: 'Too many requests for now. Try again in a minute.', fallback: 'manual', retry: true },
  quota: { say: 'You have used this month’s AI limit. The rules plan is used instead.', fallback: 'rules' }, not_found: { say: 'We could not find that. Add it by hand or photograph the label.', fallback: 'manual' },
  bad_input: { say: 'That could not be read. Try a clearer photo or other words.', fallback: 'manual', retry: true }, upstream: { say: 'The service is not answering. Try again later.', fallback: 'manual', retry: true },
  consent_required: { say: 'Turn on AI features in your account settings first. Nothing was sent.', fallback: 'manual' }, sign_in: { say: 'Sign in again to use this.', fallback: 'manual' }, paid: { say: 'This is part of the Plus plan. You can still add it by hand.', fallback: 'manual' },
  blocked: { say: 'AI food tools are not available for your age group. You can still log by hand.', fallback: 'manual' }, safe_path: { say: 'We cannot help with that here. Support is in Diet setup, under Support.', fallback: 'manual' },
  key_invalid: { say: 'The key for this service was refused. It needs to be checked in Settings.', fallback: 'manual' }, unknown: { say: 'Something went wrong. Try again, or add it by hand.', fallback: 'manual', retry: true },
});
const fail = (code, extra) => ({ ok: false, code: ERRORS[code] ? code : 'unknown', ...(ERRORS[code] || ERRORS.unknown), ...extra });
const num = (v) => (Number.isFinite(+v) && +v >= 0 ? +v : null);

// One food as the log sheet and the engine use it. Anything missing stays missing (allergens unknown is "unknown", never "none").
export function normalizeFood(x, via) {
  if (!x || typeof x.name !== 'string' || !x.name.trim() || num(x.calories) == null) return null;
  const arr = (a) => (Array.isArray(a) ? a.filter((s) => typeof s === 'string') : undefined);
  const micros = x.micros && typeof x.micros === 'object' ? x.micros : null;
  const f = { name: x.name.trim().slice(0, 80), unit: ['g', 'ml', 'piece', 'serving', 'scoop'].includes(x.unit) ? x.unit : 'g', basis: num(x.basis) || 100, calories: num(x.calories), protein: num(x.protein) || 0, carbs: num(x.carbs) || 0, fat: num(x.fat) || 0,
    fiber: num(x.fiber) || 0, sugar: num(x.sugar) || 0, satFat: num(x.satFat) || 0, sodium: num(x.sodium) || 0, calcium: num(x.calcium) || 0, iron: num(x.iron) || 0, potassium: num(x.potassium) || 0, vitaminD: num(x.vitaminD) || 0,
    source: ['label', 'recipe', 'restaurant', 'photo', 'estimate', 'manual'].includes(x.source) ? x.source : 'estimate', defaultQty: num(x.defaultQty) || num(x.basis) || 100, via: via || x.via || '' };
  const al = arr(x.allergens), may = arr(x.mayContain); if (al) f.allergens = al; if (may) f.mayContain = may;
  if (micros && Object.keys(micros).length) f.micros = { ...micros };
  if (x.barcode) f.barcode = String(x.barcode); if (num(x.price) != null) f.price = num(x.price);
  return f;
}
export const normalizeItems = (items) => (Array.isArray(items) ? items.map((x) => normalizeFood({ source: 'photo', ...x })).filter(Boolean) : []);

export function createServices({ transport, fetchFn, kv = null, online = () => (typeof navigator === 'undefined' ? true : navigator.onLine !== false), timeoutMs = 15000, country = null }) {
  const mem = {}; let caps = null, capsAt = 0;
  const KEY = (k) => 'diet.svc.' + k;
  const db = createFoodDb({ ...(fetchFn ? { fetchFn } : {}), timeoutMs, key: async () => (kv ? (await kv.get('diet.fdcKey').catch(() => '')) || '' : '') });
  const has = (c, f) => f.needs === 'none' || !!(c[f.needs] || (f.needs === 'food' && c.off));
  async function call(path, body) {
    if (!online()) return fail('offline');
    let timer, res;
    try { res = await Promise.race([transport(path, body), new Promise((_, rej) => { timer = setTimeout(() => rej(Object.assign(new Error('timeout'), { code: 'timeout' })), timeoutMs); })]); }
    catch (e) { return fail(e && ERRORS[e.code] ? e.code : e && /abort|timeout/i.test(String(e && e.message)) ? 'timeout' : /network|fetch|failed/i.test(String(e && e.message)) ? 'offline' : 'upstream'); }
    finally { clearTimeout(timer); }
    if (!res || typeof res !== 'object') return fail('upstream');
    if (res.error) return fail(res.error.code, { detail: res.error.message || '', retryAfter: res.error.retryAfterSec || null });
    return { ok: true, data: res };
  }
  // what the server says is available (keys present): {ai: bool, food: bool, off: bool, fatsecret: bool}; cached for a minute; offline or failing means nothing is available
  async function capabilities(force) {
    if (caps && !force && Date.now() - capsAt < 60000) return caps;
    const r = await call(PATHS.capabilities, {}); caps = r.ok ? { ai: !!r.data.ai, food: !!r.data.food, off: !!r.data.off, fatsecret: !!r.data.fatsecret } : { ai: false, food: false, off: false, fatsecret: false, error: r.code }; capsAt = Date.now(); return caps;
  }
  // a switch is off until turned on, except the ones marked on (CEO 2026-12-23: the Open Food Facts barcode lookup); a choice the person made always wins
  const flag = async (k) => { if (k in mem) return mem[k]; let v = !!(FEATURES.find((f) => f.key === k) || {}).on; if (kv) { try { const x = await kv.get(KEY(k)); if (x === true || x === false) v = x; } catch { /* the default */ } } return (mem[k] = v); };
  // a switch can only be turned on when the server has the key
  async function setFlag(k, on) {
    const f = FEATURES.find((x) => x.key === k); if (!f) return { ok: false };
    if (on && f.needs !== 'none') { const c = await capabilities(); if (!has(c, f)) return { ok: false, reason: 'no_key', say: 'Needs a key on the server first. Ask whoever runs this app.' }; }
    mem[k] = !!on; if (kv) { try { await kv.set(KEY(k), !!on); } catch { /* memory */ } } return { ok: true };
  }
  async function settings() { const c = await capabilities(); return Promise.all(FEATURES.map(async (f) => ({ ...f, available: has(c, f), on: (await flag(f.key)) && has(c, f) }))); }
  const gate = async (k) => ((await flag(k)) ? null : fail('not_configured', { off: true }));

  return {
    capabilities, setFlag, settings, flag,
    // photo: {imageBase64, mime} -> {ok, items:[food], confidence}. The items are estimates; allergens in a photo are never known (source 'photo').
    async photo({ imageBase64, mime = 'image/jpeg', hint = '' }) {
      const g = await gate('photo'); if (g) return g; if (!imageBase64 || imageBase64.length > 6e6) return fail('bad_input');
      const r = await call(PATHS.photo, { image: imageBase64, mime, hint, country }); if (!r.ok) return r;
      // a photo can warn ("may contain") but can never clear a food: allergens stay unknown
      const items = normalizeItems(r.data.items).map((f) => { const may = [...new Set([...(f.allergens || []), ...(f.mayContain || [])])]; delete f.allergens; delete f.mayContain; return { ...f, source: 'photo', ...(may.length ? { mayContain: may } : {}) }; }); if (!items.length) return fail('bad_input');
      return { ok: true, items, confidence: ['high', 'medium', 'low'].includes(r.data.confidence) ? r.data.confidence : 'low' };
    },
    // voice: the device turns speech into text (Web Speech where it exists, else the keyboard's dictation); the server parses the text into items
    async voice({ text }) {
      const g = await gate('voice'); if (g) return g; const t = String(text || '').trim(); if (t.length < 2 || t.length > 500) return fail('bad_input');
      const r = await call(PATHS.voice, { text: t, country }); if (!r.ok) return r;
      const items = normalizeItems(r.data.items).map((f) => ({ ...f, source: f.source === 'restaurant' ? 'restaurant' : f.allergens ? f.source : 'estimate' })); if (!items.length) return fail('not_found');
      return { ok: true, items, heard: t };
    },
    // Ask Wren (launch check 2026-12-26, CEO): one typed food -> Wren's estimate for one serving (task diet.estimateFood through the AI door, so it counts
    // as a Wren action like any other); the person checks and edits it before it is saved
    async estimate({ text }) {
      const g = await gate('estimate'); if (g) return g; const t = String(text || '').trim(); if (t.length < 2 || t.length > 160) return fail('bad_input');
      const r = await call(PATHS.estimate, { text: t, country }); if (!r.ok) return r; const f = normalizeItems([r.data.item])[0]; if (!f) return fail('not_found');
      return { ok: true, item: { ...f, source: 'estimate' } };
    },
    // meal plan through the AI door; with no key, no quota or any failure the rules plan from the engine is used and the answer says so (`via`)
    async plan({ S, options, targets = null, pantryNames = [] }) {
      const rules = () => ({ ok: true, via: 'rules', plan: planWeek(S, options) });
      if (!(await flag('plan'))) return rules();
      const recipes = (S.recipes || []).filter((r) => (r.items || []).length).slice(0, 40).map((r) => ({ id: r.id, name: r.name }));
      const r = await call(PATHS.plan, { options: { days: options.days, budget: options.budget }, targets, recipes, pantry: pantryNames.slice(0, 40), country });
      if (!r.ok) return { ...rules(), notice: r.say, code: r.code };
      const p = r.data.plan; if (!p || !Array.isArray(p.days)) return { ...rules(), notice: ERRORS.upstream.say, code: 'upstream' };
      // the AI only chooses recipes: every choice is checked against the person's own recipes and allergies, then the rules plan prices and lists it
      const force = {}, known = new Map((S.recipes || []).map((x) => [x.id, x]));
      p.days.forEach((d, i) => (d.meals || []).forEach((m) => { const meal = (S.meals || []).find((x) => x.profileId === options.pid && String(x.slot).toLowerCase() === String(m.slot).toLowerCase()); if (meal && known.has(m.recipeId)) force[(d.day - 1 || i) + '|' + meal.id] = m.recipeId; }));
      return { ok: true, via: 'ai', plan: planWeek(S, { ...options, force }), picked: Object.keys(force).length };
    },
    // three swap options for one meal; the engine's allergen rule is applied again here, so a server mistake can never put an allergen in
    async swap({ S, date, mealId, options, isSafe, food = null }) {
      const own = () => { const m = (S.meals || []).find((x) => x.id === mealId); return (m ? m.recipeIds : []).map((id) => (S.recipes || []).find((r) => r.id === id)).filter(Boolean).filter((r) => !isSafe || isSafe(r)).slice(0, 3).map((r) => ({ recipeId: r.id, name: r.name })); };
      if (!(await flag('plan'))) return { ok: true, via: 'rules', options: own() };
      const recipes = (S.recipes || []).filter((x) => (x.items || []).length).slice(0, 60).map((x) => ({ id: x.id, name: x.name }));
      const r = await call(PATHS.swap, { date, mealId, options, food, recipes, country }); if (!r.ok) return { ok: true, via: 'rules', options: own(), notice: r.say, code: r.code };
      const known = new Set((S.recipes || []).map((x) => x.id)), opts = (r.data.options || []).filter((o) => o && known.has(o.recipeId) && (!isSafe || isSafe((S.recipes || []).find((x) => x.id === o.recipeId)))).slice(0, 3);
      return opts.length ? { ok: true, via: 'ai', options: opts } : { ok: true, via: 'rules', options: own(), notice: 'No options passed your checks. Showing your own meals.' };
    },
    // food database: search falls back to the foods already in the app when the service is off or fails
    async search({ q, local = [] }) {
      const own = (local || []).filter((f) => f.name.toLowerCase().includes(String(q).toLowerCase())).slice(0, 8);
      if (!(await flag('search')) || String(q).trim().length < 2) return { ok: true, via: 'local', items: own };
      const r = await call(PATHS.search, { q: String(q).trim().slice(0, 80), country }); if (!r.ok) return { ok: true, via: 'local', items: own, notice: r.say, code: r.code };
      const items = (r.data.items || []).map((x) => normalizeFood(x, x.via || r.data.provider)).filter(Boolean).slice(0, 12);
      return { ok: true, via: r.data.provider || 'food', items: items.concat(own.filter((o) => !items.some((i) => i.name === o.name))), };
    },
    // the free databases, on a tap: Open Food Facts and USDA FoodData Central
    async dbSearch({ q }) {
      const g = await gate('fooddb'); if (g) return g; if (!online()) return fail('offline');
      try { const r = await db.search(q); return { ok: true, items: r.items.map((x) => normalizeFood(x, x.via)).filter(Boolean), partial: r.partial }; } catch (e) { return fail(e.code); }
    },
    // a recipe from a web address: the server reads the page (the browser cannot); nothing is saved until the person confirms
    async recipeFromLink({ url }) {
      const g = await gate('link'); if (g) return g; if (!/^https?:\/\/\S{4,500}$/i.test(String(url || ''))) return fail('bad_input');
      const r = await call(PATHS.recipe, { url }); if (!r.ok) return r; const x = r.data.recipe || {};
      const lines = (Array.isArray(x.ingredients) ? x.ingredients : []).map((l) => recipeImport.parseLine(String(l))).filter(Boolean).slice(0, 40); if (!lines.length) return fail('bad_input');
      return { ok: true, name: String(x.name || 'Imported recipe').slice(0, 80), servings: num(x.servings) || 1, lines };
    },
    async barcode({ code }) {
      const c = String(code || '').replace(/\s+/g, ''), free = (await flag('offbarcode')) || (await flag('fooddb')); const g = await gate('barcode'); if (g && !free) return g; if (!/^\d{8,14}$/.test(c)) return fail('bad_input', { say: 'A barcode has 8 to 14 digits. Check the number.' });
      if (g) { if (!online()) return fail('offline'); try { return { ok: true, item: normalizeFood({ ...(await db.barcode(c)), barcode: c }, 'Open Food Facts'), provider: 'openfoodfacts' }; } catch (e) { return fail(e.code); } }
      const r = await call(PATHS.barcode, { code: c, country }); if (!r.ok) return r;
      const f = normalizeFood({ ...r.data.item, barcode: c, source: 'label' }, r.data.provider); return f ? { ok: true, item: f, provider: r.data.provider || '' } : fail('not_found');
    },
  };
}
