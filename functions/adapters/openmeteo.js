'use strict';
// Open-Meteo weather. Docs (read 2026-12-17): https://open-meteo.com/en/docs
//   GET https://api.open-meteo.com/v1/forecast?latitude&longitude&current=...&daily=...&timezone=auto&forecast_days=7 -> {latitude, longitude, timezone, current:{time,interval,...}, daily:{time:[], <var>:[]}, daily_units}
//   errors: HTTP 400 {"error":true,"reason":"..."}; rate limits are not stated on the page.
//   TERMS: the free API is NON-COMMERCIAL. Home Hub is a paid product, so launch needs the commercial plan: set OPEN_METEO_API_KEY and the customer URL (OPEN_METEO_BASE, e.g. https://customer-api.open-meteo.com). Until then the toggle stays off for the public.
// Privacy: coordinates are rounded to 2 decimals (about 1 km) before they leave the server and before caching. Cached 30 min per cell; stale copy up to 6 h if the provider is down.
// Status: built, not tested live. Switch on: flag adapters.openmeteo.enabled (+ OPEN_METEO_API_KEY for commercial use).
const { fail } = require('../lib/errors');
const { requireSignedIn } = require('../lib/entitled'); const limit = require('../lib/limit');
const http = require('../lib/http'); const store = require('../lib/store'); const base = require('./base');
const CUR = 'temperature_2m,apparent_temperature,weather_code,wind_speed_10m,precipitation,is_day'; const DAILY = 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,uv_index_max'; const HOURLY = 'relative_humidity_2m';
const TTL = 30 * 60000; const STALE = 6 * 3600e3; const r2 = (n) => Math.round(n * 100) / 100;
// The day's mean humidity from the hourly series (hourly names are the documented ones; with timezone=auto the hour stamps are local, so "2026-12-17T13:00" belongs to 2026-12-17).
function humidityByDay(h) {
  if (!h || !Array.isArray(h.time) || !Array.isArray(h.relative_humidity_2m)) return {}; const sum = {}; const n = {};
  h.time.forEach((t, i) => { const v = h.relative_humidity_2m[i]; if (typeof v !== 'number' || !Number.isFinite(v)) return; const day = String(t).slice(0, 10); sum[day] = (sum[day] || 0) + v; n[day] = (n[day] || 0) + 1; });
  return Object.fromEntries(Object.keys(sum).map((k) => [k, Math.round(sum[k] / n[k])]));
}
const orNull = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
function normalize(j) {
  if (!j || !j.current || !j.daily || !Array.isArray(j.daily.time)) return null; const d = j.daily; const hum = humidityByDay(j.hourly);
  return { tz: j.timezone, current: { tempC: j.current.temperature_2m, feelsC: j.current.apparent_temperature, code: j.current.weather_code, windKmh: j.current.wind_speed_10m, precipMm: j.current.precipitation, isDay: !!j.current.is_day },
    days: d.time.map((t, i) => { const maxC = d.temperature_2m_max && d.temperature_2m_max[i], minC = d.temperature_2m_min && d.temperature_2m_min[i];
      // tempMaxC/tempMinC/uvMax/humidityPct: the names Skin and Water read (null when the provider has no value, never a made-up number)
      return { date: t, code: d.weather_code && d.weather_code[i], maxC, minC, tempMaxC: orNull(maxC), tempMinC: orNull(minC), rainPct: d.precipitation_probability_max && d.precipitation_probability_max[i], uvMax: orNull(d.uv_index_max && d.uv_index_max[i]), humidityPct: hum[t] === undefined ? null : hum[t], sunrise: d.sunrise && d.sunrise[i], sunset: d.sunset && d.sunset[i] }; }) };
}
const special = (r) => (r.status === 400 && r.json && r.json.error === true ? 'weather.badRequest' : r.status === 401 || r.status === 403 ? 'weather.badKey' : null);
async function forecast(ctx, req) {
  const uid = await requireSignedIn(ctx, req, { verified: false }); await limit.lookup(ctx, req, uid, 'weather'); const { lat, lng } = req.data || {};
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) fail('input.invalid');
  await base.requireOn(ctx, 'openmeteo', 'weather', []); const la = r2(lat); const lo = r2(lng); const key = `weather_${la}_${lo}`.replace(/[.]/g, 'p').replace(/-/g, 'm');
  const c = await store.get(ctx.db, `caches/${key}`); if (c && ctx.now() - c.at < TTL) return { ...c.data, cached: true };
  const k = ctx.secret('OPEN_METEO_API_KEY'); const baseUrl = ctx.secret('OPEN_METEO_BASE') || 'https://api.open-meteo.com';
  try {
    const q = new URLSearchParams({ latitude: String(la), longitude: String(lo), current: CUR, daily: DAILY, hourly: HOURLY, timezone: 'auto', forecast_days: '7' }); if (k) q.set('apikey', k);
    const r = await http.call(ctx, { url: `${baseUrl}/v1/forecast?${q}`, retries: 1, timeoutMs: 8000 }); base.check(ctx, 'weather', 'openmeteo', r, special);
    const data = normalize(r.json); if (!data) fail('weather.malformed'); await ctx.db.doc(`caches/${key}`).set({ data, at: ctx.now(), expireAt: ctx.ts(ctx.now() + STALE) }); return data;
  } catch (e) { if (c && ctx.now() - c.at < STALE && ['weather.down', 'weather.rateLimited', 'weather.malformed'].includes(e.code)) return { ...c.data, cached: true, stale: true }; throw e; } // client fallback: its last good local copy
}
async function selfTest(ctx) { try { const r = await forecast(ctx, { auth: { uid: 'selftest', token: { iat: 1 } }, app: { appId: 'x' }, data: { lat: 51.5, lng: -0.12 } }); return { ok: !!r.days.length }; } catch (e) { return { ok: false, code: e.code }; } }
module.exports = { forecast, normalize, humidityByDay, selfTest };
