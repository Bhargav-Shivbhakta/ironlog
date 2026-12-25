// Weather on Today (HUB-017…024): the banner line, the laptop sidebar card and the Weather sheet. Forecasts and city search go through the
// server adapter (`weather.forecast`, `maps.geocode`; functions/adapters/openmeteo.js, mapbox.js). Off at the server = a plain message, never
// made-up numbers. The person's choices are the `settings/weather` record; the last reading is kept on the device (20 minutes fresh).
import { overlayCss } from './overlay-css.js';
import { say } from './settings-ui.js';
import { icon as ic } from '../../core/ui/icon.js';
import { escapeHTML as esc } from '../../core/widgets/frame.js';
import { openSheet } from '../../core/ui/sheet.js';
import { getHub } from '../hub-ref.js';
import { sunTimes } from './sun.js';
import { arcHTML } from './units.js';
import * as R from '../../core/region/region.js';

const TTL = 20 * 60000;
// today's sunrise and sunset at the chosen (or found) place; null while there is none, and the banner then shows no times
export function sunFor(dateKey) {
  const p = slots[0]?.place || state?.places[0]; if (!p) return null;
  const [y, m, d] = dateKey.split('-').map(Number);
  return sunTimes(dateKey, p.lat, p.lon, -new Date(y, m - 1, d, 12).getTimezoneOffset());
}
export const CODES = {
  0: ['sun', 'Clear sky'], 1: ['sun', 'Mostly clear'], 2: ['cloud-sun', 'Partly cloudy'], 3: ['cloud', 'Overcast'], 45: ['cloud', 'Foggy'], 48: ['cloud', 'Freezing fog'],
  51: ['cloud-rain', 'Light drizzle'], 53: ['cloud-rain', 'Drizzle'], 55: ['cloud-rain', 'Heavy drizzle'], 56: ['cloud-rain', 'Freezing drizzle'], 57: ['cloud-rain', 'Freezing drizzle'],
  61: ['cloud-rain', 'Light rain'], 63: ['cloud-rain', 'Rain'], 65: ['cloud-rain', 'Heavy rain'], 66: ['cloud-rain', 'Freezing rain'], 67: ['cloud-rain', 'Freezing rain'],
  71: ['cloud', 'Light snow'], 73: ['cloud', 'Snow'], 75: ['cloud', 'Heavy snow'], 77: ['cloud', 'Snow grains'],
  80: ['cloud-rain', 'Rain showers'], 81: ['cloud-rain', 'Rain showers'], 82: ['cloud-rain', 'Violent showers'], 85: ['cloud', 'Snow showers'], 86: ['cloud', 'Snow showers'],
  95: ['zap', 'Thunderstorm'], 96: ['zap', 'Thunderstorm, hail'], 99: ['zap', 'Thunderstorm, hail'],
};
export const codeOf = (c) => CODES[c] || ['cloud', 'Unknown'];
export const defaultUnit = (lang) => (/-(US|LR|MM)$/i.test(lang || '') ? 'F' : 'C');
export const temp = (c, unit) => (Number.isFinite(c) ? Math.round(unit === 'F' ? c * 9 / 5 + 32 : c) + '°' : '—');
export const wind = (kmh, unit) => (Number.isFinite(kmh) ? (unit === 'F' ? `${Math.round(kmh * 0.621371)} mph` : `${Math.round(kmh)} km/h`) : '—');
const okPlace = (p) => (p && Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180 ? { lat: p.lat, lon: p.lon, label: String(p.label || 'Chosen place').slice(0, 60) } : null);
export const clean = (r, lang) => ({ on: !r || r.on !== false, unit: r && (r.unit === 'C' || r.unit === 'F') ? r.unit : defaultUnit(lang), places: [0, 1].map((i) => okPlace(r && r.places && r.places[i])) });
export const why = (e) => (!e ? '' : /\.off\b|unavailable|Not available/i.test(`${e.code || ''} ${e.message || ''}`) ? 'Weather is not switched on yet.' : /offline|network|fetch/i.test(e.message || '') ? 'No connection. Try again when you are online.' : 'The weather service did not answer. Try again.');

let state = null, loading = null;
const slots = [null, null];                 // {place, data, error, at, stale}
const watchers = new Set();
const hub = () => getHub();
const lang = () => (typeof navigator !== 'undefined' ? navigator.language : 'en-GB');
const draw = () => watchers.forEach((f) => f());

async function settings() {
  if (state) return state;
  const h = await hub(), r = await h.store.get({ kind: 'settings', id: 'weather' }).catch(() => null);
  return (state = state || clean(r, lang()));
}
async function save() { const h = await hub(); await h.store.create('settings', { on: state.on, places: state.places }, { id: 'weather' }); }      // units: Language and region (core/region), the old unit field is kept as it was
// Today settings › Weather › Show weather on Today (the one switch; the weather sheet no longer has its own)
export async function isOn() { return (await settings()).on; }
export async function setOn(on) { await settings(); state.on = !!on; await save(); draw(); if (on) await refresh(); }

// the device's position, only when the person already allowed it (a first load never asks)
const gps = () => new Promise((ok, no) => (navigator.geolocation ? navigator.geolocation.getCurrentPosition((p) => ok({ lat: Math.round(p.coords.latitude * 100) / 100, lon: Math.round(p.coords.longitude * 100) / 100, label: 'Your location' }), no, { timeout: 8000, maximumAge: 600000 }) : no(new Error('This device cannot find its place.'))));
async function mainPlace() {
  if (state.places[0]) return state.places[0];
  const perm = await navigator.permissions?.query({ name: 'geolocation' }).catch(() => null);
  if (perm && perm.state === 'granted') { const p = await gps().catch(() => null); if (p) return p; }
  const h = await hub(), d = await h.place.load();
  return d ? { lat: d.lat, lon: d.lon, label: 'Home' } : null;
}

async function read(slot, place, force) {
  const h = await hub(), key = 'weather.peek.v1.' + slot, kept = await h.kv.get(key).catch(() => null);
  const same = kept && kept.lat === place.lat && kept.lon === place.lon;
  if (same && !force && h.now() - kept.at < TTL) return { place, data: kept.data, at: kept.at };
  try {
    if (!h.call) throw Object.assign(new Error('Not available yet'), { code: 'weather.off' });
    const data = await h.call('weather.forecast', { lat: place.lat, lng: place.lon });
    if (!data || !data.current || !Array.isArray(data.days)) throw new Error('bad answer');
    await h.kv.set(key, { lat: place.lat, lon: place.lon, at: h.now(), data }).catch(() => {});
    return { place, data, at: h.now() };
  } catch (e) { return same ? { place, data: kept.data, at: kept.at, stale: true } : { place, error: why(e) }; }
}
export function refresh(force = false) {
  if (loading) return loading;
  loading = (async () => {
    await settings();
    if (!state.on) { slots[0] = slots[1] = null; return; }
    const places = [await mainPlace(), state.places[1]];
    await Promise.all(places.map(async (p, i) => { slots[i] = p ? await read(i, p, force) : null; }));
  })().catch(() => {}).finally(() => { loading = null; draw(); });
  return loading;
}

// ----- the banner line and the sidebar card -----
const lineText = () => {
  const s = slots[0];
  if (!state) return { icon: 'cloud-sun', html: '<b>Weather</b>', label: 'Weather' };
  if (!s) return { icon: 'map-pin', html: '<u>Set your place</u>', label: 'Weather: set your place' };
  if (s.error) return { icon: 'cloud', html: '<b>Weather</b> unavailable', label: s.error };
  const c = s.data.current, t = R.tempText(c.tempC), words = codeOf(c.code)[1];
  return { icon: codeOf(c.code)[0], html: `<b>${t}</b> ${esc(words)} · ${esc(s.place.label)}`, label: `Weather: ${t} ${words}, ${s.place.label}` };
};
const lineInner = () => { const l = lineText(); return { l, html: `${ic(l.icon)}<span>${l.html}</span>` }; };
// '' while weather is off; the same height before and after the forecast arrives, so pages are dealt once
export function lineHTML() { if (state && !state.on) return ''; const { l, html } = lineInner(); return `<button type="button" class="wxline" data-act="weather.open" aria-label="${esc(l.label)}. Open weather">${html}</button>`; }
export const cardHTML = () => { const l = lineText(); return state && !state.on ? `${ic('cloud')}<span>Weather is off</span>` : `${ic(l.icon)}<span>${l.html}</span>`; };
function paint(root) {
  if (!state) return;
  if (state.on) for (const host of root.querySelectorAll('.p-top, .mast, .hero-c, .td-ah')) {      // switched back on: the line comes back without a redraw
    if (!host.querySelector('.wxline')) (host.classList.contains('hero-c') ? host.querySelector('h1') : host.lastElementChild)?.insertAdjacentHTML('afterend', lineHTML());
  }
  for (const m of root.querySelectorAll('.mast[data-date]')) {      // the sun's path arrives with the place
    const html = arcHTML(+m.dataset.min, sunFor(m.dataset.date)), old = m.querySelector('.arc');
    if (old) { if (html) old.outerHTML = html; else old.remove(); } else if (html) m.querySelector('.dmrow')?.insertAdjacentHTML('afterend', html);
  }
  for (const el of root.querySelectorAll('.wxline')) {
    if (!state.on) { el.remove(); continue; }
    // compared with what was last written, not with innerHTML: the browser's serialization never equals the markup, so every paint rewrote the line (a
    // new layout of the whole shell each time; 5 rewrites on a laptop open, A10 2026-12-25)
    const { l, html } = lineInner(), label = l.label + '. Open weather'; if (el.__wx !== html) { el.innerHTML = html; el.__wx = html; } if (el.getAttribute('aria-label') !== label) el.setAttribute('aria-label', label);
  }
  for (const el of root.querySelectorAll('.side-wx')) { const h = cardHTML(); if (el.__wx !== h) { el.innerHTML = h; el.__wx = h; } }
}
// draw what is known into the page now, fetch if old, and keep drawing after changes
let shown = null;
export function watch(root) {
  if (shown !== root) { shown = root; watchers.clear(); watchers.add(() => paint(root)); }
  paint(root);
  if (!state || (state.on && (!slots[0] || Date.now() - (slots[0].at || 0) > TTL))) return refresh();
  return Promise.resolve();
}

// ----- the sheet -----
function slotHTML(i) {
  const s = slots[i];
  if (!s) return `<p class="wsub">${i ? 'No second city yet.' : 'No place yet. Use your location or search for a city.'}</p>`;
  if (s.error) return `<p class="t-subhead semibold">${esc(s.place.label)}</p><p class="wsub" role="status">${esc(s.error)}</p>`;
  const c = s.data.current, d = s.data.days, day = (k) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(k + 'T00:00:00Z').getUTCDay()];
  return `<div class="wx-now">${ic(codeOf(c.code)[0])}<b>${R.tempText(c.tempC)}</b><span><span class="semibold">${esc(s.place.label)}</span><span class="wsub">${esc(codeOf(c.code)[1])}${Number.isFinite(c.feelsC) ? ' · feels ' + R.tempText(c.feelsC) : ''}${s.stale ? ' · saved reading' : ''}</span></span></div>` +
    `<p class="wsub">H ${R.tempText(d[0]?.maxC)} · L ${R.tempText(d[0]?.minC)} · Wind ${R.windText(c.windKmh)}${Number.isFinite(d[0]?.humidityPct) ? ` · Humidity ${d[0].humidityPct}\u00a0%` : ''}${Number.isFinite(d[0]?.rainPct) ? ` · Rain ${d[0].rainPct}\u00a0%` : ''}</p>` +
    `<ul class="wx-days" role="list">${d.slice(1, 6).map((x) => `<li><span>${day(x.date)}</span>${ic(codeOf(x.code)[0], 'icon--s')}<span class="sr-only">${esc(codeOf(x.code)[1])}</span><b>${R.tempText(x.maxC)}</b><span>${R.tempText(x.minC)}</span></li>`).join('')}</ul>`;
}
const b = (act, label, icon = '', cls = 'btn--neutral') => `<button type="button" class="btn btn--s ${cls}" data-act="${act}">${icon ? ic(icon, 'icon--s') : ''}${label}</button>`;

export function weatherSheet() {
  let edit = null, q = '', results = null, msg = '', off = false;      // edit: the slot whose place is being changed
  const body = () => {
    if (!state) return '<p class="wsub">Loading…</p>';
    const toggle = '';          // Show weather on Today: its one home is Today settings › Weather (Settings v2)
    if (!state.on) return '<p class="wsub" role="status">Weather is off.</p>';
    if (edit != null) {
      return `<p class="list-head">${edit ? 'Second city' : 'Your place'}</p><form class="wx-search" data-wx-form><input class="input" aria-label="Search a city" placeholder="Search a city" value="${esc(q)}" autocomplete="off" data-wx-q><button type="submit" class="btn btn--secondary">Search</button></form>` +
        (msg ? `<p class="wsub" role="status">${esc(msg)}</p>` : '') +
        (results ? `<ul class="list" role="list">${results.map((r, n) => `<li><button type="button" class="row" data-act="wx.pick|${n}"><span class="row-text"><span class="row-title">${esc(r.name)}</span><span class="row-sub">${esc(r.address || '')}</span></span></button></li>`).join('')}</ul>` : '') +
        (off ? `<form class="wx-ll" data-wx-ll><label class="set-field"><span>Latitude</span><input class="input" name="lat" inputmode="decimal"></label><label class="set-field"><span>Longitude</span><input class="input" name="lon" inputmode="decimal"></label><button type="submit" class="btn btn--secondary">Use these</button></form>` : '') +
        `<div class="wrow2">${b('wx.gps', 'Use my location', 'locate-fixed', 'btn--secondary')}${edit === 1 && state.places[1] ? b('wx.rm', 'Remove this city', 'trash-2') : ''}${edit === 0 && state.places[0] ? b('wx.auto', 'Back to automatic') : ''}${b('wx.cancel', 'Cancel')}</div>`;
    }
    return toggle + (msg ? `<p class="wsub" role="status">${esc(msg)}</p>` : '') +
      `<section class="wx-slot">${slotHTML(0)}<div class="wrow2">${b('wx.edit|0', 'Change location', 'map-pin', 'btn--secondary')}${slots[0] && !slots[0].error ? b('wx.default', 'Set as default location') : ''}${slots[0] ? b('wx.again', 'Refresh', 'refresh-cw') : ''}</div></section>` +
      `<section class="wx-slot">${slotHTML(1)}<div class="wrow2">${b('wx.edit|1', state.places[1] ? 'Change second city' : 'Add a second city', state.places[1] ? 'map-pin' : 'plus', 'btn--secondary')}</div></section>` ;
  };
  const s = openSheet({ title: 'Weather', body: `<div class="set-form wx">${body()}</div>`, detent: 'large' });
  if (innerWidth >= 701 && s.el.classList.contains('sheet')) { overlayCss(); s.el.dataset.shape = 'wxpop'; }      // beside the sidebar's weather (today-weather)
  const redraw = () => { if (!s.el.isConnected) return; const y = s.body.scrollTop, f = s.body.contains(document.activeElement) ? document.activeElement.dataset.act : null; s.body.innerHTML = `<div class="set-form wx">${body()}</div>`; s.body.scrollTop = y; if (f) s.body.querySelector(`[data-act="${CSS.escape(f)}"]`)?.focus({ preventScroll: true }); };
  const choose = async (place) => { state.places[edit] = okPlace(place); edit = null; results = null; q = ''; msg = ''; await save(); redraw(); await refresh(true); redraw(); };
  const offerUndo = (message, n, was) => { if (was) say(message, async () => { state.places[n] = was; await save(); await refresh(true); redraw(); }); };
  const acts = {
    'wx.edit'(v) { edit = +v; q = ''; results = null; msg = ''; off = false; redraw(); s.body.querySelector('[data-wx-q]')?.focus(); },
    'wx.cancel'() { edit = null; msg = ''; },
    async 'wx.pick'(v) { const r = results[+v]; await choose({ lat: r.lat, lon: r.lng ?? r.lon, label: r.name }); },
    async 'wx.gps'() { try { const p = await gps(); await choose(edit === 0 ? null : p); if (!state.places[0]) await refresh(true); } catch (e) { msg = e && e.code === 1 ? 'Location is blocked for this site. Search for a city instead.' : 'Your location could not be found. Search for a city instead.'; } },
    async 'wx.rm'() { const was = state.places[1]; state.places[1] = null; slots[1] = null; edit = null; await save(); offerUndo('City removed', 1, was); },
    async 'wx.auto'() { const was = state.places[0]; state.places[0] = null; edit = null; await save(); offerUndo('Back to automatic', 0, was); await refresh(true); },
    async 'wx.default'() { const h = await hub(), p = slots[0].place, r = await h.place.set({ lat: p.lat, lon: p.lon }); msg = r.ok ? `${p.label} is your default location.` : r.message; },
    async 'wx.again'() { await refresh(true); msg = slots[0]?.error || (slots[0]?.stale ? 'No new reading. This is the saved one.' : 'Up to date.'); },
  };
  const run = async (el) => { const [k, v] = el.dataset.act.split('|'); if (!acts[k]) return; try { await acts[k](v, el); } catch (e) { msg = e?.message || 'That did not work.'; } redraw(); };
  s.el.addEventListener('click', (e) => { const el = e.target.closest('[data-act^="wx."]'); if (el && el.tagName === 'BUTTON') run(el); });
  s.el.addEventListener('change', (e) => { const el = e.target.closest('input[data-act^="wx."]'); if (el) run(el); });
  s.el.addEventListener('input', (e) => { if (e.target.matches('[data-wx-q]')) q = e.target.value; });
  s.el.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (e.target.matches('[data-wx-ll]')) { const f = new FormData(e.target), lat = parseFloat(f.get('lat')), lon = parseFloat(f.get('lon')); if (!okPlace({ lat, lon })) { msg = 'Latitude is -90 to 90, longitude -180 to 180.'; return redraw(); } return choose({ lat, lon, label: `${lat.toFixed(2)}, ${lon.toFixed(2)}` }); }
    if (q.trim().length < 2) { msg = 'Type at least two letters.'; return redraw(); }
    msg = 'Searching…'; results = null; redraw();
    try {
      const h = await hub(); if (!h.call) throw Object.assign(new Error('Not available yet'), { code: 'maps.off' });
      const r = await h.call('maps.geocode', { q: q.trim(), limit: 5 });
      results = (r && r.results) || []; msg = results.length ? '' : 'No matches.';
    } catch (err) { off = true; msg = /\.off\b|Not available/i.test(`${err.code || ''} ${err.message || ''}`) ? 'City search is not switched on yet. Use your location, or type the two numbers.' : 'City search did not answer. Try again, or type the two numbers.'; }
    redraw();
  });
  if (!state) settings().then(redraw).catch(() => { msg = 'Still starting. Try again.'; redraw(); });
  refresh().then(redraw);
  return s;
}
