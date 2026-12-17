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

// Make a vault. Returns {doc, recovery}: doc is what the server stores; recovery is shown once. (setUpVault also opens it and returns the usable key.)
export async function createVault({ iter = ITER, recovery = newRecoveryKey() } = {}) {
  const master = rnd(32), salt = rnd(16), iv = rnd(12), kek = await kekFrom(normaliseKey(recovery), salt, iter);
  const wrapped = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode('skin-vault-v' + VAULT_V) }, kek, master));
  master.fill(0);
  return { doc: { v: VAULT_V, iter, salt: b64(salt), iv: b64(iv), wrapped: b64(wrapped) }, recovery };
}
// Open the vault with the recovery key; returns the master CryptoKey (non-extractable) or null when the key is wrong
export async function openVault(doc, recoveryText) {
  const k = normaliseKey(recoveryText); if (!k || !doc || doc.v !== VAULT_V) return null;
  try {
    const kek = await kekFrom(k, unb64(doc.salt), doc.iter);
    const raw = new Uint8Array(await subtle().decrypt({ name: 'AES-GCM', iv: unb64(doc.iv), additionalData: enc.encode('skin-vault-v' + VAULT_V) }, kek, unb64(doc.wrapped)));
    const key = await aesKey(raw); raw.fill(0); return key;
  } catch { return null; }
}
// Re-wrap the same master key under a new recovery key (photos are not touched). Needs the current master key bytes, so it works from a recovery key only.
export async function rotateRecovery(doc, oldRecovery, { iter = ITER, recovery = newRecoveryKey() } = {}) {
  const k = normaliseKey(oldRecovery); if (!k) return null;
  try {
    const kek = await kekFrom(k, unb64(doc.salt), doc.iter);
    const raw = new Uint8Array(await subtle().decrypt({ name: 'AES-GCM', iv: unb64(doc.iv), additionalData: enc.encode('skin-vault-v' + VAULT_V) }, kek, unb64(doc.wrapped)));
    const salt = rnd(16), iv = rnd(12), kek2 = await kekFrom(normaliseKey(recovery), salt, iter);
    const wrapped = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode('skin-vault-v' + VAULT_V) }, kek2, raw)); raw.fill(0);
    return { doc: { v: VAULT_V, iter, salt: b64(salt), iv: b64(iv), wrapped: b64(wrapped) }, recovery };
  } catch { return null; }
}
// the whole new-vault step: make it, open it once (proves the recovery key works), return the key for the device
export async function setUpVault(opts) { const v = await createVault(opts); const key = await openVault(v.doc, v.recovery); if (!key) throw new Error('vault self-check failed'); return { doc: v.doc, key, recovery: v.recovery }; }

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
export function kvKeystore(kv, name = 'skin.vault.key') { return { get: async () => (await kv.get(name)) || null, set: (k) => kv.set(name, k), clear: () => kv.set(name, null) }; }
