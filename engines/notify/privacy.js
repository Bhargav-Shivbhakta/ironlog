// What a lock screen may show. Rule: weight, money, health, allergen names and skin details never leave the app. Full text is for inside the app only.
// Two layers: (1) private apps and notices marked `sensitive` always get generic words; (2) any other text is scanned and falls back to generic words if it trips.
import { APPS, HOME } from './config.js';
import { generic } from './tone.js';
import { BRAND } from '../../core/brand.js';

const CURRENCY = /[£$€₹¥]|\b(?:usd|gbp|eur|inr|rs\.?|rupees?|dollars?|pounds?|euros?)\b/i;
const MEASURE = /\d\s*(?:kg|kgs|lb|lbs|st|stone|kcal|cal|calories|bpm|mmhg|mg|mcg|iu|%|units?)\b/i;
const WORDS = /\b(?:weigh\w*|weight|bmi|body\s?fat|calories?|kcal|macros?|protein|allerg\w*|gluten|lactose|peanuts?|nuts?|dairy|egg|eggs|soy|wheat|sesame|shellfish|fish|acne|rash|eczema|psoriasis|breakout|mole|sunburn|blood|insulin|diabet\w*|pill|pills|tablets?|medic\w*|dose|doses|injur\w*|pain|period|pregnan\w*|symptoms?|doctor|clinic|therapy|bill|bills|balance|overdraft|salary|wage|debt|loan|rent|mortgage|invoice|tax|savings?|paid|owe|owed|price|budget)\b/i;
export const sensitiveText = (t) => { const s = String(t || ''); return CURRENCY.test(s) || MEASURE.test(s) || WORDS.test(s); };

export const appName = (app) => (APPS[app] && APPS[app].name) || BRAND.name;
export const isPrivate = (n) => !!n.sensitive || !!(APPS[n.app] && APPS[n.app].private);
// May this notice's own title/body appear on a lock screen? Never for private ones; otherwise only if the person allowed titles AND the text is clean.
// A notice can supply its own safe words in `lock`; those are scanned too.
export function lockText(n, { tone = 'gentle', showTitles = false } = {}) {
  const g = generic(n.priority, tone, appName(n.app));
  if (isPrivate(n)) return { ...g, title: HOME, private: true };      // even the app's name stays off the lock screen: "Budget" or "Skin" already says something
  const own = n.lock && (n.lock.title || n.lock.body) ? n.lock : showTitles ? { title: n.title, body: n.body } : null;
  if (!own || sensitiveText(own.title) || sensitiveText(own.body)) return { ...g, private: false };
  return { title: own.title || g.title, body: own.body || '', private: false };
}
// A bundle always uses generic words: it mixes apps.
export const bundleLock = (line) => ({ title: HOME, body: line, private: true });
// Used by the sending side as a last check: throws if a message headed for a lock screen carries something sensitive.
export function assertLockSafe(msg, notices) {
  const bad = sensitiveText(msg.title) || sensitiveText(msg.body);
  if (!bad) return true;
  const own = notices.every((n) => !isPrivate(n)) && notices.every((n) => n.lock);   // a source-written safe line that still trips is refused
  throw new Error('notify.privacy: lock text trips the scanner' + (own ? ' (source wording)' : ''));
}
