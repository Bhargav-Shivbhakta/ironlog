// Connects services.js to the real server (functions/): weatherForecast, aiRun, foodBarcode and the flags document. No keys, prompts or model names here.
//   const transport = serverTransport({ call: (name, payload) => httpsCallable(fns, name)(payload).then((r) => r.data), flags: () => readDoc('config/flags') });
// What the server does not have yet is listed in README "Questions": the UV and humidity fields of weatherForecast, the tasks skin.readLabel and skin.compare,
// a beauty barcode source and the clinician-link callables. Until then those calls come back as `not_configured` and the screen falls back by hand.
import { PATHS } from './services.js';
const CODE = { 'weather.off': 'not_configured', 'feature.off': 'not_configured', 'ai.off': 'not_configured', 'food.off': 'not_configured', 'weather.rateLimited': 'rate_limited', 'rate.limited': 'rate_limited', 'ai.rateLimited': 'rate_limited',
  'ai.capped': 'quota', 'quota.exceeded': 'quota', 'ai.outOfCredit': 'quota', 'weather.outOfCredit': 'quota', 'input.invalid': 'bad_input', 'input.tooLarge': 'bad_input', 'ai.tooLarge': 'bad_input', 'ai.badOutput': 'bad_input', 'weather.badRequest': 'bad_input',
  'weather.badKey': 'key_invalid', 'ai.keyInvalid': 'key_invalid', 'ai.consentRequired': 'consent_required', 'auth.required': 'sign_in', 'appcheck.required': 'sign_in', 'entitlement.required': 'paid', 'blocked': 'blocked', 'ai.safePath': 'safe_path',
  'weather.down': 'upstream', 'weather.malformed': 'upstream', 'ai.unavailable': 'upstream', 'ai.busy': 'upstream', 'server.error': 'upstream', 'not.found': 'not_found', 'food.notFound': 'not_found' };
const GRPC = { unauthenticated: 'sign_in', 'permission-denied': 'paid', unavailable: 'upstream', 'deadline-exceeded': 'timeout', 'resource-exhausted': 'rate_limited', 'invalid-argument': 'bad_input', 'not-found': 'not_found', 'failed-precondition': 'not_configured' };
export const codeOf = (e) => { const c = (e && ((e.details && e.details.code) || e.serverCode)) || ''; if (CODE[c]) return CODE[c]; const g = String((e && e.code) || '').replace('functions/', ''); return CODE[g] || GRPC[g] || 'upstream'; };
const fail = (code, message) => ({ error: { code, message: message || '' } });

export function serverTransport({ call, flags = async () => null }) {
  const ai = async (task, input) => { const r = await call('aiRun', { task, input }); if (!r || r.source === 'rules') throw Object.assign(new Error(r ? r.reason : 'ai'), { serverCode: r && r.reason }); return r.proposal || r.result; };
  return async function transport(path, body) {
    try {
      if (path === PATHS.capabilities) {
        const f = (await flags().catch(() => null)) || null; if (!f) return { ai: false, weather: false, beauty: false, share: false };
        const a = f.adapters || {}, ks = f.killSwitch || {};
        return { ai: !ks.ai && f.aiKeyPresent !== false && f.skinAi === true, weather: !!(a.openmeteo && a.openmeteo.enabled) && f.skinUv === true, beauty: !!(a.openbeautyfacts && a.openbeautyfacts.enabled), share: f.skinShare === true };
      }
      if (path === PATHS.weather) { const r = await call('weatherForecast', { lat: body.lat, lng: body.lon }); return { source: 'open-meteo', days: r.days || [], current: r.current || null }; }
      if (path === PATHS.barcode) { const r = await call('foodBarcode', { barcode: body.code, kind: 'beauty' }); return { item: r.item, source: r.source }; }
      if (path === PATHS.label) { const o = await ai('skin.readLabel', { image: { mediaType: body.mime, data: body.image } }); return { result: o }; }
      if (path === PATHS.compare) { const o = await ai('skin.compare', { images: body.images.map((i) => ({ role: i.role, date: i.date, mediaType: i.mime, data: i.image })), consent: body.consent === true }); return { result: o }; }
      if (path === PATHS.face) { const o = await ai('skin.face', { image: { mediaType: body.mime, data: body.image }, consent: body.consent === true }); return { result: o }; }
      if (path === PATHS.shareCreate) return await call('skinShareCreate', body);
      if (path === PATHS.shareRevoke) return await call('skinShareRevoke', body);
      if (path === PATHS.shareOpens) return await call('skinShareOpens', body);
      return fail('not_configured');
    } catch (e) { return fail(codeOf(e), e && e.message); }
  };
}
