// The person's language and Intl locale, and nothing else: small enough for core/region and the first paint (the translator is i18n.js).
// CEO 2026-12-26: Wrenna launches in English; the other 11 languages come after launch, app by app. Until LANGUAGES_ON is true nobody gets another
// language by accident (no device default, and there is no Language row yet), so every screen and every date is exactly as it is at launch.
import { CODES, langInfo, deviceLang } from './langs.js';

export const LANGUAGES_ON = false;
const KEY = 'hub.lang';
const ls = () => { try { return globalThis.localStorage || null; } catch { return null; } };
let cur = null, loc = null;
// the chosen language (Settings › Language and region, kept per person and synced), else the device's when we speak it, else English
export function lang() {
  if (cur) return cur;
  if (!LANGUAGES_ON) { cur = 'en'; return cur; }
  let saved = null; try { saved = ls()?.getItem(KEY) || null; } catch { /* none */ }
  cur = CODES.includes(saved) ? saved : deviceLang();
  return cur;
}
export const dir = (code = lang()) => langInfo(code).dir;
// the Intl locale for plurals and digits: the region's tag when it is for this language (hub.locale, written by core/region), else the language
export function locale() {
  if (loc) return loc;
  const l = lang(); let tag = null; try { tag = ls()?.getItem('hub.locale') || null; } catch { /* none */ }
  loc = tag && tag.split('-')[0] === l.split('-')[0] ? tag : l;
  return loc;
}
export function setLocale(tag) { loc = tag || null; }
export function reset(code = null) { cur = code; loc = null; }
