// What the browser itself can do for Notes, with no key and no server: speech to text, sound recording, shrinking a photo, keeping recordings on this device,
// and watching where the phone is (only while a place reminder exists and the app is open). Every function fails softly with plain words.
const w = () => (typeof window === 'undefined' ? {} : window);
export const speechCtor = () => w().SpeechRecognition || w().webkitSpeechRecognition || null;
export const canRecord = () => !!(w().MediaRecorder && w().navigator && w().navigator.mediaDevices && w().navigator.mediaDevices.getUserMedia);
export const MIC_DENIED = 'The microphone is blocked. Allow it in your browser settings, or type instead.';
export const NO_SPEECH = 'This browser cannot turn speech into text. Use the mic on your keyboard.';
// listen until stop() (or a pause): onText gets everything heard so far
export function listen({ lang, onText, onEnd }) {
  const R = speechCtor(); if (!R) return null; const r = new R(); let said = '', err = '';
  r.lang = lang || (typeof document !== 'undefined' && document.documentElement.lang) || 'en-US'; r.interimResults = true; r.continuous = false;
  r.onresult = (e) => { said = [...e.results].map((x) => x[0].transcript).join(' ').replace(/\s+/g, ' ').trim(); onText && onText(said); };
  r.onerror = (e) => { err = e.error === 'not-allowed' || e.error === 'service-not-allowed' ? MIC_DENIED : e.error === 'network' ? 'Speech needs a connection here. Type it instead.' : 'Nothing was heard. Try again.'; };
  r.onend = () => onEnd && onEnd(said, said ? '' : err);
  try { r.start(); } catch { return null; }
  return { stop: () => { try { r.stop(); } catch { /* ended */ } } };
}
export async function record() {
  if (!canRecord()) return { ok: false, message: 'This browser cannot record sound.' };
  let stream; try { stream = await w().navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return { ok: false, message: MIC_DENIED }; }
  const rec = new (w().MediaRecorder)(stream), parts = [], t0 = Date.now(); rec.ondataavailable = (e) => { if (e.data && e.data.size) parts.push(e.data); }; rec.start();
  const off = () => stream.getTracks().forEach((t) => t.stop());
  return { ok: true, started: t0, stop: () => new Promise((res) => { rec.onstop = () => { off(); const type = (rec.mimeType || 'audio/webm').split(';')[0]; res({ blob: new Blob(parts, { type }), type, secs: (Date.now() - t0) / 1000 }); }; rec.stop(); }), cancel: () => { rec.onstop = null; try { rec.stop(); } catch { /* stopped */ } off(); } };
}
export const b64 = async (blob) => { const u = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
// ---- recordings stay on this device (the server takes no sound files) ----
const DB = 'notes-media';
const db = () => new Promise((res, rej) => { const q = indexedDB.open(DB, 1); q.onupgradeneeded = () => q.result.createObjectStore('m'); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
const tx = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction('m', mode), q = fn(t.objectStore('m')); t.oncomplete = () => { d.close(); res(q.result); }; t.onerror = () => { d.close(); rej(t.error); }; }); };
export const media = { put: (k, blob) => tx('readwrite', (s) => s.put(blob, k)), get: (k) => tx('readonly', (s) => s.get(k)).catch(() => null), del: (k) => tx('readwrite', (s) => s.delete(k)).catch(() => {}) };
// ---- a photo, shrunk on the device ----
const loadImg = (file) => new Promise((res, rej) => { const u = URL.createObjectURL(file), i = new Image(); i.onload = () => { URL.revokeObjectURL(u); res(i); }; i.onerror = () => { URL.revokeObjectURL(u); rej(new Error('not a picture')); }; i.src = u; });
export async function shrink(file, max, quality = 0.8) {
  const img = await loadImg(file), k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', quality);
}
// a small picture for one list row: it travels inside the item's record
export async function thumb(file, limit = 16000) { for (const [px, q] of [[160, 0.75], [128, 0.65], [96, 0.55]]) { const d = await shrink(file, px, q); if (d.length <= limit) return d; } return null; }
export const forAi = async (file) => { const d = await shrink(file, 1600, 0.82); return { mediaType: 'image/jpeg', data: d.slice(d.indexOf(',') + 1) }; };
// ---- where the phone is ----
export function position() {
  const g = w().navigator && w().navigator.geolocation; if (!g) return Promise.resolve({ ok: false, message: 'This device does not say where it is.' });
  return new Promise((res) => g.getCurrentPosition((p) => res({ ok: true, lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }), (e) => res({ ok: false, message: e.code === 1 ? 'Location is blocked. Allow it in your browser settings.' : 'Could not find where you are. Try again outside or near a window.' }), { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }));
}
export function watchPosition(cb) {
  const g = w().navigator && w().navigator.geolocation; if (!g) return () => {};
  const id = g.watchPosition((p) => cb({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }), () => {}, { enableHighAccuracy: false, maximumAge: 60000 }); return () => g.clearWatch(id);
}
