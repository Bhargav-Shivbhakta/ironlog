// Language and region (Settings v2, SPEC §4 "Language and region"): the ONE place for region, time zone, date format, first day of the week,
// units, currency and number format. Every app reads these helpers; no app keeps its own copy (LAUNCH A16). The time format stays in
// core/ui/time-text.js (localStorage hub.hours), so a time of day is written one way everywhere.
// The person's choices are kept on the device as JSON (localStorage `hub.region`) so a first paint can read them at once; the account's copy is
// settings/region (features/settings/region-store.js). Pure apart from that one read; node tests pass the choices in.

import { setWeekStart } from '../../engines/time/civil.js';          // the apps that follow the first day of the week read it there (startOfWeek)
import { lang as chosenLang, setLocale } from '../i18n/current.js';
import { langInfo } from '../i18n/langs.js';
// Languages (CEO 2026-12-26): in English every text below is written exactly as before. In any other language the names, the order, the
// separators, the digits and the units come from Intl for the person's locale: their language with their region (de-AT, ar-SA, hi-IN), and the
// Arabic-Indic, Devanagari or Telugu digits when they choose them or the locale uses them by default (ar-SA does; hi-IN and ar-AE do not).

export const REGIONS = [
  // id, name, locale, currency, measurement system, date format
  ['US', 'United States', 'en-US', 'USD', 'us', 'med'], ['GB', 'United Kingdom', 'en-GB', 'GBP', 'uk', 'dmy-med'], ['IE', 'Ireland', 'en-IE', 'EUR', 'metric', 'dmy-med'],
  ['CA', 'Canada', 'en-CA', 'CAD', 'metric', 'med'], ['AU', 'Australia', 'en-AU', 'AUD', 'metric', 'dmy-med'], ['NZ', 'New Zealand', 'en-NZ', 'NZD', 'metric', 'dmy-med'],
  ['IN', 'India', 'en-IN', 'INR', 'metric', 'dmy-med'], ['DE', 'Germany', 'de-DE', 'EUR', 'metric', 'dmy-med'], ['FR', 'France', 'fr-FR', 'EUR', 'metric', 'dmy-med'],
  ['SG', 'Singapore', 'en-SG', 'SGD', 'metric', 'dmy-med'],
  // the regions of the 12 launch languages
  ['ES', 'Spain', 'es-ES', 'EUR', 'metric', 'dmy-med'], ['MX', 'Mexico', 'es-MX', 'MXN', 'metric', 'dmy-med'], ['BR', 'Brazil', 'pt-BR', 'BRL', 'metric', 'dmy-med'],
  ['PT', 'Portugal', 'pt-PT', 'EUR', 'metric', 'dmy-med'], ['IT', 'Italy', 'it-IT', 'EUR', 'metric', 'dmy-med'], ['AT', 'Austria', 'de-AT', 'EUR', 'metric', 'dmy-med'],
  ['CH', 'Switzerland', 'de-CH', 'CHF', 'metric', 'dmy-med'], ['BE', 'Belgium', 'fr-BE', 'EUR', 'metric', 'dmy-med'], ['JP', 'Japan', 'ja-JP', 'JPY', 'metric', 'iso'],
  ['KR', 'South Korea', 'ko-KR', 'KRW', 'metric', 'iso'], ['CN', 'China', 'zh-CN', 'CNY', 'metric', 'iso'], ['SA', 'Saudi Arabia', 'ar-SA', 'SAR', 'metric', 'dmy-med'],
  ['AE', 'United Arab Emirates', 'ar-AE', 'AED', 'metric', 'dmy-med'], ['EG', 'Egypt', 'ar-EG', 'EGP', 'metric', 'dmy-med'],
];
// every currency Budget had (engines/budget/core.js CURRENCIES): nothing lost when the choice moved here
export const CURRENCIES = [['USD', 'US dollar ($)'], ['EUR', 'Euro (€)'], ['GBP', 'British pound (£)'], ['CAD', 'Canadian dollar ($)'], ['AUD', 'Australian dollar ($)'], ['NZD', 'New Zealand dollar ($)'],
  ['INR', 'Indian rupee (₹)'], ['JPY', 'Japanese yen (¥)'], ['CHF', 'Swiss franc (CHF)'], ['SEK', 'Swedish krona (kr)'], ['NOK', 'Norwegian krone (kr)'], ['DKK', 'Danish krone (kr)'], ['MXN', 'Mexican peso ($)'],
  ['BRL', 'Brazilian real (R$)'], ['ZAR', 'South African rand (R)'], ['SGD', 'Singapore dollar ($)'], ['AED', 'UAE dirham (AED)'],
  ['KRW', 'South Korean won (₩)'], ['CNY', 'Chinese yuan (¥)'], ['SAR', 'Saudi riyal (SAR)'], ['EGP', 'Egyptian pound (EGP)']];
export const DATE_FORMATS = [['med', 'Wed, Dec 23, 2026'], ['dmy-med', 'Wed, 23 Dec 2026'], ['mdy', '12/23/2026'], ['dmy', '23/12/2026'], ['iso', '2026-12-23']];
export const NUMBER_FORMATS = [['1,234.56', '1,234.56'], ['1.234,56', '1.234,56'], ['1 234,56', '1 234,56'], ['auto', 'As the language writes it']];
// digits: the locale's own (auto), always 0-9, or the language's native digits (only Arabic, Hindi and Telugu have them)
export const NATIVE_DIGITS = { ar: 'arab', hi: 'deva', te: 'telu' };
export const DIGITS = [['auto', 'Automatic'], ['latn', '0123456789'], ['native', 'Native']];
export const WEEK_STARTS = [['sun', 'Sunday'], ['mon', 'Monday'], ['sat', 'Saturday']];
export const SYSTEMS = [['metric', 'Metric'], ['us', 'US'], ['uk', 'UK']];
// one unit kind -> [choices, the unit each system uses]
export const UNITS = {
  body: { label: 'Body weight', opts: ['kg', 'lb', 'st'], metric: 'kg', us: 'lb', uk: 'st' },
  gym: { label: 'Gym weights', opts: ['kg', 'lb'], metric: 'kg', us: 'lb', uk: 'kg' },
  dist: { label: 'Distance', opts: ['km', 'mi'], metric: 'km', us: 'mi', uk: 'mi' },
  energy: { label: 'Food energy', opts: ['kcal', 'kJ'], metric: 'kcal', us: 'kcal', uk: 'kcal' },
  food: { label: 'Food amounts', opts: ['g', 'oz'], metric: 'g', us: 'oz', uk: 'g' },
  drink: { label: 'Drinks', opts: ['ml', 'fl oz'], metric: 'ml', us: 'fl oz', uk: 'ml' },
  temp: { label: 'Temperature', opts: ['°C', '°F'], metric: '°C', us: '°F', uk: '°C' },
  wind: { label: 'Wind', opts: ['km/h', 'mph'], metric: 'km/h', us: 'mph', uk: 'mph' },
};
// a few zones people pick by hand ("Set time zone automatically" off); the device's own zone is always offered too
export const ZONES = [['America/Los_Angeles', 'Los Angeles (PT)'], ['America/Denver', 'Denver (MT)'], ['America/Chicago', 'Chicago (CT)'], ['America/New_York', 'New York (ET)'], ['Europe/London', 'London'],
  ['Europe/Dublin', 'Dublin'], ['Europe/Paris', 'Paris'], ['Europe/Berlin', 'Berlin'], ['Asia/Kolkata', 'Kolkata (IST)'], ['Asia/Singapore', 'Singapore'], ['Asia/Tokyo', 'Tokyo (JST)'], ['Australia/Sydney', 'Sydney (AET)'], ['Pacific/Auckland', 'Auckland']];

const KEY = 'hub.region';
const byId = (id) => REGIONS.find((r) => r[0] === id);
const store = () => { try { return globalThis.localStorage || null; } catch { return null; } };
const deviceLang = () => (typeof navigator !== 'undefined' && (navigator.languages?.[0] || navigator.language)) || 'en-US';      // the browser's own (core/region/now.js locale() is the chosen one)
// the region this device's language points to, when it is one of ours (en-GB -> GB), else the United States
export function deviceRegion(lang = deviceLang()) {
  const m = /[-_]([A-Za-z]{2})\b/.exec(lang || ''); const id = m && m[1].toUpperCase(); if (byId(id)) return id;
  const base = String(lang || '').slice(0, 2).toLowerCase(), own = { de: 'DE', fr: 'FR', es: 'ES', pt: 'BR', it: 'IT', hi: 'IN', te: 'IN', ja: 'JP', ko: 'KR', zh: 'CN', ar: 'SA' }[base];
  return own || 'US';
}
// the first day of the week a locale uses (Intl week info where the browser has it; else CLDR's answer for our regions)
const SUNDAY = new Set(['US', 'CA', 'JP', 'KR', 'IN', 'BR', 'MX', 'SA', 'CN', 'IL', 'PH', 'ZA']), SATURDAY = new Set(['EG', 'AE_OLD']);
export function localeWeekStart(tag, regionId) {
  try { const L = new Intl.Locale(tag), w = (L.getWeekInfo && L.getWeekInfo()) || L.weekInfo; if (w && w.firstDay) return w.firstDay === 7 ? 'sun' : w.firstDay === 6 ? 'sat' : 'mon'; } catch { /* old browser */ }
  return SUNDAY.has(regionId) ? 'sun' : SATURDAY.has(regionId) ? 'sat' : 'mon';
}
// the Intl locale for a language, a region and a digits choice: en keeps the region's own tag (as it always did)
export function localeTag(language, regionId, digits = 'auto') {
  const r = byId(regionId) || byId('US');
  if (!language || language === 'en') return r[2];
  const base = language === 'zh-Hans' ? 'zh-Hans' : language, nu = digits === 'latn' ? 'latn' : digits === 'native' ? NATIVE_DIGITS[language] : null;
  return `${base}-${r[0]}${nu ? '-u-nu-' + nu : ''}`;
}

// the recommended value of every choice for a region (what a person who changes nothing gets)
export function defaults(regionId = deviceRegion(), language = chosenLang()) {
  const r = byId(regionId) || byId('US'), sys = r[4], en = !language || language === 'en';
  // English: exactly the recommendations it always had. Another language: the locale writes dates, numbers and weeks its own way.
  return { region: r[0], tzAuto: true, tz: '', dateFormat: en ? r[5] : 'med', weekStart: en ? 'mon' : localeWeekStart(localeTag(language, r[0]), r[0]), system: sys, perUnit: true, units: unitsOf(sys),
    currency: r[3], digits: 'auto', number: !en ? 'auto' : /^(de|fr|en-IE|en-IN)/.test(r[2]) ? (r[2].startsWith('fr') ? '1 234,56' : r[2].startsWith('de') ? '1.234,56' : '1,234.56') : '1,234.56' };
}
export const unitsOf = (sys) => Object.fromEntries(Object.entries(UNITS).map(([k, u]) => [k, u[sys] || u.metric]));
// saved choices on top of the region's recommended ones; anything unknown falls back
export function resolve(saved = {}, language = chosenLang()) {
  const s = saved && typeof saved === 'object' ? saved : {}, d = defaults(byId(s.region) ? s.region : undefined, language), sys = SYSTEMS.some((x) => x[0] === s.system) ? s.system : d.system;
  const units = { ...unitsOf(sys) };
  if (s.perUnit !== false) for (const k of Object.keys(UNITS)) if (s.units && UNITS[k].opts.includes(s.units[k])) units[k] = s.units[k];
  const pick = (v, list, def) => (list.some((x) => x[0] === v) ? v : def);
  return { region: d.region, tzAuto: s.tzAuto !== false, tz: typeof s.tz === 'string' ? s.tz : '', dateFormat: pick(s.dateFormat, DATE_FORMATS, d.dateFormat), weekStart: pick(s.weekStart, WEEK_STARTS, d.weekStart),
    system: sys, perUnit: s.perUnit !== false, units, currency: pick(s.currency, CURRENCIES, d.currency), number: pick(s.number, NUMBER_FORMATS, d.number),
    digits: pick(s.digits, DIGITS, 'auto'), language: language || 'en', locale: localeTag(language, d.region, pick(s.digits, DIGITS, 'auto')) };
}
let memo = null, memoRaw = null;
export function read() {
  let raw = null; try { raw = store()?.getItem(KEY) || null; } catch { /* none */ }
  if (memo && raw === memoRaw) return memo;
  let saved = {}; try { saved = raw ? JSON.parse(raw) : {}; } catch { saved = {}; }
  memoRaw = raw; memo = resolve(saved); setWeekStart(memo.weekStart); setLocale(memo.locale); return memo;
}
// the saved choices only (what the account keeps)
export function saved() { try { return JSON.parse(store()?.getItem(KEY) || '{}') || {}; } catch { return {}; } }
export function keep(next) {
  const clean = next && typeof next === 'object' ? next : {};
  try { const s = store(); if (s) { if (Object.keys(clean).length) s.setItem(KEY, JSON.stringify(clean)); else s.removeItem(KEY); s.setItem('hub.locale', resolve(clean).locale); } } catch { /* this visit only */ }
  setLocale(resolve(clean).locale);
  memo = null;
  setWeekStart(resolve(clean).weekStart);
  try { globalThis.dispatchEvent?.(new CustomEvent('hub:region', { detail: resolve(clean) })); } catch { /* no window (tests) */ }
  return resolve(clean);
}
export const regionName = (id) => (byId(id) || byId('US'))[1];
export const languageDir = (code = chosenLang()) => langInfo(code).dir;
export const unit = (kind, r = read()) => r.units[kind] || UNITS[kind]?.metric;
export const weekStart = (r = read()) => r.weekStart;

// ----- writing numbers, dates and amounts -----
const SEP = { '1,234.56': [',', '.'], '1.234,56': ['.', ','], '1 234,56': [' ', ','] };
const NFS = new Map();
const nfmt = (loc, o) => { const k = loc + JSON.stringify(o); let f = NFS.get(k); if (!f) { try { f = new Intl.NumberFormat(loc, o); } catch { f = new Intl.NumberFormat('en', o); } NFS.set(k, f); } return f; };
const intl = (r) => r.language && r.language !== 'en';
// 0-9 -> the locale's digits (for the few texts we put together ourselves: 12/23/2026, 11 st 6 lb)
const DIGIT0 = { arab: 0x0660, deva: 0x0966, telu: 0x0C66 };
export function localDigits(text, r = read()) {
  if (!intl(r)) return String(text);
  let nu = null; try { nu = new Intl.NumberFormat(r.locale).resolvedOptions().numberingSystem; } catch { /* latn */ }
  const z = DIGIT0[nu]; return z ? String(text).replace(/[0-9]/g, (d) => String.fromCharCode(z + +d)) : String(text);
}
export function numberText(n, digits = 0, r = read()) {
  if (!Number.isFinite(n)) return '—';
  if (intl(r) && r.number === 'auto') return nfmt(r.locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n).replace('-', '−');
  if (intl(r)) { const [g, d] = SEP[r.number] || SEP['1,234.56'], neg = n < 0, fixed = Math.abs(n).toFixed(digits), [int, frac] = fixed.split('.'); return localDigits((neg && Number(fixed) !== 0 ? '−' : '') + int.replace(/\B(?=(\d{3})+(?!\d))/g, g) + (frac ? d + frac : ''), r); }
  const [g, d] = SEP[r.number] || SEP['1,234.56'], neg = n < 0, fixed = Math.abs(n).toFixed(digits), [int, frac] = fixed.split('.');
  return (neg && Number(fixed) !== 0 ? '−' : '') + int.replace(/\B(?=(\d{3})+(?!\d))/g, g) + (frac ? d + frac : '');
}
const dateParts = (key) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(key || ''); return m ? { y: +m[1], mo: +m[2], d: +m[3] } : null; };
const toKey = (x) => (x instanceof Date ? `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` : String(x || ''));
const F = new Map();
const fmt = (locale, o) => { const k = locale + JSON.stringify(o); let f = F.get(k); if (!f) { try { f = new Intl.DateTimeFormat(locale, { ...o, timeZone: 'UTC' }); } catch { f = new Intl.DateTimeFormat('en-US', { ...o, timeZone: 'UTC' }); } F.set(k, f); } return f; };
// "2026-12-23" (or a Date) -> "Wed, Dec 23, 2026" in the person's date format. o: {weekday: true, year: true}
export function dateText(x, o = {}, r = read()) {
  const p = dateParts(toKey(x)); if (!p) return '';
  const utc = Date.UTC(p.y, p.mo - 1, p.d), wd = o.weekday !== false, yr = o.year !== false, z = (v) => String(v).padStart(2, '0');
  if (r.dateFormat === 'iso' && !intl(r)) return `${p.y}-${z(p.mo)}-${z(p.d)}`;
  if (intl(r)) {
    // the locale's names, order and digits ("Mi., 23. Dez. 2026", "٢٣ ديسمبر ٢٠٢٦", "2026年12月23日(水)"); the numeric choices keep their order
    if (r.dateFormat === 'iso') return localDigits(`${p.y}-${z(p.mo)}-${z(p.d)}`, r);
    if (r.dateFormat === 'mdy' || r.dateFormat === 'dmy') return localDigits(r.dateFormat === 'mdy' ? (yr ? `${p.mo}/${p.d}/${p.y}` : `${p.mo}/${p.d}`) : (yr ? `${p.d}/${p.mo}/${p.y}` : `${p.d}/${p.mo}`), r);
    return fmt(r.locale, { ...(wd ? { weekday: 'short' } : {}), day: 'numeric', month: 'short', ...(yr ? { year: 'numeric' } : {}) }).format(utc);
  }
  if (r.dateFormat === 'mdy') return yr ? `${p.mo}/${p.d}/${p.y}` : `${p.mo}/${p.d}`;
  if (r.dateFormat === 'dmy') return yr ? `${p.d}/${p.mo}/${p.y}` : `${p.d}/${p.mo}`;
  // the names from Intl, the order and the commas ours: the same words on every browser ("Wed, Dec 23, 2026" or "Wed, 23 Dec 2026")
  const part = (o) => fmt('en-US', o).format(utc), w = wd ? part({ weekday: 'short' }) + ', ' : '', mon = part({ month: 'short' });
  return r.dateFormat === 'med' ? `${w}${mon} ${p.d}${yr ? ', ' + p.y : ''}` : `${w}${p.d} ${mon}${yr ? ' ' + p.y : ''}`;
}
const LB = 0.45359237;
// a weight in kg -> text in the person's unit, e.g. 10 (kg) -> "10 kg" | "22 lb" | "1 st 8 lb"; kind 'body' or 'gym'
export function weightText(kg, kind = 'body', r = read()) {
  if (!Number.isFinite(kg)) return '—';
  const u = unit(kind, r);
  if (intl(r) && u !== 'st') { const v = u === 'lb' ? Math.round(kg / LB) : Math.round(kg * 10) / 10; return unitText(v, u === 'lb' ? 'pound' : 'kilogram', Number.isInteger(v) ? 0 : 1, r); }
  if (u === 'lb') return numberText(Math.round(kg / LB), 0, r) + ' lb';
  if (u === 'st') { const lb = Math.round(kg / LB); return localDigits(`${Math.floor(lb / 14)} st ${lb % 14} lb`, r); }
  return numberText(Math.round(kg * 10) / 10, Number.isInteger(Math.round(kg * 10) / 10) ? 0 : 1, r) + ' kg';
}
// a number with its unit in the locale's words ("٧٢٫٥ كغم", "72,5 kg"); English keeps the app's own "72.5 kg"
export function unitText(v, intlUnit, digits = 0, r = read()) { return nfmt(r.locale, { style: 'unit', unit: intlUnit, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v).replace('-', '−'); }
export const distanceText = (km, r = read()) => (!Number.isFinite(km) ? '—' : intl(r) ? (unit('dist', r) === 'mi' ? unitText(km * 0.621371, 'mile', 1, r) : unitText(km, 'kilometer', 1, r)) : unit('dist', r) === 'mi' ? numberText(km * 0.621371, 1, r) + ' mi' : numberText(km, 1, r) + ' km');
// Intl has no kilocalorie or kilojoule: these stay as written until the catalogue's words come in after launch (i18n/en common.unit_kcal)
export const energyText = (kcal, r = read()) => (!Number.isFinite(kcal) ? '—' : unit('energy', r) === 'kJ' ? numberText(Math.round(kcal * 4.184), 0, r) + ' kJ' : numberText(Math.round(kcal), 0, r) + ' kcal');
export const drinkText = (ml, r = read()) => (!Number.isFinite(ml) ? '—' : intl(r) ? (unit('drink', r) === 'fl oz' ? unitText(Math.round(ml / 29.5735), 'fluid-ounce', 0, r) : unitText(Math.round(ml), 'milliliter', 0, r)) : unit('drink', r) === 'fl oz' ? numberText(Math.round(ml / 29.5735), 0, r) + ' fl oz' : numberText(Math.round(ml), 0, r) + ' ml');
export const tempText = (c, r = read()) => (!Number.isFinite(c) ? '—' : localDigits(Math.round(unit('temp', r) === '°F' ? c * 9 / 5 + 32 : c), r) + '°');
export const windText = (kmh, r = read()) => (!Number.isFinite(kmh) ? '—' : intl(r) ? unitText(Math.round(unit('wind', r) === 'mph' ? kmh * 0.621371 : kmh), unit('wind', r) === 'mph' ? 'mile-per-hour' : 'kilometer-per-hour', 0, r) : unit('wind', r) === 'mph' ? `${Math.round(kmh * 0.621371)} mph` : `${Math.round(kmh)} km/h`);
// names of months and weekdays from Intl, never from a list in an app (month 1-12; weekday 0 = Sunday); style 'long' | 'short' | 'narrow'
export const monthName = (m, style = 'long', r = read()) => fmt(intl(r) ? r.locale : 'en-US', { month: style }).format(Date.UTC(2026, m - 1, 1));
export const weekdayName = (wd, style = 'long', r = read()) => fmt(intl(r) ? r.locale : 'en-US', { weekday: style }).format(Date.UTC(2026, 1, 1 + wd));     // 2026-02-01 is a Sunday
// 1234.5 -> "$1,234.50" in the household's currency and the person's number format
export function moneyText(amount, { code = read().currency, digits = null } = {}, r = read()) {
  if (!Number.isFinite(amount)) return '—';
  if (intl(r) && r.number === 'auto') { try { return nfmt(r.locale, { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol', ...(digits != null ? { minimumFractionDigits: digits, maximumFractionDigits: digits } : {}) }).format(amount).replace('-', '−'); } catch { /* unknown code: below */ } }
  let sym = code, dg = 2;
  try { const nf = new Intl.NumberFormat('en-US', { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' }); sym = (nf.formatToParts(1).find((x) => x.type === 'currency') || { value: code }).value; dg = nf.resolvedOptions().maximumFractionDigits; } catch { /* unknown code: the code itself */ }
  const n = numberText(Math.abs(amount), digits ?? dg, r), neg = amount < 0 && Number(Math.abs(amount).toFixed(digits ?? dg)) !== 0;
  return (neg ? '−' : '') + (/^[A-Z]{2,3}$/.test(sym) ? sym + ' ' : sym) + n;
}
// the live line at the top of Language and region
export function previewText(now, r = read(), timeText = (t) => t) {
  const key = toKey(now), d = now instanceof Date ? now : new Date();
  return `${dateText(key, {}, r)} · ${timeText(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`)} · ${moneyText(1234.5, {}, r)} · ${weightText(72.5, 'body', r)}`;
}
