// Diet's settings page (Settings v2, SPEC §5 Diet): the rows that are Diet's own. The template (features/settings/template.js) adds the groups every
// app shares. Values come from the Diet engine (engines/diet prefs: calorie ring, keto view); the food profile (target, pace, diet type, allergies)
// is Diet's own approved setup (features/diet/setup.js), opened from here. The things you make open Diet's own pages.
import { cleanRing } from '../../engines/diet/read.js';
import { cleanKeto } from '../../engines/diet/micros.js';

const on = (s) => !!s.diet;
const pf = (s) => s.diet.prefs || {};
async function pref(s, key, next) {
  const before = pf(s)[key] || null;
  await s.diet.eng.prefs.set({ [key]: next }); s.diet.prefs = (await s.diet.eng.prefs.get()) || {};
  return async () => { await s.diet.eng.prefs.set({ [key]: before }); s.diet.prefs = (await s.diet.eng.prefs.get()) || {}; };
}
const ring = (s) => cleanRing(pf(s).ring), keto = (s) => cleanKeto(pf(s).keto);
const open = (a) => (s) => s.ctx.openApp('diet', a);
const go = (route) => (s) => s.ctx.goRoute(route);
const AUT034 = 'diet.auto.AUT-034';      // Diet's own rule, kept on the device (engines/diet/automations.js)

export const SETTINGS = {
  app: 'diet',
  help: 'Your goal and food profile, how Today’s ring looks, and what you track. This is an estimate, not medical advice.',
  soon: 'Weigh-in reminder, photo logging, voice logging, AI meal plan and swaps, recipes from a web page',
  groups: [
    { id: 'goals', title: 'Goals and food profile', help: 'Your daily target, how fast to go, what you eat and what you never eat. Allergies are never planned.', rows: [
      { id: 'target', kind: 'nav', label: 'Daily target, pace and diet type', icon: 'target', open: open('d.setup'), syn: 'calories goal lose gain vegetarian vegan protein macros' },
      { id: 'allergies', kind: 'nav', label: 'Allergies', icon: 'heart', open: open('d.sheet|allergies'), syn: 'nuts gluten milk avoid', value: (s) => (s.diet && s.diet.allergies ? (s.diet.allergies.none ? 'None' : s.diet.allergies.items.length ? s.diet.allergies.items.length + ' chosen' : '') : '') },
      { id: 'weekly', kind: 'nav', label: 'Weekly check', icon: 'clipboard-check', open: open('d.sheet|weekly'), syn: 'adjust target approve' },
    ] },
    { id: 'ring', title: 'Calorie ring', help: 'By meal splits Today’s ring into your meals; Single is one arc. The centre shows what is left or what you ate.', rows: [
      { id: 'ring-mode', kind: 'seg', label: 'Ring', owner: 'diet.ring.mode', show: on, opts: [['meal', 'By meal'], ['single', 'Single']], value: (s) => ring(s).mode, rec: 'meal', set: (s, v) => pref(s, 'ring', cleanRing({ ...ring(s), mode: v })) },
      { id: 'ring-centre', kind: 'seg', label: 'Ring centre', owner: 'diet.ring.centre', show: on, opts: [['left', 'Left'], ['eaten', 'Eaten of goal']], value: (s) => ring(s).centre, rec: 'left', set: (s, v) => pref(s, 'ring', cleanRing({ ...ring(s), centre: v })) },
    ] },
    { id: 'track', title: 'What you track', rows: [
      { id: 'keto', kind: 'toggle', label: 'Keto view', owner: 'diet.keto.on', show: on, syn: 'net carbs fibre low carb', value: (s) => keto(s).on, rec: false, set: (s, v) => pref(s, 'keto', { ...keto(s), on: v }) },
      { id: 'keto-limit', kind: 'pick', label: 'Net carbs a day', owner: 'diet.keto.limit', show: (s) => on(s) && keto(s).on, opts: () => Array.from({ length: 19 }, (_, i) => [10 + i * 5, `${10 + i * 5} g`]),
        value: (s) => keto(s).limit, rec: 20, set: (s, v) => pref(s, 'keto', cleanKeto({ ...keto(s), limit: +v })) },
      { id: 'units', kind: 'link', label: 'Units', to: 'region', row: 'system', where: 'Language and region', value: (s) => s.region.units.energy },
    ] },
    { id: 'services', title: '', rows: [{ id: 'services', kind: 'nav', label: 'Outside services', icon: 'layers', show: on, open: open('d.sheet|services'), syn: 'food database barcode usda key' }] },
  ],
  make: [
    { id: 'slots', kind: 'nav', label: 'Meals of the day', icon: 'utensils', open: go('diet-slots'), syn: 'breakfast lunch dinner snack times' },
    { id: 'library', kind: 'nav', label: 'My foods and recipes', icon: 'cooking-pot', open: go('diet-library'), syn: 'ingredients' },
    { id: 'habits', kind: 'nav', label: 'Habits', icon: 'target', open: open('d.sheet|habits') },
  ],
  rules: [
    { id: 'aut034', kind: 'rule', label: 'A meal plan that uses your pantry and fits your budget', owner: 'diet.auto.AUT-034', show: on, opts: [['do', 'Do it'], ['ask', 'Ask me'], ['off', 'Off']],
      value: (s) => s.diet.aut034 || 'off', rec: 'off', set: async (s, v) => { const was = s.diet.aut034 || 'off'; await s.hub.kv.set(AUT034, v); s.diet.aut034 = v; return async () => { await s.hub.kv.set(AUT034, was); s.diet.aut034 = was; }; } },
  ],
  data: [
    { id: 'backup', kind: 'nav', label: 'Save or restore', icon: 'download', open: go('diet-backup'), syn: 'backup file export import' },
    { id: 'original', kind: 'button', label: 'Restore original plans', icon: 'rotate-ccw', open: open('d.a.orig'), confirm: 'Brings back the meals, recipes and daily numbers you started with. Nothing is deleted.' },
    { id: 'reset', kind: 'danger', label: 'Delete Diet data', open: open('d.a.reset'), confirm: 'This removes your food history and the meals, recipes and foods you added, and puts your plan back to how it started. Grocery stock stays. You can undo it right after.' },
  ],
  about: [{ id: 'setup', kind: 'button', label: 'Run Diet setup again', open: open('d.setup'), syn: 'first run start' }],
  load: async (s) => {
    if (!s.hub || !s.hub.engine) return;
    try {
      const eng = await s.hub.engine('diet'), [prefs, allergies, aut] = await Promise.all([eng.prefs.get(), eng.allergies.get().catch(() => null), s.hub.kv.get(AUT034).catch(() => null)]);
      s.diet = { eng, prefs: prefs || {}, allergies, aut034: aut };
    } catch { s.diet = null; }
  },
};
