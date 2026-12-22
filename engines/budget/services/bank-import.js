// New bank rows into the book, waiting in "New from bank or file". Used by "Sync now" and by the quiet sync when Budget opens. A row already in the book, or one
// the person deleted (its id is remembered), is never added again. The cursor is saved only after the rows are in, so a crash reads them again.
import { scoped } from '../month.js';

export const AUTO_EVERY = 6 * 3600e3;
export async function importBank({ eng, services, conn }) {
  const s = await eng.settings(), seen = new Set(s.bankSeen || []), book = await eng.book(), all = scoped(book, 'transactions');
  const r = await services.bank.sync({ ...conn, cursor: (s.bankCursor || {})[conn.id] || conn.cursor }, { existing: all, accountMap: {} });
  if (!r.ok) return r;
  const added = [], removed = [];
  for (const rec of r.add) { if (seen.has(rec.bankId)) continue; const id = eng.ids(); await eng.mk('personal', 'transactions', { ...rec, createdAt: eng.now() }, id); added.push(id); seen.add(rec.bankId); }
  const scopeOf = (id) => (all.find((t) => t.id === id) || {})._scope || 'personal';
  for (const u of r.update) await eng.store.update(eng.ref(scopeOf(u.id), 'transactions', u.id), u.patch);
  for (const id of r.remove) removed.push(await eng.del(scopeOf(id), 'transactions', id));
  await eng.settings({ bankSeen: [...seen].slice(-2000), bankCursor: { ...(s.bankCursor || {}), [conn.id]: r.cursor }, bankAt: eng.now() });
  return { ok: true, added: added.length, undo: async () => { for (const id of added) await eng.del('personal', 'transactions', id); for (const u of removed) await u(); } };
}
// every connection, at most every six hours, and only when the person has the bank switch on
export async function autoImport({ eng, services }) {
  const s = await eng.settings();
  if (!(s.services || {}).bank || eng.now() - (s.bankAt || 0) < AUTO_EVERY) return { added: 0 };
  const cfg = await services.bank.config(); if (!cfg.enabled) return { added: 0 };
  let added = 0; const undos = [];
  for (const conn of cfg.connections.filter((c) => c.state === 'ok' || c.state === 'expiring')) { const r = await importBank({ eng, services, conn }); if (r.ok) { added += r.added; undos.push(r.undo); } }
  return { added, undo: async () => { for (const u of undos) await u(); } };
}
