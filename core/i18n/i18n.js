// Words in the person's language. Every word a screen shows goes through t():
//   t('settings.language', 'Language')                         the key, then the English text (the source of truth: i18n/en is made from these)
//   t('todo.n_tasks', '{n, plural, one {# task} other {# tasks}}', { n })
// English needs no file: the text is in the call. Any other language is one table, i18n/<lang>.json (all areas merged by tools/i18n/build.js;
// the per-area files i18n/<lang>/<area>.json are what translators and reviewers work on). After launch (LANGUAGES_ON, current.js) doors/boot.js
// loads it BEFORE it imports the door, so even words an app builds when its module loads are translated (the after-launch steps:
// tools/i18n/README.md). A key with no translation yet shows the English.
// tools/check/i1-strings.js fails on a word on screen that does not come through here (rule I-1).
import { format } from './icu.js';
import { LANGS, CODES, langInfo, deviceLang } from './langs.js';
import { brandUrl } from '../brand.js';

export { LANGS, CODES, langInfo, deviceLang };
export { LANGUAGES_ON, lang, dir, locale, setLocale } from './current.js';
import { lang, locale, reset } from './current.js';
let table = null, pending = null;
// for tests and Settings: a language for this visit, without saving
export function use(code, words) { reset(CODES.includes(code) ? code : 'en'); table = words ? Object.assign({}, ...Object.values(words)) : null; pending = null; }

export function t(key, en, vars) {
  const msg = table && table[key] != null ? table[key] : en == null ? key : en;
  return format(msg, vars, locale());
}

// a list in the person's language: "Milk, Eggs, Bread" (en), "Milk, Eggs und Bread" (de), with the Arabic comma in Arabic; never .join(', ')
const LF = new Map();
// list(xs) "a, b, c"; list(xs, 'and') "a, b, and c"; list(xs, 'or') "a or b"
export function list(items, type = 'unit') {
  const a = [...(items || [])].map(String), l = locale(), k = l + type;
  let f = LF.get(k); if (!f) { try { f = new Intl.ListFormat(l, { type: type === 'and' ? 'conjunction' : type === 'or' ? 'disjunction' : 'unit', style: type === 'unit' ? 'short' : 'long' }); } catch { f = { format: (x) => x.join(type === 'and' ? ' and ' : type === 'or' ? ' or ' : ', ') }; } LF.set(k, f); }
  return f.format(a);
}

// the current language's table (once); resolves when it is in, or failed (then English shows). English loads nothing.
export function load() {
  const l = lang();
  if (l === 'en' || table || typeof fetch !== 'function') return Promise.resolve();
  if (!pending) pending = fetch(brandUrl(`i18n/${l}.json`)).then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((tb) => { table = tb && typeof tb === 'object' ? tb : {}; });
  return pending;
}
export const ready = load;
export const loaded = () => lang() === 'en' || !!table;

// the page's lang and dir (doors/look-boot.js sets them before the first paint from the same key)
export function apply(doc = globalThis.document) {
  if (!doc) return;
  const l = lang(), el = doc.documentElement;
  el.setAttribute('lang', l); el.setAttribute('dir', dir(l)); el.setAttribute('data-script', langInfo(l).script);
}
// a new language: saved on this device at once; the account copy is features/settings/lang-store.js. The page reloads so every screen,
// cached chunk and date is drawn again in the new language (the simplest way to be sure nothing is left in the old one).
export function setLang(code, { reload = true } = {}) {
  const c = CODES.includes(code) ? code : 'en';
  try { globalThis.localStorage?.setItem('hub.lang', c); } catch { /* this visit only */ }
  reset(c); table = null; pending = null;
  apply();
  if (reload && globalThis.location && typeof globalThis.location.reload === 'function') globalThis.location.reload();
  return c;
}
