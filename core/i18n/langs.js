// The 12 languages Wrenna ships in (CEO 2026-12-26, docs/DECISIONS.md). Each is named in its own language in Settings.
// code: our catalogue folder (i18n/<code>/), the BCP 47 language Intl uses. dir: writing direction. region: the region a person who speaks it
// most often lives in, used when their device names no region (core/region/region.js). script: for the font stack (design/kit/i18n.css).
export const LANGS = [
  { code: 'en', name: 'English', english: 'English', dir: 'ltr', region: 'US', script: 'latn' },
  { code: 'es', name: 'Español', english: 'Spanish', dir: 'ltr', region: 'ES', script: 'latn' },
  { code: 'fr', name: 'Français', english: 'French', dir: 'ltr', region: 'FR', script: 'latn' },
  { code: 'de', name: 'Deutsch', english: 'German', dir: 'ltr', region: 'DE', script: 'latn' },
  { code: 'pt', name: 'Português (Brasil)', english: 'Portuguese (Brazil)', dir: 'ltr', region: 'BR', script: 'latn' },
  { code: 'it', name: 'Italiano', english: 'Italian', dir: 'ltr', region: 'IT', script: 'latn' },
  { code: 'hi', name: 'हिन्दी', english: 'Hindi', dir: 'ltr', region: 'IN', script: 'deva' },
  { code: 'te', name: 'తెలుగు', english: 'Telugu', dir: 'ltr', region: 'IN', script: 'telu' },
  { code: 'ja', name: '日本語', english: 'Japanese', dir: 'ltr', region: 'JP', script: 'jpan' },
  { code: 'ko', name: '한국어', english: 'Korean', dir: 'ltr', region: 'KR', script: 'kore' },
  { code: 'zh-Hans', name: '简体中文', english: 'Chinese (Simplified)', dir: 'ltr', region: 'CN', script: 'hans' },
  { code: 'ar', name: 'العربية', english: 'Arabic', dir: 'rtl', region: 'SA', script: 'arab' },
];
export const CODES = LANGS.map((l) => l.code);
export const langInfo = (code) => LANGS.find((l) => l.code === code) || LANGS[0];

// a device language tag -> one of ours, or null. zh-TW / zh-HK (Traditional Chinese) are not shipped, so they are not matched to zh-Hans.
export function match(tag) {
  const t = String(tag || '').replace('_', '-'), low = t.toLowerCase(), base = low.split('-')[0];
  if (base === 'zh') return /hant|-tw|-hk|-mo/.test(low) ? null : 'zh-Hans';
  return CODES.includes(base) ? base : null;
}
// the first of the device's languages we speak, else English (CEO: default to the device language when it is supported)
export function deviceLang(list = (typeof navigator !== 'undefined' && (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language])) || []) {
  for (const tag of list) { const m = match(tag); if (m) return m; }
  return 'en';
}
