// The screens' one way to write a time of day (times inside sentences: core/ui/times-in.js) (engines/time/clock-text.js with this device's settings): the browser's
// language, and the Hub's Time setting (localStorage hub.hours: 'auto' | '12' | '24'; Settings > Display and text, and the
// Clock's 24-hour switch write it). Every app and widget shows times through timeText / timesIn, so one screen shows one format.
import { clockText, uses24 } from '../../engines/time/clock-text.js';
import { locale } from '../region/now.js';

const KEY = 'hub.hours';
let memo = null;
const read = () => { try { return globalThis.localStorage?.getItem(KEY) || 'auto'; } catch { return 'auto'; } };
const lang = () => locale();          // the region chosen in Language and region, else the browser's language
export function timeOptions() {
  const h = read();                                             // read each time: Settings writes hub.hours through the prefs store
  const l = lang(); if (!memo || memo.hours !== h || memo.locale !== l) memo = { locale: l, hours: h };
  return memo;
}
export const hours = () => timeOptions().hours;                 // 'auto' | '12' | '24'
export const hour24 = () => uses24(timeOptions());              // what the screens show now
export const timeText = (t) => clockText(t, timeOptions());     // "07:30" / "8:00 AM" -> the person's format
// change the setting (Settings, the Clock's switch); screens listening for hub:hours redraw
export function setHours(v) {
  const h = v === '12' || v === '24' ? v : 'auto';
  try { if (h === 'auto') globalThis.localStorage?.removeItem(KEY); else globalThis.localStorage?.setItem(KEY, h); } catch { /* this visit only */ }
  memo = { locale: lang(), hours: h };
  try { globalThis.dispatchEvent?.(new CustomEvent('hub:hours', { detail: h })); } catch { /* no window (tests) */ }
}
// another tab or the account changed it
try { globalThis.addEventListener?.('storage', (e) => { if (e.key === KEY) memo = null; }); } catch { /* none */ }
