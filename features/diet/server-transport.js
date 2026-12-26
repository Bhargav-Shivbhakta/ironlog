// Connects services.js to the real server (functions/): the callables aiRun, foodSearch and foodBarcode, and the flags document.
//   const transport = serverTransport({ call: (name, payload) => httpsCallable(fns, name)(payload).then((r) => r.data), flags: () => readDoc('config/flags') });
// services.js speaks in seven plain paths (README "Server contract"); this file turns each into the callable the server really has and turns the
// answers and the server's error codes (functions/lib/errors.js) into what services.js expects. No keys, no prompts and no model names here.
import { PATHS } from './services.js';

// server error code -> the code services.js has a message and a fallback for
const CODE = { 'food.off': 'not_configured', 'feature.off': 'not_configured', 'ai.off': 'not_configured', 'food.notFound': 'not_found', 'not.found': 'not_found', 'food.rateLimited': 'rate_limited', 'rate.limited': 'rate_limited', 'ai.rateLimited': 'rate_limited',
  'ai.capped': 'quota', 'quota.exceeded': 'quota', 'food.outOfCredit': 'quota', 'ai.outOfCredit': 'quota', 'input.invalid': 'bad_input', 'input.tooLarge': 'bad_input', 'ai.tooLarge': 'bad_input', 'ai.badOutput': 'bad_input', 'food.badKey': 'key_invalid', 'ai.keyInvalid': 'key_invalid', 'ai.keyNoAccess': 'key_invalid',
  'ai.consentRequired': 'consent_required', 'auth.required': 'sign_in', 'appcheck.required': 'sign_in', 'auth.emailUnverified': 'sign_in', 'auth.revoked': 'sign_in', 'entitlement.required': 'paid', 'blocked': 'blocked', 'ai.safePath': 'safe_path',
  'food.down': 'upstream', 'food.malformed': 'upstream', 'ai.unavailable': 'upstream', 'ai.busy': 'upstream', 'ai.modelUnavailable': 'upstream', 'server.error': 'upstream', 'call.inFlight': 'rate_limited' };
const GRPC = { unauthenticated: 'sign_in', 'permission-denied': 'paid', unavailable: 'upstream', 'deadline-exceeded': 'timeout', 'resource-exhausted': 'rate_limited', 'invalid-argument': 'bad_input', 'not-found': 'not_found', 'failed-precondition': 'not_configured' };
const fail = (code, message, retryAfterSec) => ({ error: { code, message: message || '', retryAfterSec } });
// the server puts its code in e.details.code (or e.code as 'functions/<grpc>'); both are read
export const codeOf = (e) => { const c = (e && ((e.details && e.details.code) || e.serverCode)) || ''; if (CODE[c]) return CODE[c]; const g = String((e && e.code) || '').replace('functions/', ''); return CODE[g] || GRPC[g] || 'upstream'; };
const num = (x) => (Number.isFinite(+x) ? +x : null);
const food = (o) => ({ ...o, unit: o.unit || 'serving', basis: o.basis || 1, defaultQty: o.defaultQty || 1 });
const per100 = (it, via) => { const p = it.per100 || {}; return { name: [it.name, it.brand].filter(Boolean).join(', ').slice(0, 80), unit: 'g', basis: 100, calories: num(p.kcal), protein: num(p.proteinG), carbs: num(p.carbG), fat: num(p.fatG), fiber: num(p.fiberG), sugar: num(p.sugarG), sodium: num(p.sodiumMg),
  defaultQty: (it.serving && it.serving.g) || 100, barcode: it.barcode || undefined, source: 'label', via: via || it.source || '', ...(Array.isArray(it.allergens) ? { allergens: it.allergens } : {}), ...(Array.isArray(it.mayContain) ? { mayContain: it.mayContain } : {}) }; };

export function serverTransport({ call, flags = async () => null }) {
  const ai = async (task, input) => { const r = await call('aiRun', { task, input }); if (!r || r.source === 'rules') throw Object.assign(new Error(r ? r.reason : 'ai'), { serverCode: r && r.reason }); return r.proposal; };
  return async function transport(path, body) {
    try {
      if (path === PATHS.capabilities) {
        const f = (await flags().catch(() => null)) || null; if (!f) return { ai: false, food: false, off: false, fatsecret: false };
        const a = f.adapters || {}, ks = f.killSwitch || {}, off = !!(a.openfoodfacts && a.openfoodfacts.enabled), fs = !!(a.fatsecret && a.fatsecret.enabled);
        return { ai: !ks.ai && f.aiKeyPresent !== false, food: off || fs, off, fatsecret: fs };                 // aiKeyPresent: the server may publish it; absent means "assume the key exists"
      }
      if (path === PATHS.search) { const r = await call('foodSearch', { q: body.q }); return { provider: r.source, items: (r.items || []).map((x) => per100(x, r.source)) }; }
      if (path === PATHS.barcode) { const r = await call('foodBarcode', { barcode: body.code }); return { provider: r.source, item: per100(r.item, r.source) }; }
      if (path === PATHS.photo) {
        if (!/label/i.test(body.hint || '')) {
          const o = await ai('diet.estimatePlate', { image: { mediaType: body.mime, data: body.image } });
          if (!o.isFood || !(o.items || []).length || !(o.confidence >= 0.2)) return fail('bad_input', 'no food seen');
          // each item is a portion: its numbers are for the estimated grams
          return { confidence: o.confidence >= 0.75 ? 'high' : o.confidence >= 0.5 ? 'medium' : 'low', items: o.items.slice(0, 12).map((i) => ({ name: i.name, unit: 'g', basis: i.grams, defaultQty: i.grams, calories: i.kcal, protein: i.proteinG, carbs: i.carbG, fat: i.fatG, mayContain: [...new Set([...(i.allergens || []), ...(i.mayContain || [])])], source: 'photo', via: 'AI estimate from your photo · check it' })) };
        }
        const o = await ai('diet.readLabel', { image: { mediaType: body.mime, data: body.image } });
        if (!(o.confidence >= 0.3)) return fail('bad_input', 'not a nutrition label');
        return { confidence: o.confidence >= 0.75 ? 'high' : o.confidence >= 0.5 ? 'medium' : 'low', items: [food({ name: o.name || 'Food from the label', calories: o.kcal, protein: o.proteinG, carbs: o.carbG, fat: o.fatG, fiber: o.fiberG, sugar: o.sugarG, sodium: o.sodiumMg, source: 'label', via: 'Read from the label photo' })] };
      }
      if (path === PATHS.voice) {
        const restaurant = /\(restaurant portion\)/i.test(body.text), text = body.text.replace(/\(restaurant portion\)/i, '').trim();
        const parts = restaurant ? [text] : text.split(/\s*(?:,|;|\band\b|\bwith\b|\bplus\b|\+)\s*/i).map((x) => x.trim()).filter(Boolean).slice(0, 4);
        const outs = await Promise.all(parts.map((d) => ai('diet.estimateFood', { description: d.slice(0, 160) })));
        return { items: outs.map((o) => food({ name: o.name, calories: o.kcal, protein: o.proteinG, carbs: o.carbG, fat: o.fatG, source: restaurant ? 'restaurant' : 'estimate', via: 'AI estimate · check it if you can' + (o.servingDescription ? ' · ' + o.servingDescription : '') })) };
      }
      if (path === PATHS.estimate) { const o = await ai('diet.estimateFood', { description: String(body.text).slice(0, 160) });
        return { item: food({ name: o.name, calories: o.kcal, protein: o.proteinG, carbs: o.carbG, fat: o.fatG, source: 'estimate', via: o.servingDescription || '' }) }; }
      if (path === PATHS.plan) {
        const t = body.targets || {}, o = await ai('diet.mealPlan', { targets: { kcal: t.kcal, proteinG: t.protein, carbG: t.carbs, fatG: t.fat }, days: Math.min(7, (body.options && body.options.days) || 7), recipes: (body.recipes || []).map((r) => ({ id: r.id, name: r.name, kcal: r.kcal || 1 })), pantry: body.pantry || [], ...(body.options && body.options.budget != null ? { budgetPerDay: body.options.budget } : {}) });
        return { plan: o };
      }
      if (path === PATHS.swap) {
        const f = body.food || {}, o = await ai('diet.swap', { food: { name: f.name || 'meal', kcal: f.kcal || 1, proteinG: f.proteinG, carbG: f.carbG, fatG: f.fatG } });
        const rec = body.recipes || [], pick = (n) => rec.find((r) => r.name.toLowerCase() === n.toLowerCase() || n.toLowerCase().includes(r.name.toLowerCase()) || r.name.toLowerCase().includes(n.toLowerCase()));
        return { options: (o.options || []).map((x) => { const r = pick(x.name); return r ? { recipeId: r.id, name: r.name, why: x.why } : null; }).filter(Boolean) };
      }
      if (path === PATHS.recipe) return { recipe: await ai('diet.importRecipe', { url: String(body.url).replace(/^http:/i, 'https:') }) };
      return fail('unknown');
    } catch (e) { const c = codeOf(e); return fail(c, e && e.message, e && e.details && e.details.retryAfterSec); }
  };
}
