// Time zones: an event keeps the zone it was made in; it is shown in the viewer's zone and, when different, in both. Flights cross midnight; clocks change.
// All maths goes through the Time engine (no custom date maths): a wall time that does not exist moves forward by the gap, one that happens twice means the first.
import { zonedToEpoch, toZone, addDays, isZone, deviceZone } from '../time/civil.js';
import { inZone as inZ, elapsed, exists, normalise } from '../schedule/zones.js';
export { elapsed, exists, normalise, isZone, deviceZone };
export const inZone = inZ;
// words people type -> an IANA zone (a short, honest list; the Clock's cities add to it)
export const CITIES = { london: 'Europe/London', paris: 'Europe/Paris', berlin: 'Europe/Berlin', madrid: 'Europe/Madrid', rome: 'Europe/Rome', amsterdam: 'Europe/Amsterdam', dublin: 'Europe/Dublin', lisbon: 'Europe/Lisbon', zurich: 'Europe/Zurich', stockholm: 'Europe/Stockholm', athens: 'Europe/Athens', istanbul: 'Europe/Istanbul', moscow: 'Europe/Moscow', dubai: 'Asia/Dubai', mumbai: 'Asia/Kolkata', delhi: 'Asia/Kolkata', bangalore: 'Asia/Kolkata', kolkata: 'Asia/Kolkata', india: 'Asia/Kolkata', singapore: 'Asia/Singapore', 'hong kong': 'Asia/Hong_Kong', tokyo: 'Asia/Tokyo', seoul: 'Asia/Seoul', beijing: 'Asia/Shanghai', shanghai: 'Asia/Shanghai', sydney: 'Australia/Sydney', melbourne: 'Australia/Melbourne', auckland: 'Pacific/Auckland', 'new york': 'America/New_York', nyc: 'America/New_York', boston: 'America/New_York', toronto: 'America/Toronto', chicago: 'America/Chicago', denver: 'America/Denver', 'los angeles': 'America/Los_Angeles', la: 'America/Los_Angeles', 'san francisco': 'America/Los_Angeles', seattle: 'America/Los_Angeles', vancouver: 'America/Vancouver', 'mexico city': 'America/Mexico_City', 'sao paulo': 'America/Sao_Paulo', cairo: 'Africa/Cairo', lagos: 'Africa/Lagos', nairobi: 'Africa/Nairobi', johannesburg: 'Africa/Johannesburg', utc: 'UTC', gmt: 'Europe/London' };
export const ABBR = { pst: 'America/Los_Angeles', pdt: 'America/Los_Angeles', mst: 'America/Denver', mdt: 'America/Denver', cst: 'America/Chicago', cdt: 'America/Chicago', est: 'America/New_York', edt: 'America/New_York', bst: 'Europe/London', cet: 'Europe/Paris', cest: 'Europe/Paris', ist: 'Asia/Kolkata', jst: 'Asia/Tokyo', aest: 'Australia/Sydney', utc: 'UTC' };
export const zoneOfWord = (w, extra = {}) => { const k = String(w || '').toLowerCase().trim(); return extra[k] || CITIES[k] || ABBR[k] || null; };
export const cityName = (tz) => { const last = String(tz || '').split('/').pop().replace(/_/g, ' '); return last; };
// the short zone label at a moment ("GMT", "PST", "GMT+5:30")
export function zoneLabel(tz, date, time = '12:00') { try { return new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'short' }).formatToParts(zonedToEpoch(date, time, tz)).find((p) => p.type === 'timeZoneName').value; } catch { return tz; } }
// an event {date, time, tz, minutes} as the viewer sees it: {date, time, endDate, endTime, same: bool, otherDay: -1|0|1}
export function showIn(ev, viewerTz) {
  const start = zonedToEpoch(ev.date, ev.time, ev.tz || viewerTz), end = start + (ev.minutes || 0) * 60000, s = toZone(start, viewerTz), e = toZone(end, viewerTz), home = toZone(start, ev.tz || viewerTz);
  return { date: s.date, time: s.time, endDate: e.date, endTime: e.time, same: !ev.tz || ev.tz === viewerTz, otherDay: s.date === home.date ? 0 : s.date > home.date ? 1 : -1 };
}
// "10:00 London \u00b7 5:00 your time" for the two-zone line
export function twoZones(ev, viewerTz) { const v = showIn(ev, viewerTz); if (v.same) return null; return { there: `${ev.time} ${cityName(ev.tz)}`, here: `${v.time} ${cityName(viewerTz)}`, dayShift: v.otherDay }; }
// a flight: leaves at dep (zone a), flies `minutes`; returns its end in the arrival zone
export function arrival(dep, minutes, arrTz) { const t = zonedToEpoch(dep.date, dep.time, dep.tz) + minutes * 60000, z = toZone(t, arrTz); return { date: z.date, time: z.time, tz: arrTz }; }
// the Clock cities on the day: every city's wall time at `date` `time` in the viewer's zone
export function clockRows(cities, date, time, viewerTz) { const t = zonedToEpoch(date, time, viewerTz); return cities.filter((c) => isZone(c.tz)).map((c) => { const z = toZone(t, c.tz); return { label: c.label || cityName(c.tz), tz: c.tz, date: z.date, time: z.time, dayShift: z.date === date ? 0 : z.date > date ? 1 : -1 }; }); }
// a zone to suggest for a place word: a Clock city whose label appears in the place
export const suggestZone = (place, cities = []) => { const p = String(place || '').toLowerCase(); const c = cities.find((x) => x.label && p.includes(String(x.label).toLowerCase())); if (c) return c.tz; for (const [k, z] of Object.entries(CITIES)) if (k.length > 3 && p.includes(k)) return z; return null; };
export { zonedToEpoch, toZone, addDays };
