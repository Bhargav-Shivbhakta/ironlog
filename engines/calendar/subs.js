// Subscribed calendars: public holidays for a country, any iCal link (school terms, a team's fixtures), and the person's own other calendars. Read only, shown as a chip each (CR-02),
// kept on the device with the feed's validator so a refresh asks "changed?" first. A feed that fails keeps its last copy and says so.
import { parse } from './ics.js';
import { items as expandItems } from './expand.js';

export const COLORS = ['#B26A00', '#6B54C8', '#0C7C9E', '#B3436E', '#497A18', '#9B4A2B'];
export const STALE_MS = 12 * 3600000;
export const regionOf = (locale) => { const m = /[-_]([A-Za-z]{2})\b/.exec(String(locale || '')); return m ? m[1].toUpperCase() : null; };
export const countryName = (cc, lang = 'en') => { try { return new Intl.DisplayNames([lang], { type: 'region' }).of(cc) || cc; } catch { return cc; } };
// suggestion at first run: the person's region, if the server's list has it
export const suggestHolidays = (locale, countries) => { const cc = regionOf(locale); return cc && (!countries || countries.includes(cc)) ? { id: 'hol:' + cc, kind: 'holiday', country: cc, name: countryName(cc) + ' public holidays' } : null; };
export const holidayCal = (cc) => ({ id: 'hol:' + cc, kind: 'holiday', country: cc, name: countryName(cc) + ' public holidays', on: true });
export const feedCal = (url, name, i = 0) => ({ id: 'sub:' + hash(url), kind: 'feed', url, name: String(name || 'Subscribed calendar').slice(0, 60), color: COLORS[i % COLORS.length], on: true });
export function hash(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); }
export const cleanUrl = (u) => String(u || '').trim().replace(/^webcal:/i, 'https:');
export const validUrl = (u) => /^https:\/\/[^\s]+\.[^\s]+$/i.test(cleanUrl(u)) && cleanUrl(u).length <= 600;
export const isStale = (rec, now) => !rec || !rec.at || now - rec.at > STALE_MS;
// a fetched feed text -> the cached record
export function cacheOf(text, etag, now) { const p = parse(text); return p.errors.includes('not-ics') ? { error: 'That link is not a calendar.' } : { at: now, etag: etag || null, name: p.name, events: p.events.slice(0, 2000), warn: p.errors.includes('too-many') ? 'Only the first 2,000 events are shown.' : null }; }
// the items of a feed in a window
export function feedItems(cal, rec, from, to, o = {}) { if (!rec || !rec.events) return []; return rec.events.flatMap((e, i) => expandItems({ ...e, id: cal.id + '#' + i }, from, to, o)).map((i) => ({ ...i, id: i.id, src: 'sub', cal: cal.id, sub: cal.name, readOnly: true, color: cal.color || null, who: 'both' })); }
