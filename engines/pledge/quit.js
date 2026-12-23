// Quit pledges (rating gap 5): days since the last slip, and the money and time a person gets back. Pure: the engine's view() already
// writes every kept day of a quit pledge into its log, so this only counts. save = {money, minutes} is what the habit cost each day.
import { daysBetween } from '../time/civil.js';

// v: a pledge as the engine's view() returns it; T: today's day key
export function quitTally(v, T) {
  if (!v || !v.quit) return null;
  const slips = Object.keys(v.slips || {}).filter((d) => d <= T).sort(), last = slips.length ? slips[slips.length - 1] : null;
  const from = last || v.start || T, since = Math.max(0, daysBetween(from, T));
  const kept = Object.keys(v.log || {}).filter((d) => d <= T && d >= (v.start || d)).length;
  const s = v.save || {}, money = +s.money > 0 ? Math.round(kept * +s.money * 100) / 100 : null, minutes = +s.minutes > 0 ? Math.round(kept * +s.minutes) : null;
  return { since, fromStart: !last, slips: slips.length, kept, money, minutes };
}
// the form's two optional numbers -> the stored shape (or null when neither is set)
export function cleanSave(s) {
  if (!s || typeof s !== 'object') return null;
  const n = (x) => { const v = parseFloat(String(x ?? '').replace(',', '.')); return Number.isFinite(v) && v > 0 ? v : 0; };
  const money = Math.min(100000, Math.round(n(s.money) * 100) / 100), minutes = Math.min(1440, Math.round(n(s.minutes)));
  return money || minutes ? { ...(money ? { money } : {}), ...(minutes ? { minutes } : {}) } : null;
}
// 95 -> "1 h 35 min", 45 -> "45 min", 600 -> "10 h"
export function minutesText(m) {
  if (!Number.isFinite(m) || m <= 0) return '0 min';
  const h = Math.floor(m / 60), r = m % 60;
  return h ? `${h.toLocaleString('en-US')} h${r ? ' ' + r + ' min' : ''}` : r + ' min';
}
