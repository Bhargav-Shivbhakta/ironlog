// Travel time and buffer blocks (S-15). The route comes from the server callable `mapsRoute` ({from:{lat,lng}, to, mode}; functions/adapters/mapbox.js).
// Complete on the client: every server code has a plain message and a fallback (a straight-line estimate marked "about", else minutes the person sets).
// The feature is off until the server says the adapter is on (config/flags `adapters.mapbox.enabled`) and the person has the toggle on.
// Places: the person's saved places (Home, Work ...) with a point on the map. A typed place that matches a saved one is used; for any other the optional `geocode`
// function is asked (the server has no geocoder yet: see README Questions); with none, the person sets the minutes.
import { toMin, hm, utcDay } from './clock.js';

export const MODES = [['driving', 'Drive'], ['walking', 'Walk'], ['cycling', 'Cycle']];
export const DEFAULT_MINUTES = 15, BUFFER = 5, DAY_CAP = 8;
const SPEED = { driving: 45, walking: 4.8, cycling: 15 }, DETOUR = { driving: 1.35, walking: 1.25, cycling: 1.3 };
const okPoint = (p) => p && Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180;
// the same straight-line maths as the server's fallback (great circle x a detour factor / a typical speed)
export function estimate(a, b, mode = 'driving') {
  const R = 6371000, rad = (x) => (x * Math.PI) / 180, dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2, dist = 2 * R * Math.asin(Math.sqrt(h)) * DETOUR[mode];
  return { distanceM: Math.round(dist), durationSec: Math.round((dist / 1000 / SPEED[mode]) * 3600), estimate: true, source: 'estimate', mode };
}
// server error code -> {message, fallback: 'estimate' | 'manual' | 'none', retry}
const E = {
  'maps.off': ['Travel times are switched off for now. An estimate is shown.', 'estimate'], 'feature.off': ['Travel times are switched off for now. An estimate is shown.', 'estimate'],
  'maps.badKey': ['Travel times are not set up yet. An estimate is shown.', 'estimate'], 'maps.outOfCredit': ['Travel times are paused. An estimate is shown.', 'estimate'],
  'maps.rateLimited': ['Too many travel requests. An estimate is shown, try again in a minute.', 'estimate', true], 'rate.limited': ['Too many requests. An estimate is shown, try again in a minute.', 'estimate', true],
  'maps.down': ['The map service is not answering. An estimate is shown.', 'estimate', true], 'maps.malformed': ['The map service sent something unexpected. An estimate is shown.', 'estimate', true],
  'maps.noRoute': ['No route was found between these places. Set the travel time yourself.', 'manual'], 'maps.badRequest': ['That place could not be used. Set the travel time yourself.', 'manual'], 'input.invalid': ['That place could not be used. Set the travel time yourself.', 'manual'],
  'quota.exceeded': ['You have used today\u2019s travel lookups. An estimate is shown.', 'estimate'], 'call.inFlight': ['Still working on the last one.', 'estimate', true],
  'auth.required': ['Sign in to get travel times. An estimate is shown.', 'estimate'], 'appcheck.required': ['Sign in to get travel times. An estimate is shown.', 'estimate'], 'server.error': ['Travel times could not be loaded. An estimate is shown.', 'estimate', true],
  offline: ['You are offline. An estimate is shown.', 'estimate', true], cap: ['Enough lookups for today. An estimate is shown.', 'estimate'], none: ['Add a place on the map to get a travel time, or set the minutes.', 'manual'],
};
export function explain(code) { const c = String(code || ''), e = E[c] || E[c.replace(/^functions\//, '')] || ['Travel times are not available. Set the minutes yourself.', 'manual']; return { code: c, message: e[0], fallback: e[1], retry: !!e[2] }; }
export const codeOfError = (e) => (e && ((e.details && e.details.code) || e.serverCode || e.message)) || 'server.error';

const r3 = (n) => Math.round(n * 1000) / 1000;
export const keyOf = (a, b, mode) => `${r3(a.lat)},${r3(a.lng)}>${r3(b.lat)},${r3(b.lng)}|${mode}`;
// saved places: [{id, name, lat, lng}]; a typed place matches a saved one by its name (whole words, any case)
export function matchPlace(text, places) {
  const t = String(text || '').toLowerCase().trim(); if (!t) return null;
  const hit = places.filter((p) => okPoint(p)).find((p) => { const n = p.name.toLowerCase(); return t === n || t.includes(n) || n.includes(t); });
  return hit || null;
}
// deps: {call(name, payload), flags?: () => Promise<{adapters:{mapbox:{enabled}}}>, kv, now, geocode?: (text) => Promise<{lat,lng}|null>, enabled?: () => boolean (the person's toggle)}
export function createTravel({ call = null, flags = async () => null, kv, now = Date.now, geocode = null, enabled = () => true, dayCap = DAY_CAP, ttlMs = 12 * 3600e3 } = {}) {
  const day = () => utcDay(now());
  async function available() {
    if (!enabled()) return { on: false, why: 'off-by-you' };
    if (!call) return { on: false, why: 'no-server' };
    const f = await flags().catch(() => null); const on = !!(f && f.adapters && f.adapters.mapbox && f.adapters.mapbox.enabled);
    return { on, why: on ? null : 'no-key' };
  }
  // -> {minutes, distanceM, estimate, source, note?, retry?}  Always an answer when both points are known; {needs:'place'|'minutes', note} when not.
  async function route(from, to, mode = 'driving') {
    if (!okPoint(from) || !okPoint(to)) return { needs: 'minutes', ...explain('none'), minutes: null };
    const loc = (r, extra = {}) => ({ minutes: Math.max(1, Math.round(r.durationSec / 60)), distanceM: r.distanceM, estimate: !!r.estimate, source: r.source, mode, ...extra });
    const k = 'travel.cache.' + keyOf(from, to, mode), hit = await kv.get(k);
    if (hit && now() - hit.at < ttlMs) return loc(hit.r, { cached: true });
    const av = await available();
    if (!av.on) return loc(estimate(from, to, mode), { note: av.why === 'off-by-you' ? 'Travel lookups are off. An estimate is shown.' : 'Travel times are not set up yet. An estimate is shown.' });
    const ck = 'travel.count.' + day(), used = (await kv.get(ck)) || 0;
    if (used >= dayCap) return loc(estimate(from, to, mode), { note: explain('cap').message });
    try {
      const r = await call('mapsRoute', { from: { lat: from.lat, lng: from.lng }, to: { lat: to.lat, lng: to.lng }, mode });
      if (!r || !Number.isFinite(r.durationSec)) throw Object.assign(new Error('maps.malformed'), { serverCode: 'maps.malformed' });
      await kv.set(ck, used + 1);
      if (!r.estimate) await kv.set(k, { at: now(), r });
      return loc(r, r.estimate ? { note: r.reason ? explain(r.reason).message : 'This is an estimate.' } : {});
    } catch (e) {
      const x = explain(typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : codeOfError(e));
      if (x.fallback === 'manual') return { needs: 'minutes', note: x.message, minutes: null };
      return loc(estimate(from, to, mode), { note: x.message, retry: x.retry });
    }
  }
  // the place a person typed: a saved one, else the geocoder (when there is one), else {needs: 'place'}
  async function resolve(text, places = []) {
    const m = matchPlace(text, places); if (m) return { place: m, saved: true };
    if (geocode && String(text || '').trim()) { try { const g = await geocode(text); if (okPoint(g)) return { place: { name: text, lat: g.lat, lng: g.lng }, saved: false }; } catch { /* below */ } }
    return { needs: 'place', note: explain('none').message };
  }
  // is the map service itself switched on (ignores the person's own toggle, so the switch can be shown while it is off)
  async function serviceOn() { if (!call) return false; const f = await flags().catch(() => null); return !!(f && f.adapters && f.adapters.mapbox && f.adapters.mapbox.enabled); }
  return { available, serviceOn, route, resolve, estimate };
}
// the block before an event: leave `minutes` + buffer before it starts. Nothing is made without a start time.
export function travelBlock(event, minutes, { buffer = BUFFER } = {}) {
  if (!event || !event.start || !(minutes > 0)) return null;
  const s = toMin(event.start), len = Math.round(minutes) + buffer, from = Math.max(0, s - len);
  return { title: 'Travel to ' + (event.location || event.title), start: hm(from), end: event.start, minutes: Math.round(minutes), buffer, leaveBy: hm(from), forId: event.id || null, category: 'travel', date: event.date };
}
// the way home after an event, when the person wants it (a return trip)
export function returnBlock(event, minutes) {
  if (!event || !event.end || !(minutes > 0)) return null;
  const s = toMin(event.end); return { title: 'Travel back', start: event.end, end: hm(Math.min(1439, s + Math.round(minutes))), minutes: Math.round(minutes), forId: event.id || null, category: 'travel', date: event.date };
}
