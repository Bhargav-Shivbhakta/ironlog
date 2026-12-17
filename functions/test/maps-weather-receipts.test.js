'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { testCtx, req, YEAR } = require('./support/ctx');
const mapbox = require('../adapters/mapbox'); const meteo = require('../adapters/openmeteo'); const receipts = require('../adapters/receipts'); const { ok } = require('./fixtures/anthropic');
const code = async (p) => { try { await p; return null; } catch (e) { return e.code; } };
// ---- Mapbox ----
const A = { lat: 51.5007, lng: -0.1246 }; const B = { lat: 51.5033, lng: -0.1195 };
const mb = (responses, flags = { adapters: { mapbox: { enabled: true } } }, secrets = { MAPBOX_TOKEN: 'sk.test_secret_token' }) => testCtx({ secrets, responses, flags });
test('mapbox: request shape, seconds and metres, token only in the URL and never logged', async () => {
  const ctx = mb([{ json: { code: 'Ok', routes: [{ duration: 432.4, distance: 612.9, geometry: null }], waypoints: [{}, {}] } }]); const r = await mapbox.route(ctx, req('u1', { from: A, to: B, mode: 'walking' }));
  assert.deepEqual(r, { distanceM: 613, durationSec: 432, estimate: false, source: 'mapbox', mode: 'walking' }); const u = new URL(ctx._.calls[0].url);
  assert.equal(u.pathname, '/directions/v5/mapbox/walking/-0.1246,51.5007;-0.1195,51.5033'); assert.equal(u.searchParams.get('overview'), 'false'); assert.equal(u.searchParams.get('access_token'), 'sk.test_secret_token'); assert.ok(!JSON.stringify(ctx._.logs).includes('sk.test'));
  const d = mb([{ json: { code: 'Ok', routes: [{ duration: 60, distance: 500 }] } }]); await mapbox.route(d, req('u1', { from: A, to: B })); assert.match(d._.calls[0].url, /mapbox\/driving-traffic\//);
});
test('mapbox: every provider problem falls back to a marked estimate with the reason; NoRoute is reported, not faked', async () => {
  for (const [resp, reason] of [[{ status: 401, json: { message: 'Not Authorized - Invalid Token' } }, 'maps.badKey'], [{ status: 403 }, 'maps.badKey'], [{ status: 429, headers: { 'retry-after': '10' } }, 'maps.rateLimited'], [{ status: 422, json: { code: 'InvalidInput', message: 'x' } }, 'maps.badRequest'], [{ status: 500 }, 'maps.down'], [{ throw: 'AbortError' }, 'maps.down'], [{ status: 200, text: 'x' }, 'maps.malformed'], [{ status: 200, json: { code: 'Ok', routes: [] } }, 'maps.malformed']]) {
    const r = await mapbox.route(mb([resp, resp]), req('u1', { from: A, to: B, mode: 'cycling' })); assert.equal(r.estimate, true); assert.equal(r.source, 'estimate'); assert.equal(r.reason, reason); assert.ok(r.durationSec > 0 && r.distanceM > 0); }
  assert.equal(await code(mapbox.route(mb([{ status: 200, json: { code: 'NoRoute', message: 'No route found' } }]), req('u1', { from: A, to: B }))), 'maps.noRoute');
  const off = await mapbox.route(mb([], {}), req('u1', { from: A, to: B })); assert.equal(off.reason, 'maps.off'); const e = mapbox.estimate({ lat: 0, lng: 0 }, { lat: 0, lng: 0.1 }, 'walking'); assert.ok(e.distanceM > 13000 && e.distanceM < 15000);
});
test('mapbox: input validation, App Check, rate limit', async () => {
  const ctx = mb([]); for (const bad of [{ from: A }, { from: A, to: { lat: 99, lng: 0 } }, { from: A, to: B, mode: 'flying' }, { from: 'x', to: B }]) assert.equal(await code(mapbox.route(ctx, req('u1', bad))), 'input.invalid');
  assert.equal(await code(mapbox.route(ctx, req('u1', { from: A, to: B }, { noApp: true }))), 'appcheck.required'); const rl = mb([]); for (let i = 0; i < 30; i++) await mapbox.route(rl, req('u1', { from: A, to: B })); assert.equal(await code(mapbox.route(rl, req('u1', { from: A, to: B }))), 'rate.limited');
});
// ---- Open-Meteo ----
const OM = { latitude: 51.5, longitude: -0.12, timezone: 'Europe/London', current: { time: '2026-12-17T12:00', interval: 900, temperature_2m: 6.4, apparent_temperature: 3.1, weather_code: 3, wind_speed_10m: 14.2, precipitation: 0, is_day: 1 }, daily: { time: ['2026-12-17', '2026-12-18'], weather_code: [3, 61], temperature_2m_max: [8, 7], temperature_2m_min: [3, 2], precipitation_probability_max: [10, 80], sunrise: ['2026-12-17T08:03', '2026-12-18T08:04'], sunset: ['2026-12-17T15:53', '2026-12-18T15:53'] } };
const wm = (responses, secrets = {}) => testCtx({ secrets, responses, flags: { adapters: { openmeteo: { enabled: true } } } });
test('open-meteo: request shape, coordinates rounded to ~1 km, normalised answer, 30 min cache, commercial key + base when set', async () => {
  const ctx = wm([{ json: OM }]); const r = await meteo.forecast(ctx, req('u1', { lat: 51.50731, lng: -0.12776 })); const u = new URL(ctx._.calls[0].url);
  assert.equal(u.origin, 'https://api.open-meteo.com'); assert.equal(u.pathname, '/v1/forecast'); assert.equal(u.searchParams.get('latitude'), '51.51'); assert.equal(u.searchParams.get('longitude'), '-0.13'); assert.equal(u.searchParams.get('timezone'), 'auto'); assert.equal(u.searchParams.get('apikey'), null);
  assert.equal(r.current.tempC, 6.4); assert.equal(r.days[1].rainPct, 80); assert.equal(r.days.length, 2);
  assert.equal((await meteo.forecast(ctx, req('u1', { lat: 51.5083, lng: -0.1279 }))).cached, true, 'same ~1 km cell'); assert.equal(ctx._.calls.length, 1); ctx._.clock.t += 31 * 60000; ctx._.queue.push({ json: OM }); await meteo.forecast(ctx, req('u1', { lat: 51.5, lng: -0.12 })); assert.equal(ctx._.calls.length, 2);
  const com = wm([{ json: OM }], { OPEN_METEO_API_KEY: 'om_key_sample', OPEN_METEO_BASE: 'https://customer-api.open-meteo.com' }); await meteo.forecast(com, req('u1', { lat: 1, lng: 1 })); assert.equal(new URL(com._.calls[0].url).origin, 'https://customer-api.open-meteo.com'); assert.equal(new URL(com._.calls[0].url).searchParams.get('apikey'), 'om_key_sample');
});
test('open-meteo: errors map to plain codes; a stale cached forecast (up to 6 h) is served when the provider is down', async () => {
  for (const [resp, want] of [[{ status: 400, json: { error: true, reason: 'Cannot initialize WeatherVariable from invalid String value' } }, 'weather.badRequest'], [{ status: 429, json: { error: true, reason: 'Too many requests' } }, 'weather.rateLimited'], [{ status: 500 }, 'weather.down'], [{ throw: 'AbortError' }, 'weather.down'], [{ status: 200, text: '{' }, 'weather.malformed'], [{ status: 200, json: { current: {} } }, 'weather.malformed'], [{ status: 401 }, 'weather.badKey']])
    assert.equal(await code(meteo.forecast(wm([resp, resp]), req('u1', { lat: 1, lng: 2 }))), want, JSON.stringify(resp));
  const ctx = wm([{ json: OM }, { status: 503 }, { status: 503 }]); await meteo.forecast(ctx, req('u1', { lat: 1, lng: 2 })); ctx._.clock.t += 3 * 3600e3; const r = await meteo.forecast(ctx, req('u1', { lat: 1, lng: 2 })); assert.equal(r.stale, true);
  ctx._.queue.push({ status: 503 }, { status: 503 }); ctx._.clock.t += 5 * 3600e3; assert.equal(await code(meteo.forecast(ctx, req('u1', { lat: 1, lng: 2 }))), 'weather.down', 'older than 6 h: honest error');
  assert.equal(await code(meteo.forecast(testCtx({ flags: {} }), req('u1', { lat: 1, lng: 2 }))), 'weather.off'); assert.equal(await code(meteo.forecast(wm([]), req('u1', { lat: 'x', lng: 2 }))), 'input.invalid');
});
// ---- Receipts ----
const PNG = 'iVBORw0KGgoAAAANSUhEUg=='; const JPG = '/9j/4AAQSkZJRg==';
const rc = (responses) => { const ctx = testCtx({ secrets: { ANTHROPIC_API_KEY: 'sk-ant-api03-PLATFORMKEY-0123456789abcdef' }, responses }); ctx._.db.seed('entitlements/u1', { effective: { h: YEAR }, subs: { s: { status: 'active', expiresAt: YEAR * 1000, bundles: ['h'] } } }); ctx._.db.seed('users/u1/account/consent', { ai: true }); return ctx; };
test('receipts: vision result becomes minor units, validated date and currency, with a total cross-check', async () => {
  const ctx = rc([ok({ isReceipt: true, merchant: 'Corner Shop', date: '2026-12-16', currency: 'GBP', total: 7.45, lines: [{ name: 'Milk', qty: 2, price: 2.4 }, { name: 'Bread', price: 1.15 }, { name: 'Eggs', price: 3.9 }] })]);
  const r = await receipts.read(ctx, req('u1', { image: { mediaType: 'image/png', data: PNG } })); assert.equal(r.source, 'ai'); assert.equal(r.totalMinor, 745); assert.deepEqual(r.lines[0], { name: 'Milk', qty: 2, priceMinor: 240 }); assert.equal(r.linesSumMinor, 745); assert.equal(r.totalMatches, true); assert.equal(r.currency, 'GBP');
  const body = JSON.parse(ctx._.calls[0].init.body); assert.equal(body.model, 'claude-haiku-5-5'); assert.equal(body.messages[0].content[0].type, 'image');
  const bad = rc([ok({ isReceipt: true, date: 'yesterday', currency: 'pnd', total: 10, lines: [{ name: 'X', price: 3 }] })]); const b = await receipts.read(bad, req('u1', { image: { mediaType: 'image/jpeg', data: JPG } })); assert.equal(b.date, null); assert.equal(b.currency, null); assert.equal(b.totalMatches, false);
});
test('receipts: not a receipt, caps, provider errors and missing Home bundle all end in "enter it by hand" or a plain code; fake image types are refused', async () => {
  assert.equal((await receipts.read(rc([ok({ isReceipt: false })]), req('u1', { image: { mediaType: 'image/png', data: PNG } }))).reason, 'receipt.notAReceipt');
  const e = await receipts.read(rc([{ status: 500 }, { status: 500 }]), req('u1', { image: { mediaType: 'image/png', data: PNG } })); assert.equal(e.source, 'manual'); assert.equal(e.fallback, 'manual'); assert.equal(e.reason, 'ai.unavailable');
  const capped = rc([]); capped._.db.seed('limits/u1', { quota: { ai: { day: '2026-12-17', dayUsed: 19, month: '2026-12', monthUsed: 19, monthCostMicro: 0 } } }); assert.equal((await receipts.read(capped, req('u1', { image: { mediaType: 'image/png', data: PNG } }))).reason, 'ai.capped');
  const nob = rc([]); nob._.db.seed('entitlements/u1', { effective: { b: YEAR } }); assert.equal(await code(receipts.read(nob, req('u1', { image: { mediaType: 'image/png', data: PNG } }))), 'entitlement.required');
  const ctx = rc([]); assert.equal(await code(receipts.read(ctx, req('u1', { image: { mediaType: 'image/png', data: JPG } }))), 'input.invalid', 'jpeg bytes labelled png'); assert.equal(await code(receipts.read(ctx, req('u1', {}))), 'input.invalid'); assert.equal(ctx._.calls.length, 0);
});
