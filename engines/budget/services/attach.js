// A receipt kept on a transaction (budget-ten Should 14). The picture goes to the app's file store (the storage port: {put, get, remove}), never into the
// transaction record: the record keeps only where it is (`receipt: {path, mime, size, addedAt}`). Off until the store exists; every failure has a plain message.
import { plain } from './errors.js';
export const MAX_BYTES = 8 * 1024 * 1024;
export const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf'];
export const checkFile = (f) => (!f || !TYPES.includes(String(f.type).toLowerCase()) ? plain('bad-type-file') : f.size > MAX_BYTES ? plain('too-large') : null);
const bytesOf = async (f) => (f.bytes instanceof Uint8Array ? f.bytes : f.arrayBuffer ? new Uint8Array(await f.arrayBuffer()) : null);
const fail = (e) => ({ ok: false, error: plain(e && /fetch|network|offline|failed/i.test(String(e.message)) ? 'network' : (e && e.code === 'not_found' ? 'not-found' : 'unknown')) });
export function createAttachClient({ storage = null, now = Date.now, ids = () => Math.random().toString(36).slice(2, 10) } = {}) {
  const available = () => !!(storage && typeof storage.put === 'function' && typeof storage.get === 'function' && typeof storage.remove === 'function');
  return {
    available,
    async config() { return { enabled: available() }; },
    // file: a File or {type, size, bytes}; returns {ok, receipt} to store on the transaction
    async attach(txnId, file) {
      if (!available()) return { ok: false, error: plain('off') }; const bad = checkFile(file); if (bad) return { ok: false, error: bad };
      const path = `budget/receipts/${String(txnId).replace(/[^A-Za-z0-9_-]/g, '')}-${ids()}`;
      try { const b = await bytesOf(file); if (!b) return { ok: false, error: plain('unreadable') }; await storage.put(path, b); } catch (e) { return fail(e); }
      return { ok: true, receipt: { path, mime: String(file.type).toLowerCase(), size: file.size, addedAt: now() } };
    },
    // the bytes to show: {ok, bytes, mime}; the caller makes a temporary address from them and drops it after
    async view(receipt) { if (!available()) return { ok: false, error: plain('off') }; if (!receipt || !receipt.path) return { ok: false, error: plain('not-found') }; try { return { ok: true, bytes: await storage.get(receipt.path), mime: receipt.mime }; } catch (e) { return fail(e); } },
    async remove(receipt) { if (!available()) return { ok: false, error: plain('off') }; if (!receipt || !receipt.path) return { ok: true }; try { await storage.remove(receipt.path); return { ok: true }; } catch (e) { return fail(e); } },
  };
}
