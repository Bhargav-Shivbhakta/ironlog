// Categories: a name, a colour and a list of words; a block belongs to the first category whose word it contains.
// Ported from assets/schedcats.js (categorize, pins, "=exact" words, your own categories before the built-in ones, the chip click rule).
// Changed on purpose: the built-in list is general (it was one person's courses and shops); the six main ones use the approved widget's colours (one per app);
// the lists and hidden set are passed in, not kept in module state or localStorage.
export const DEFAULTS = [
  { key: 'sleep', label: 'Sleep', color: 'var(--color-graphic)', words: ['=sleep', 'bedtime', 'nap'] },
  { key: 'free', label: 'Free', color: 'var(--color-graphic)', words: ['free time', 'flexible', 'open time', 'buffer', '=break', 'coffee break', 'tea break'] },      // "break" alone would also catch "Breakfast"
  { key: 'event', label: 'Events', color: 'var(--app-calendar-graphic)', words: ['appointment', 'dentist', 'doctor', 'haircut', 'concert', 'flight', 'party', 'wedding'] },
  { key: 'training', label: 'Training', color: 'var(--app-training-graphic)', words: ['gym', 'workout', 'work out', 'run', 'running', 'jog', 'lift', 'weights', 'yoga', 'pilates', 'cardio', 'swim', 'cycling', 'bike', 'hiit', 'stretch', 'mobility', 'training', 'walk'] },
  { key: 'meal', label: 'Meals', color: 'var(--app-diet-graphic)', words: ['breakfast', 'lunch', 'dinner', 'brunch', 'snack', 'supper', 'meal', 'eat'] },
  { key: 'chore', label: 'Chores', color: 'var(--app-chores-graphic)', words: ['laundry', 'tidy', 'clean', 'dishes', 'dishwashing', 'vacuum', 'trash', 'bins', 'chore', 'groceries', 'errand', 'declutter'] },
  { key: 'self', label: 'Self-care', color: 'var(--app-skin-graphic)', words: ['skin', 'skincare', 'shower', 'wind down', 'meditat', 'journal', 'get ready', 'bath', 'prepare for sleep'] },
  { key: 'study', label: 'Study', color: 'var(--app-todo-graphic)', words: ['study', 'homework', 'revision', 'revise', 'lecture', 'class', 'learn', 'course'] },
  { key: 'work', label: 'Work', color: 'var(--app-today-graphic)', words: ['work', 'deep work', 'meeting', 'focus', 'email', 'admin', 'project', 'call', 'standup', 'report', 'review'] },
  { key: 'other', label: 'Other', color: 'var(--color-graphic)', words: [] },
];
// One icon per category (rating gap 10), from the kit's sprite; your own categories get "tag" unless they chose one of these
// (all are in the shell's own sprite in the release build, so a door never fetches the second sprite file just to draw them)
export const ICONS = { sleep: 'moon', free: 'timer', event: 'calendar-days', training: 'dumbbell', meal: 'cooking-pot', chore: 'spray-can', self: 'sparkles', study: 'notebook-pen', work: 'target', other: 'tag' };
export const ICON_CHOICES = [...new Set(Object.values(ICONS))];
// rows that come from another app carry the app's name as their category
export const APP_ICONS = { chores: 'spray-can', budget: 'receipt', todo: 'list-checks', tasks: 'list-checks', grocery: 'shopping-basket', water: 'droplet', diet: 'cooking-pot', training: 'dumbbell', skin: 'sparkles', calendar: 'calendar-days' };
export const iconOf = (c) => (c && ICON_CHOICES.includes(c.icon) ? c.icon : (c && (ICONS[c.key] || APP_ICONS[c.key])) || 'tag');
// the order the chips show in (the first six are the approved widget's)
export const ORDER = ['work', 'meal', 'training', 'self', 'chore', 'event', 'study', 'sleep', 'free', 'other'];

const rxCache = new Map();
function wordRegex(w) {
  if (rxCache.has(w)) return rxCache.get(w);
  let p = String(w).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/#/g, '\\d');
  if (/^\w/.test(p)) p = '\\b' + p;
  const rx = new RegExp(p); rxCache.set(w, rx); return rx;
}
// the full list: built-ins with the person's edits (label, colour, words), then their own categories in creation order
export function allOf(saved = {}, customOrder = []) {
  const out = DEFAULTS.map((b) => { const o = saved[b.key] || {}; return { key: b.key, builtin: true, label: o.label || b.label, color: o.color || b.color, words: Array.isArray(o.words) ? o.words : b.words.slice(), ...(o.icon ? { icon: o.icon } : {}) }; });
  customOrder.forEach((k) => { const o = saved[k]; if (!o) return; out.push({ key: k, builtin: false, label: o.label || 'New category', color: o.color || '#0EA5E9', words: Array.isArray(o.words) ? o.words : [], ...(o.icon ? { icon: o.icon } : {}) }); });
  return out;
}
export const listOf = (cats, order = ORDER) => cats.slice().sort((x, y) => { const ix = order.indexOf(x.key), iy = order.indexOf(y.key); return (ix < 0 ? 99 : ix) - (iy < 0 ? 99 : iy); });
export const metaOf = (cats, key) => { const c = cats.find((x) => x.key === key) || cats.find((x) => x.key === 'other'); return { key: c.key, label: c.label, color: c.color }; };
// live categorize: a block you filed by hand (pins), then exact words ("=sleep"), then your own categories, then the built-in ones in order
export function categorize(activity, cats, pins = {}) {
  const a = String(activity || '').trim().toLowerCase();
  if (!a) return 'other';
  if (pins[a] && cats.some((c) => c.key === pins[a])) return pins[a];
  for (const c of cats) if (c.words.some((w) => w.charAt(0) === '=' && w.slice(1).trim().toLowerCase() === a)) return c.key;
  const ordered = cats.filter((c) => !c.builtin).concat(cats.filter((c) => c.builtin));
  for (const c of ordered) {
    if (c.key === 'other') continue;
    if (c.words.some((w) => w && w.charAt(0) !== '=' && wordRegex(w).test(a))) return c.key;
  }
  return 'other';
}
// chip click (live chipClick): with nothing hidden, show only that one; otherwise toggle it; everything hidden means show all
export function chipClick(hidden, key, presentKeys, allKeys) {
  let h = new Set(hidden);
  if (!h.size) h = new Set((presentKeys || allKeys).filter((k) => k !== key));
  else if (h.has(key)) h.delete(key); else h.add(key);
  if (presentKeys && presentKeys.every((k) => h.has(k))) h.clear();
  return h;
}
export const onlyKey = (allKeys, key) => new Set(allKeys.filter((k) => k !== key));
// which blocks may move when one is missed (AUT-050): never events, sleep or fixed meals; the person can change it per category
export const CAN_MOVE = { work: true, training: true, chore: true, study: true, self: false, meal: false, event: false, sleep: false, free: false, other: true };
