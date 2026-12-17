'use strict';
// Mapbox Directions: travel time and distance for trips (Budget "trip = spending", Schedule/Calendar travel time). Docs (read 2026-12-17):
//   https://docs.mapbox.com/api/navigation/directions   GET https://api.mapbox.com/directions/v5/{profile}/{lng,lat;lng,lat}?access_token&overview=false&steps=false
//   profiles mapbox/driving-traffic | mapbox/driving | mapbox/walking | mapbox/cycling; 2-25 coordinates; response {code:'Ok', routes:[{duration (s), distance (m)}], waypoints}
//   Mapbox returns code 'NoRoute' | 'InvalidInput' | 'ProfileNotFound' (error table not on the fetched page: names from the public reference) and HTTP 401/403 bad token, 422 invalid input, 429 rate limit.
// The token travels in the query string (Mapbox requires it): server-side only, never logged (logs never hold URLs). Use a URL-restricted secret token.
// Fallback: a straight-line estimate (great-circle x detour factor / typical speed) clearly marked `estimate:true` so the app can say "about".
// Status: built, not tested live. Switch on: secret MAPBOX_TOKEN (secret scope, directions:read); flag adapters.mapbox.enabled.
const { fail, isApp } = require('../lib/errors');
const { requireSignedIn } = require('../lib/entitled'); const limit = require('../lib/limit');
const http = require('../lib/http'); const base = require('./base');
const PROFILES = { driving: 'mapbox/driving-traffic', walking: 'mapbox/walking', cycling: 'mapbox/cycling' };
const SPEED_KMH = { driving: 45, walking: 4.8, cycling: 15 }; const DETOUR = { driving: 1.35, walking: 1.25, cycling: 1.3 };
const okPoint = (p) => p && Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180;
const r5 = (n) => Math.round(n * 1e5) / 1e5;
function estimate(a, b, mode) {
  const R = 6371000; const rad = (x) => (x * Math.PI) / 180; const dLat = rad(b.lat - a.lat); const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2; const crow = 2 * R * Math.asin(Math.sqrt(h)); const dist = crow * DETOUR[mode];
  return { distanceM: Math.round(dist), durationSec: Math.round((dist / 1000 / SPEED_KMH[mode]) * 3600), estimate: true, source: 'estimate' };
}
const special = (r) => { const c = r.json && r.json.code; if (c === 'NoRoute') return 'maps.noRoute'; if (c === 'InvalidInput' || r.status === 422) return 'maps.badRequest'; if (c === 'ProfileNotFound') return 'maps.badRequest'; return null; };
async function route(ctx, req) {
  const uid = await requireSignedIn(ctx, req, { verified: false }); await limit.hit(ctx, uid, 'maps'); const { from, to, mode = 'driving' } = req.data || {};
  if (!okPoint(from) || !okPoint(to) || !PROFILES[mode]) fail('input.invalid'); const fb = { ...estimate(from, to, mode), mode };
  try {
    await base.requireOn(ctx, 'mapbox', 'maps', ['MAPBOX_TOKEN']);
    const r = await http.call(ctx, { url: `https://api.mapbox.com/directions/v5/${PROFILES[mode]}/${r5(from.lng)},${r5(from.lat)};${r5(to.lng)},${r5(to.lat)}?${new URLSearchParams({ access_token: ctx.secret('MAPBOX_TOKEN'), overview: 'false', steps: 'false' })}`, retries: 1, timeoutMs: 8000 });
    base.check(ctx, 'maps', 'mapbox', r, special); const x = r.json && r.json.routes && r.json.routes[0];
    if (!r.json || r.json.code !== 'Ok' || !x || !Number.isFinite(x.duration) || !Number.isFinite(x.distance)) fail('maps.malformed');
    return { distanceM: Math.round(x.distance), durationSec: Math.round(x.duration), estimate: false, source: 'mapbox', mode };
  } catch (e) { if (!isApp(e) || e.code === 'input.invalid') throw e; if (e.code === 'maps.noRoute') throw e; return { ...fb, reason: e.code }; } // any provider trouble -> the estimate, with the reason code
}
async function selfTest(ctx) { try { const r = await route(ctx, { auth: { uid: 'selftest', token: { iat: 1 } }, app: { appId: 'x' }, data: { from: { lat: 51.5, lng: -0.12 }, to: { lat: 51.51, lng: -0.1 }, mode: 'walking' } }); return { ok: r.source === 'mapbox', code: r.reason }; } catch (e) { return { ok: false, code: e.code }; } }
module.exports = { route, estimate, selfTest };
