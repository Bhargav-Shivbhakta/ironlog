// A pretend server for the dev page and the tests: answers the seven paths of the Server contract (README) from the made-up samples.
// keys: {ai, food, off, fatsecret} say which keys "exist". With none, capabilities says so and every other path answers not_configured.
import { BARCODES, LABEL_SAMPLE, PHOTO_SAMPLE, estimateDish } from './sample.js';
import { PATHS } from './services.js';

export function devTransport({ keys = { ai: false, food: false, off: false, fatsecret: false }, delayMs = 0, fail = null } = {}) {
  const wait = () => (delayMs ? new Promise((r) => setTimeout(r, delayMs)) : null);
  const err = (code, message = '') => ({ error: { code, message } });
  const calls = [];
  const t = async (path, body) => {
    calls.push({ path, body }); await wait();
    if (fail && fail[path]) { if (fail[path] === 'throw') throw new Error('network'); return err(fail[path]); }
    if (path === PATHS.capabilities) return { ...keys };
    if (path === PATHS.photo) { if (!keys.ai) return err('not_configured'); return { items: [/label/i.test(body.hint) ? LABEL_SAMPLE : PHOTO_SAMPLE], confidence: 'medium' }; }
    if (path === PATHS.voice) { if (!keys.ai) return err('not_configured'); if (/restaurant/i.test(body.text)) return { items: [estimateDish(body.text)] }; return { items: [{ name: 'Egg, boiled', unit: 'piece', basis: 1, calories: 78, protein: 6.3, carbs: 0.6, fat: 5.3, allergens: ['eggs'], mayContain: [], defaultQty: 2, source: 'estimate' }, { name: 'Toast, white', unit: 'piece', basis: 1, calories: 80, protein: 2.7, carbs: 14, fat: 1, defaultQty: 2, source: 'estimate' }] }; }
    if (path === PATHS.estimate) { if (!keys.ai) return err('not_configured'); return { item: { ...estimateDish(body.text), source: 'estimate', name: String(body.text).slice(0, 50), via: '1 serving (stub)' } }; }
    if (path === PATHS.barcode) { if (!(keys.off || keys.fatsecret)) return err('not_configured'); const f = BARCODES[body.code]; return f ? { provider: keys.fatsecret ? 'fatsecret' : 'openfoodfacts', item: f } : err('not_found'); }
    if (path === PATHS.search) { if (!(keys.off || keys.fatsecret)) return err('not_configured'); const q = String(body.q).toLowerCase(); const hit = Object.values(BARCODES).filter((x) => x.name.toLowerCase().includes(q)); return { provider: 'openfoodfacts', items: hit }; }
    if (path === PATHS.recipe) { if (!keys.ai) return err('not_configured'); return { recipe: { name: 'Tomato lentils', servings: 4, ingredients: ['300 g red lentils', '400 g tinned tomatoes', '2 onions', '1 tbsp olive oil'] } }; }
    if (path === PATHS.plan || path === PATHS.swap) return err('upstream', 'dev server has no AI plan');
    return err('unknown');
  };
  t.calls = calls; return t;
}
