// The photo vault's keys, end to end (Web Crypto only). A random master key locks every photo on the device; the master key is stored wrapped by a key made from the
// recovery key the person writes down. The server holds the wrapped key and ciphertext: never the master key, never the recovery key. Lose the recovery key and
// the device copy, and the photos cannot be opened by anyone (said plainly in the app). AES-256-GCM, a fresh 96-bit IV per file, PBKDF2-SHA-256 for the recovery key.
const enc = new TextEncoder(), dec = new TextDecoder();
const subtle = () => globalThis.crypto.subtle, rnd = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n));
export const VAULT_V = 1, ITER = 310000, ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';    // Crockford base 32: no I, L, O, U
const b64 = (u8) => { let s = ''; for (const b of u8) s += String.fromCharCode(b); return btoa(s); };
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export { b64, unb64 };

// 20 characters = 100 random bits, shown as 5 groups of 4
export function newRecoveryKey() {
  const bytes = rnd(20); let out = ''; for (const b of bytes) out += ALPHABET[b & 31];
  return out.match(/.{4}/g).join('-');
}
// typed by hand: case, spaces, dashes and look-alikes (O for 0, I or L for 1) do not matter
export function normaliseKey(text) {
  const t = String(text || '').toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  return t.length === 20 && [...t].every((c) => ALPHABET.includes(c)) ? t : null;
}
export const formatKey = (t) => t.match(/.{4}/g).join('-');
async function kekFrom(key20, salt, iter) {
  const base = await subtle().importKey('raw', enc.encode('skin-vault:' + key20), 'PBKDF2', false, ['deriveKey']);
  return subtle().deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const aesKey = (raw, usages = ['encrypt', 'decrypt']) => subtle().importKey('raw', raw, 'AES-GCM', false, usages);   // non-extractable: the device copy can be used, not read out

const AAD = () => enc.encode('skin-vault-v' + VAULT_V);
// the stored record for these master key bytes under a recovery key; `vid` names the vault (it stays the same when the recovery key changes)
async function wrap(raw, recovery, iter, vid) {
  const salt = rnd(16), iv = rnd(12), kek = await kekFrom(normaliseKey(recovery), salt, iter);
  const wrapped = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv, additionalData: AAD() }, kek, raw));
  return { v: VAULT_V, vid, iter, salt: b64(salt), iv: b64(iv), wrapped: b64(wrapped) };
}
async function unwrap(doc, recoveryText) {
  const k = normaliseKey(recoveryText); if (!k || !doc || doc.v !== VAULT_V) return null;
  try { const kek = await kekFrom(k, unb64(doc.salt), doc.iter); return new Uint8Array(await subtle().decrypt({ name: 'AES-GCM', iv: unb64(doc.iv), additionalData: AAD() }, kek, unb64(doc.wrapped))); } catch { return null; }
}
// The spare: the master key bytes sealed under a key that never leaves this device, kept while the vault is unlocked here and removed by Lock. It is what lets an unlocked
// device make a new recovery key when the old one is lost.
async function spareOf(raw, vid) { const dk = await subtle().generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']), iv = rnd(12); return { vid, dk, iv, box: new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv }, dk, raw)) }; }

// Make a vault. Returns {doc, recovery}: doc is what the server stores; recovery is shown once. (setUpVault also opens it and returns the usable key and the spare.)
export async function createVault({ iter = ITER, recovery = newRecoveryKey() } = {}) {
  const master = rnd(32), doc = await wrap(master, recovery, iter, b64(rnd(9))); master.fill(0);
  return { doc, recovery };
}
// Open the vault with the recovery key; returns the master CryptoKey (non-extractable) or null when the key is wrong. `keep(spare)` receives the device spare.
export async function openVault(doc, recoveryText, keep = null) {
  const raw = await unwrap(doc, recoveryText); if (!raw) return null;
  const key = await aesKey(raw); if (keep) await keep(await spareOf(raw, doc.vid)); raw.fill(0); return key;
}
// Re-wrap the same master key under a new recovery key (photos are not touched), from the old recovery key
export async function rotateRecovery(doc, oldRecovery, { iter = ITER, recovery = newRecoveryKey() } = {}) {
  const raw = await unwrap(doc, oldRecovery); if (!raw) return null;
  const out = { doc: await wrap(raw, recovery, iter, doc.vid), recovery }; raw.fill(0); return out;
}
// ...or from the spare of an unlocked device (the old recovery key is not needed). Null when the spare belongs to another vault.
export async function rotateFromSpare(doc, spare, { iter = ITER, recovery = newRecoveryKey() } = {}) {
  if (!doc || !spare || !spare.box || spare.vid !== doc.vid) return null;
  try {
    const raw = new Uint8Array(await subtle().decrypt({ name: 'AES-GCM', iv: spare.iv }, spare.dk, spare.box));
    const out = { doc: await wrap(raw, recovery, iter, doc.vid), recovery }; raw.fill(0); return out;
  } catch { return null; }
}
// the whole new-vault step: make it, open it once (proves the recovery key works), return the key and the spare for the device
export async function setUpVault(opts) { const v = await createVault(opts); let spare = null; const key = await openVault(v.doc, v.recovery, (x) => { spare = x; }); if (!key) throw new Error('vault self-check failed'); return { doc: v.doc, key, spare, recovery: v.recovery }; }

// one file: returns {iv, data} (base 64); the id is bound in (a ciphertext cannot be moved to another photo)
export async function sealBytes(key, bytes, id) {
  const iv = rnd(12), ct = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode('photo:' + id) }, key, bytes));
  return { iv: b64(iv), data: ct };
}
export async function openBytes(key, sealed, id) {
  try { return new Uint8Array(await subtle().decrypt({ name: 'AES-GCM', iv: unb64(sealed.iv), additionalData: enc.encode('photo:' + id) }, key, sealed.data)); } catch { return null; }
}
export async function sealJson(key, obj, id) { const s = await sealBytes(key, enc.encode(JSON.stringify(obj)), id); return { iv: s.iv, blob: b64(s.data) }; }
export async function openJson(key, sealed, id) { const b = await openBytes(key, { iv: sealed.iv, data: unb64(sealed.blob) }, id); return b ? JSON.parse(dec.decode(b)) : null; }
// a one-time key for a shared copy (clinician link): the key travels in the link's # part, never to the server
export async function shareKey() { const raw = rnd(32); return { raw: b64(raw), key: await aesKey(raw) }; }
export const importShareKey = (b) => aesKey(unb64(b));

// where the device copy of the master key lives: any {get(), set(key), clear()}; memory for tests, IndexedDB (core/kv) in the app
export function memoryKeystore() { let k = null; return { get: async () => k, set: async (x) => { k = x; }, clear: async () => { k = null; } }; }
// On IndexedDB as it is: a CryptoKey cannot go through the app's key-value store (it keeps JSON, which turns a key into {}). Memory when there is no IndexedDB.
export function idbKeystore(name, idb = globalThis.indexedDB) {
  if (!idb) return memoryKeystore();
  let dbp = null;
  const open = () => (dbp = dbp || new Promise((ok, no) => { const r = idb.open('home-hub-keys', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => ok(r.result); r.onerror = () => { dbp = null; no(r.error); }; }));
  const run = async (mode, fn) => { const db = await open(), t = db.transaction('k', mode), q = fn(t.objectStore('k')); await new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); }); return q.result; };
  return { get: async () => (await run('readonly', (s) => s.get(name))) || null, set: (k) => run('readwrite', (s) => s.put(k, name)), clear: () => run('readwrite', (s) => s.delete(name)) };
}
