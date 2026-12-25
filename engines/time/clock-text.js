// ONE way to write a time of day, for every app and widget (LAUNCH A7, lead 2026-12-23): the person's locale, and their 12 or 24 hour
// choice (hours: 'auto' follows the locale). Pure; core/ui/time-text.js hands in this device's choice. Small: it is on every widget's
// first paint (sentences with times in them: clock-sentences.js). Reads "07:30", "7:30", "19:05", "8:00 AM", "6 pm" or minutes after midnight.
const F = new Map();
export function toMinutes(t) {
  if (typeof t === 'number') return Number.isFinite(t) ? ((Math.round(t) % 1440) + 1440) % 1440 : null;
  const m = /^\s*(\d{1,2})(?::([0-5]\d))?\s*(?:([ap])\.?\s*m?\.?)?\s*$/i.exec(t == null ? '' : String(t)); if (!m) return null;
  let h = +m[1]; const ap = m[3] && m[3].toLowerCase();
  if (ap) { if (h < 1 || h > 12) return null; h = (h % 12) + (ap === 'p' ? 12 : 0); } else if (h > 23 || m[2] == null) return null;
  return h * 60 + (+m[2] || 0);
}
const fmt = (locale, h24) => { const k = locale + '|' + h24; let f = F.get(k); if (!f) { const o = { hour: h24 ? '2-digit' : 'numeric', minute: '2-digit', hourCycle: h24 ? 'h23' : 'h12', timeZone: 'UTC' }; try { f = new Intl.DateTimeFormat(locale || undefined, o); } catch { f = new Intl.DateTimeFormat('en', o); } F.set(k, f); } return f; };
// does this locale write times with a 24-hour clock?
// remembered per locale: a new Intl.DateTimeFormat per time written cost ~160 ms at 4x CPU on one Calendar List tap (2026-12-24 profile)
const H24 = new Map();
export const localeUses24 = (locale) => { const k = locale || ''; if (H24.has(k)) return H24.get(k); let v = false; try { v = /h2[34]/.test(new Intl.DateTimeFormat(locale || undefined, { hour: 'numeric' }).resolvedOptions().hourCycle || ''); } catch { v = false; } H24.set(k, v); return v; };
export const uses24 = ({ locale, hours } = {}) => (hours === '24' || (hours !== '12' && localeUses24(locale)));
// "07:30" -> "7:30 AM" (en-US) or "07:30" (en-GB, or 24-hour chosen); '' for anything that is not a time
export function clockText(t, o = {}) {
  const m = toMinutes(t); return m == null ? '' : fmt(o.locale, uses24(o)).format(Date.UTC(2000, 0, 1, 0, m)).replace(/[\u202f\u00a0]/g, ' ');
}
