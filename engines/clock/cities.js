// World clock: cities, their local time, "night there" and a good hour to call. Ported from apps/clock.html (tickOneCity, renderResults, COMMON_TZ, allTimezones).
// The offset and the day word come from the zones themselves (the live page went through toLocaleString strings and called a day "Tomorrow" wrongly at some month ends).
import { toZone, deviceZone, isZone, addDays, daysBetween } from '../time/civil.js';
import { CFG } from './config.js';
import { fmtHour } from './fmt.js';
import { tzFriendlyLabel, placeOf } from './geo.js';
import { elevation, sunTimes } from './sun.js';
import { DAYN, MONL } from './time.js';

export const COMMON_TZ = [
  { label: 'New York', tz: 'America/New_York' }, { label: 'Los Angeles', tz: 'America/Los_Angeles' }, { label: 'Chicago', tz: 'America/Chicago' }, { label: 'London', tz: 'Europe/London' },
  { label: 'Paris', tz: 'Europe/Paris' }, { label: 'Mumbai', tz: 'Asia/Kolkata' }, { label: 'Dubai', tz: 'Asia/Dubai' }, { label: 'Singapore', tz: 'Asia/Singapore' },
  { label: 'Tokyo', tz: 'Asia/Tokyo' }, { label: 'Sydney', tz: 'Australia/Sydney' }, { label: 'São Paulo', tz: 'America/Sao_Paulo' }, { label: 'Toronto', tz: 'America/Toronto' },
];
export function allZones(supported) {
  try { const z = supported || Intl.supportedValuesOf('timeZone'); return z.map((tz) => { const p = tz.split('/'); return { tz, label: (p[p.length - 1] || tz).replace(/_/g, ' '), region: p.length > 1 ? p[0].replace(/_/g, ' ') : '' }; }); }
  catch { return COMMON_TZ.map((c) => ({ tz: c.tz, label: c.label, region: '' })); }
}
// the search box: any city or region; the first 40 matches; nothing typed shows the common ones
export function search(query, zones = allZones()) {
  const q = String(query || '').trim().toLowerCase();
  const src = q ? zones.filter((c) => c.label.toLowerCase().includes(q) || c.region.toLowerCase().includes(q) || c.tz.toLowerCase().includes(q)) : COMMON_TZ.map((c) => ({ tz: c.tz, label: c.label, region: '' }));
  return src.slice(0, 40);
}
export const make = (tz, label, id, place) => { const c = { id, label: String(label || tzFriendlyLabel(tz)).slice(0, 40), tz }; if (place && Number.isFinite(place.lat) && Number.isFinite(place.lon)) { c.lat = +place.lat.toFixed(2); c.lon = +place.lon.toFixed(2); } return c; };
const wallMin = (ms, tz) => { const z = toZone(ms, tz); return daysBetween('1970-01-01', z.date) * 1440 + z.hour * 60 + z.minute; };
const offText = (m) => { const a = Math.abs(m), h = Math.floor(a / 60), r = a % 60; return h + ' h' + (r ? ' ' + r + ' min' : '') + (m > 0 ? ' ahead' : ' behind'); };

// everything a row needs about one city at `now` seen from `home`
export function info(city, now, home = deviceZone(), { use24 = true, coords = null } = {}) {
  const c = toZone(now, city.tz), h = toZone(now, home), off = wallMin(now, city.tz) - wallMin(now, home), dayDiff = daysBetween(h.date, c.date);
  const sign = off >= 0 ? '+' : '-', oh = Math.floor(Math.abs(off) / 60), om = Math.abs(off) % 60;
  const place = placeOf(city, coords), mins = c.hour * 60 + c.minute;
  const night = place ? elevation(now, place.lat, place.lon) < -0.833 : c.hour < CFG.night.to || c.hour >= CFG.night.from;
  const call = mins >= CFG.call.from && mins < CFG.call.to;
  return { id: city.id, label: city.label, tz: city.tz, time: c.time, text: fmtHour(c.time, use24), day: dayDiff > 0 ? 'tomorrow' : dayDiff < 0 ? 'yesterday' : 'today', offsetMin: off,
    rel: off === 0 ? 'Here' : offText(off), dateRel: (dayDiff ? (dayDiff > 0 ? 'Tomorrow \u00b7 ' : 'Yesterday \u00b7 ') : '') + sign + oh + 'h' + (om ? ' ' + om + 'm' : ''), night, callOk: call && !night,
    callWord: night ? 'Night there. Not a good time to call.' : call ? 'A good time to call.' : mins < CFG.call.from ? 'Early there. Better a little later.' : 'Late there. Better tomorrow.' };
}
// list of cities as rows, nearest day first, with a short summary line
export const rows = (cities, now, home, o) => (cities || []).map((c) => info(c, now, home, o));
// "Mum: 22:10 there, night" for a calm one-liner
export const nightLine = (r) => r.label + ': ' + r.text + ' there' + (r.night ? ', night' : '');
export const validZone = isZone;
// a city to suggest from an event (the event says where: a zone, or a place name that matches a zone)
export function suggestFromEvents(events, cities, home = deviceZone(), zones = allZones()) {
  const have = new Set((cities || []).map((c) => c.tz)), out = [];
  for (const e of events || []) {
    let tz = e.tz && isZone(e.tz) ? e.tz : null, label = e.city || '';
    if (!tz) { const text = String(e.where || e.location || e.title || '').toLowerCase(); const hit = text && zones.find((z) => z.label.length > 3 && new RegExp('\\b' + z.label.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(text)); if (hit) { tz = hit.tz; label = hit.label; } }
    if (tz && tz !== home && !have.has(tz) && !out.some((o) => o.tz === tz)) out.push({ tz, label: label || tzFriendlyLabel(tz), event: e.title || '', date: e.date || (e.start && e.start.date) || '' });
  }
  return out;
}
// travel mode: the zone to ring alarms in, from a trip that covers the date (trips: [{from, to, tz, city}])
export const tripZone = (trips, date, home) => { const t = (trips || []).find((x) => x.tz && isZone(x.tz) && x.tz !== home && date >= x.from && date <= x.to); return t || null; };
export { addDays };

// World clock depth (rating gap 8): sunrise and sunset there, and a clock change coming up there (within `days`).
const offsetAt = (ms, tz) => wallMin(ms, tz) - Math.floor(ms / 60000);
// the next moment the zone's offset changes after `now`, or null: {at (ms), minutes (+60 forward, -60 back), date (the day there)}
export function nextShift(tz, now, days = 14) {
  const STEP = 6 * 3600000, end = now + days * 86400000; let a = now, o = offsetAt(a, tz);
  for (let b = a + STEP; b <= end + STEP; a = b, b += STEP) {
    const ob = offsetAt(b, tz); if (ob === o) continue;
    let lo = a, hi = b; while (hi - lo > 60000) { const mid = lo + Math.floor((hi - lo) / 2); if (offsetAt(mid, tz) === o) lo = mid; else hi = mid; }
    if (hi > end) return null;
    return { at: hi, minutes: ob - o, date: toZone(hi, tz).date };
  }
  return null;
}
const dayLabel = (key) => { const [y, m, d] = key.split('-').map(Number); return DAYN[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] + ' ' + d + ' ' + MONL[m - 1].slice(0, 3); };
export function shiftWords(sh) { if (!sh) return ''; const a = Math.abs(sh.minutes), h = a % 60 ? a + ' min' : a / 60 + ' h'; return 'Clocks go ' + (sh.minutes > 0 ? 'forward ' : 'back ') + h + ' on ' + dayLabel(sh.date); }
// the second line of a World time row: "Sunrise 07:02, sunset 16:30" (or "Sun up all day"), then a clock change if one is near
export function depth(city, now, { use24 = true, coords = null, days = 14 } = {}) {
  const place = placeOf(city, coords), out = { sunrise: '', sunset: '', polar: null, shift: nextShift(city.tz, now, days) };
  if (place) { const st = sunTimes(now, place.lat, place.lon); if (st.polar) out.polar = st.polar; else { out.sunrise = fmtHour(toZone(st.sunrise, city.tz).time, use24); out.sunset = fmtHour(toZone(st.sunset, city.tz).time, use24); } }
  out.sunText = out.polar === 'day' ? 'Sun up all day' : out.polar === 'night' ? 'No sunrise today' : out.sunrise ? 'Sunrise ' + out.sunrise + ', sunset ' + out.sunset : '';
  out.shiftText = shiftWords(out.shift);
  return out;
}
