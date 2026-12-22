// Client side of the outside services Skin uses: weather and UV, a beauty barcode lookup, label reading (AI), the photo comparison (AI, asks first, every time) and the
// clinician link. Complete on the client: request building, response checking, every error as a plain message with a fallback, a switch per feature that stays OFF
// until the server says its key exists. The server side is another builder's job (README "Server contract"). `transport(path, body)` is injected.
export const PATHS = Object.freeze({ capabilities: 'skin/capabilities', weather: 'skin/weather', barcode: 'skin/barcode', label: 'ai/skin/label', compare: 'ai/skin/compare', face: 'ai/skin/face', shareCreate: 'skin/share/create', shareRevoke: 'skin/share/revoke', shareOpens: 'skin/share/opens' });
export const FEATURES = Object.freeze([
  { key: 'weather', title: 'Weather and UV', needs: 'weather', line: 'Adds sunscreen on bright days and a richer moisturiser in dry air.' },
  { key: 'barcode', title: 'Scan a barcode', needs: 'beauty', line: 'Scan a product and fill in its name and ingredients.' },
  { key: 'label', title: 'Read a label photo', needs: 'ai', line: 'Take a photo of the label. You check what it read.' },
  { key: 'compare', title: 'Describe what changed (AI)', needs: 'ai', line: 'Sends two photos you pick to AI. Asks first, every time.' },
  { key: 'face', title: 'Describe one photo (AI)', needs: 'ai', line: 'Sends only the face area of a photo you pick. Asks first, every time.' },
  { key: 'clinician', title: 'Clinician link', needs: 'share', line: 'A page for your doctor. Expires in 7 days.' },
]);
export const ERRORS = Object.freeze({
  not_configured: { say: 'This is not switched on yet.', fallback: 'manual' }, offline: { say: 'You are offline. Nothing was sent.', fallback: 'manual' },
  timeout: { say: 'That took too long. Try again.', fallback: 'manual', retry: true }, rate_limited: { say: 'Too many requests for now. Try again in a minute.', fallback: 'manual', retry: true },
  quota: { say: 'You have used this month’s AI limit. You can still do it by hand.', fallback: 'manual' }, not_found: { say: 'We could not find that. Add it by hand.', fallback: 'manual' },
  bad_input: { say: 'That could not be read. Try a clearer photo.', fallback: 'manual', retry: true }, upstream: { say: 'The service is not answering. Try again later.', fallback: 'manual', retry: true },
  consent_required: { say: 'Nothing was sent. Say yes first.', fallback: 'manual' }, sign_in: { say: 'Sign in again to use this.', fallback: 'manual' }, paid: { say: 'This is part of the Skin plan. You can still do it by hand.', fallback: 'manual' },
  blocked: { say: 'This is not available for your age group.', fallback: 'manual' }, safe_path: { say: 'We cannot help with that here. Please see a doctor about anything painful or new.', fallback: 'manual' },
  key_invalid: { say: 'The key for this service was refused. It needs a check in Settings.', fallback: 'manual' }, no_place: { say: 'Set your place first.', fallback: 'manual' },
  bad_response: { say: 'The answer made no sense. Nothing was changed.', fallback: 'manual' }, unknown: { say: 'Something went wrong. Try again.', fallback: 'manual', retry: true },
});
const fail = (code, extra) => ({ ok: false, code: ERRORS[code] ? code : 'unknown', ...(ERRORS[code] || ERRORS.unknown), ...extra });
// the AI photo notes may describe change only: never a condition, a grade or a score (health-compliance rule 6)
const BANNED = /\b(acne|eczema|psoriasis|rosacea|melasma|melanoma|cancer|carcinoma|dermatitis|infection|diagnos\w*|disease|disorder|syndrome|severity|severe|grade|score|rating|percent)\b|%|out of 10/i;
export const cleanNotes = (notes) => (Array.isArray(notes) ? notes : []).map((s) => String(s || '').replace(/\s+/g, ' ').trim()).filter((s) => s && s.length <= 160 && !BANNED.test(s)).slice(0, 3);
export const CONSENT = (n = 2) => ({ title: 'Send ' + n + ' photos to AI?', lines: ['This sends these ' + n + ' photos to our AI partner to describe what changed.', 'It does not diagnose or score your skin.', 'Your photos are locked on your phone. These ' + n + ' are opened once and sent. Nothing else leaves.'], yes: 'Send them', no: 'Not now', label: 'AI estimate. Check it.' });
const num = (v, a, b) => (Number.isFinite(+v) && +v >= a && +v <= b ? +v : null);

export function createServices({ transport, kv = null, online = () => (typeof navigator === 'undefined' ? true : navigator.onLine !== false), timeoutMs = 15000 }) {
  const mem = {}; let caps = null, capsAt = 0; const KEY = (k) => 'skin.svc.' + k;
  async function call(path, body) {
    if (!online()) return fail('offline');
    let timer, res;
    try { res = await Promise.race([transport(path, body), new Promise((_, rej) => { timer = setTimeout(() => rej(Object.assign(new Error('timeout'), { code: 'timeout' })), timeoutMs); })]); }
    catch (e) { return fail(e && ERRORS[e.code] ? e.code : e && /abort|timeout/i.test(String(e && e.message)) ? 'timeout' : /network|fetch|failed/i.test(String(e && e.message)) ? 'offline' : 'upstream'); }
    finally { clearTimeout(timer); }
    if (!res || typeof res !== 'object') return fail('upstream');
    if (res.error) return fail(res.error.code, { detail: res.error.message || '', retryAfter: res.error.retryAfterSec || null });
    return { ok: true, data: res };
  }
  async function capabilities(force) {
    if (caps && !force && Date.now() - capsAt < 60000) return caps;
    const r = await call(PATHS.capabilities, {}); caps = r.ok ? { ai: !!r.data.ai, weather: !!r.data.weather, beauty: !!r.data.beauty, share: !!r.data.share } : { ai: false, weather: false, beauty: false, share: false, error: r.code }; capsAt = Date.now(); return caps;
  }
  const flag = async (k) => { if (k in mem) return mem[k]; let v = false; if (kv) { try { v = (await kv.get(KEY(k))) === true; } catch { /* off */ } } return (mem[k] = v); };
  async function setFlag(k, on) {
    const f = FEATURES.find((x) => x.key === k); if (!f) return { ok: false };
    if (on) { const c = await capabilities(); if (!c[f.needs]) return { ok: false, reason: 'no_key', say: 'Needs a key on the server first. Ask whoever runs this app.' }; }
    mem[k] = !!on; if (kv) { try { await kv.set(KEY(k), !!on); } catch { /* memory */ } } return { ok: true };
  }
  const settings = async () => { const c = await capabilities(); return Promise.all(FEATURES.map(async (f) => ({ ...f, available: !!c[f.needs], on: (await flag(f.key)) && !!c[f.needs] }))); };
  const gate = async (k) => ((await flag(k)) ? null : fail('not_configured', { off: true }));
  return {
    capabilities, settings, setFlag, isOn: flag,
    // today's weather for the place {lat, lon, tz}: {date, uvMax|null, tempMaxC, tempMinC|null, humidityPct|null, rainPct|null}
    async weather(place, date) {
      const g = await gate('weather'); if (g) return g; if (!place || !Number.isFinite(+place.lat) || !Number.isFinite(+place.lon)) return fail('no_place');
      const r = await call(PATHS.weather, { lat: Math.round(place.lat * 100) / 100, lon: Math.round(place.lon * 100) / 100, date, tz: place.tz || null }); if (!r.ok) return r;
      const d = r.data.days ? r.data.days.find((x) => x.date === date) : r.data; if (!d || (d.date && d.date !== date)) return fail('bad_response');
      const w = { date, uvMax: num(d.uvMax ?? d.uvIndexMax, 0, 20), tempMaxC: num(d.tempMaxC ?? d.maxC, -60, 60), tempMinC: num(d.tempMinC ?? d.minC, -60, 60), humidityPct: num(d.humidityPct, 0, 100), rainPct: num(d.rainPct, 0, 100) };
      return w.tempMaxC == null && w.uvMax == null ? fail('bad_response') : { ok: true, weather: w, source: r.data.source || 'forecast' };
    },
    // a beauty product by barcode: {name, brand, ingredients[], size?} (every field optional except name)
    async barcode(code) {
      const g = await gate('barcode'); if (g) return g; if (!/^\d{8,14}$/.test(String(code || ''))) return fail('bad_input');
      const r = await call(PATHS.barcode, { code: String(code) }); if (!r.ok) return r; const it = r.data.item || r.data; if (!it || typeof it.name !== 'string' || !it.name.trim()) return fail('not_found');
      return { ok: true, item: { name: [it.name, it.brand].filter(Boolean).join(', ').slice(0, 80), brand: it.brand || '', ingredients: (Array.isArray(it.ingredients) ? it.ingredients : String(it.ingredients || '').split(',')).map((x) => String(x).trim().toLowerCase()).filter(Boolean).slice(0, 80), size: it.size || '', barcode: String(code) }, source: r.data.source || '' };
    },
    // read a label photo (printed name, ingredients, months after opening, best-before); the person checks it
    async label({ image, mime = 'image/jpeg' }) {
      const g = await gate('label'); if (g) return g; if (!image) return fail('bad_input');
      const r = await call(PATHS.label, { image, mime }); if (!r.ok) return r; const o = r.data.result || r.data; if (!o || typeof o !== 'object') return fail('bad_response');
      const pao = num(o.paoMonths, 1, 60), ing = Array.isArray(o.ingredients) ? o.ingredients.map((x) => String(x).trim().toLowerCase()).filter(Boolean).slice(0, 80) : [];
      if (!o.name && !ing.length && pao == null) return fail('bad_input');
      return { ok: true, fields: { name: o.name ? String(o.name).slice(0, 80) : '', ingredients: ing, paoMonths: pao, bestBefore: /^\d{4}-\d{2}-\d{2}$/.test(o.bestBefore || '') ? o.bestBefore : null }, label: 'AI estimate. Check it.' };
    },
    // two photos, described in plain words. Asks first, EVERY time: without `confirmed: true` for this call, nothing is sent.
    async compare({ before, after, confirmed }) {
      const g = await gate('compare'); if (g) return g; if (confirmed !== true) return fail('consent_required', { consent: CONSENT(2) });
      if (!before || !after || !before.image || !after.image) return fail('bad_input');
      const r = await call(PATHS.compare, { images: [{ role: 'before', date: before.date, image: before.image, mime: before.mime || 'image/jpeg' }, { role: 'after', date: after.date, image: after.image, mime: after.mime || 'image/jpeg' }], consent: true });
      if (!r.ok) return r; const notes = cleanNotes((r.data.result || r.data).notes);
      return notes.length ? { ok: true, notes, label: 'AI estimate. Check it.', note: 'Describes change only. Not a diagnosis.' } : fail('safe_path');
    },
    // one cropped photo, described in plain words. Asks first, every time.
    async face({ image, mime = 'image/jpeg', date, confirmed }) {
      const g = await gate('face'); if (g) return g; if (confirmed !== true) return fail('consent_required'); if (!image) return fail('bad_input');
      const r = await call(PATHS.face, { image, mime, date, consent: true }); if (!r.ok) return r; const notes = cleanNotes((r.data.result || r.data).notes);
      return notes.length ? { ok: true, notes, label: 'AI estimate. Check it.', note: 'Describes what is visible. Not a diagnosis.' } : fail('safe_path');
    },
    async shareCreate(bundle) { const g = await gate('clinician'); if (g) return g; const r = await call(PATHS.shareCreate, { bundle, days: 7 }); if (!r.ok) return r; const d = r.data; return d.id && d.url ? { ok: true, id: d.id, url: d.url, expiresAt: d.expiresAt || null } : fail('bad_response'); },
    async shareRevoke(id) { const r = await call(PATHS.shareRevoke, { id }); return r.ok ? { ok: true } : r; },
    async shareOpens(id) { const r = await call(PATHS.shareOpens, { id }); return r.ok ? { ok: true, opens: (r.data.opens || []).map((x) => ({ at: x.at })) } : r; },
  };
}
