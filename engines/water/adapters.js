// Client side of the two outside services, complete: request, validation of the answer, timeout, one retry, every error with a plain message and a fallback.
// `call(name, payload) -> Promise<response>` is the only thing that touches the network (a Firebase callable, or core/net.js later); it is injected.
// Server contract: features/water/README.md "Server contract". Nothing here changes the goal or the drinks: it only returns data or an error.
import { RULES } from './config.js';

export const MESSAGES = {
  off: 'Turned off in Water settings.',
  'no-key': 'Not switched on yet. It needs a key on the server.',
  offline: 'You are offline. Your goal stays as it is.',
  timeout: 'It took too long. Try again later.',
  'rate-limit': 'Too many requests. Try again in a few minutes.',
  upstream: 'The service is not answering. Try again later.',
  'bad-response': 'The answer did not make sense, so it was ignored.',
  unauthenticated: 'Sign in again to use this.',
  'not-linked': 'No health app is linked yet.',
  permission: 'Allow Water in your health app settings, then try again.',
  unavailable: 'Not available on this device.',
  'no-place': 'Set your place first, so the weather can be found.',
  unknown: 'Something went wrong. Try again later.',
};
export const fail = (code) => ({ ok: false, code: MESSAGES[code] ? code : 'unknown', message: MESSAGES[MESSAGES[code] ? code : 'unknown'] });
// map any thrown error or server error code to ours
export function codeOf(e) {
  const c = String((e && (e.code || (e.error && e.error.code))) || e || '').replace(/^functions\//, '').toLowerCase();
  if (/unauth/.test(c)) return 'unauthenticated'; if (/offline|network|failed-fetch|unavailable-network/.test(c)) return 'offline'; if (/timeout|deadline/.test(c)) return 'timeout';
  if (/rate|resource-exhausted|quota/.test(c)) return 'rate-limit'; if (/no-key|failed-precondition|not-configured/.test(c)) return 'no-key'; if (/not-linked/.test(c)) return 'not-linked';
  if (/permission|denied/.test(c)) return 'permission'; if (/upstream|internal|unavailable|5\d\d/.test(c)) return 'upstream'; return 'unknown';
}
const withTimeout = (p, ms) => new Promise((res, rej) => { const t = setTimeout(() => rej({ code: 'timeout' }), ms); p.then((v) => { clearTimeout(t); res(v); }, (e) => { clearTimeout(t); rej(e); }); });
// one request with a timeout and one retry on a timeout or an upstream error (not on a refusal)
async function ask(call, name, payload, { timeoutMs = RULES.adapterTimeoutMs, retries = RULES.adapterRetries } = {}) {
  if (typeof call !== 'function') return fail('unavailable');
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return fail('offline');
  let last = 'unknown';
  for (let i = 0; i <= retries; i++) {
    try { const r = await withTimeout(Promise.resolve(call(name, payload)), timeoutMs); if (r && r.ok === false) { last = codeOf(r); if (!['upstream', 'timeout'].includes(last)) return fail(last); continue; } return { ok: true, data: r }; }
    catch (e) { last = codeOf(e); if (!['upstream', 'timeout'].includes(last)) return fail(last); }
  }
  return fail(last);
}

// ---- weather: today's high and humidity for a place (server adapter `adapters.weather.forecast`, Open-Meteo behind it) ----
export function createWeatherClient({ call, enabled = () => true, timeoutMs, retries } = {}) {
  return {
    async forecast({ lat, lon, date, tz }) {
      if (!enabled()) return fail('off');
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return fail('no-place');
      const r = await ask(call, 'adapters.weather.forecast', { lat: Math.round(lat * 100) / 100, lon: Math.round(lon * 100) / 100, date, tz }, { timeoutMs, retries });   // rounded: a city, not a street
      if (!r.ok) return r; const d = r.data || {};
      if (d.date !== date || !Number.isFinite(d.tempMaxC) || d.tempMaxC < RULES.tempMinC || d.tempMaxC > RULES.tempMaxC || (d.humidityPct != null && !(d.humidityPct >= 0 && d.humidityPct <= 100))) return fail('bad-response');
      return { ok: true, date: d.date, tempMaxC: d.tempMaxC, humidityPct: d.humidityPct == null ? null : d.humidityPct, source: d.source || 'weather' };
    },
  };
}

// ---- health: water per day. Order: the phone's own health app (native bridge), else the server adapter `adapters.health.water` ----
export function createHealthClient({ call, native = nativeBridge, enabled = () => true, timeoutMs, retries } = {}) {
  return {
    async read({ days = RULES.importDays } = {}) {
      if (!enabled()) return fail('off');
      const n = native && native();
      if (n) {
        try { const r = await withTimeout(Promise.resolve(n.waterByDay({ days })), timeoutMs || RULES.adapterTimeoutMs); return clean(r && r.days, 'apple-health'); }
        catch (e) { const c = /not available/i.test(String(e && e.message)) ? 'unavailable' : /denied|authoriz/i.test(String(e && e.message)) ? 'permission' : codeOf(e); if (!call) return fail(c); }
      }
      const r = await ask(call, 'adapters.health.water', { days }, { timeoutMs, retries });
      if (!r.ok) return r; return clean(r.data && r.data.days, (r.data && r.data.provider) || 'health');
    },
  };
}
function clean(rows, source) {
  if (!Array.isArray(rows)) return fail('bad-response');
  const days = rows.filter((x) => x && /^\d{4}-\d{2}-\d{2}$/.test(x.date) && Number.isFinite(Number(x.ml)) && x.ml >= 0 && x.ml <= RULES.healthMaxMl).map((x) => ({ date: x.date, ml: Math.round(Number(x.ml)) }));
  if (rows.length && !days.length) return fail('bad-response');
  return { ok: true, days, source };
}
// the Capacitor plugin the iPhone app injects (native/ios HHHealth.waterByDay); null in a browser
function nativeBridge() { try { const p = typeof window !== 'undefined' && window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.HHHealth; return p && typeof p.waterByDay === 'function' ? p : null; } catch { return null; } }
