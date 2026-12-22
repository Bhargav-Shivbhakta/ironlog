// Locked notes (N-18): real end-to-end encryption. Everything private about a note or list (title, text, items, tags, due, photos) is sealed on this device with a key only you hold
// (crypto.js). The database keeps the sealed blob and nothing else: not the title, not one word. Search and AI never see a locked note. A locked note cannot be shared.
import { K } from './lazies.js';
import { STEP } from './rank.js';
import * as M from './model.js';
import { htmlToText } from './text.js';

const SEALED_FIELDS = { drawing: null, place: null, voice: null, title: null, html: null, tags: [], due: null, remind: 'off', attachments: [], sections: [], from: null, reset: null, lastReset: null, tpl: [] };
export function createLock(c, api) {
  const { S, store, change, put, why, head, itemsOf, nowMs, ids, delMany } = c, iter = c.d.iter;
  const writeVault = async (v) => { S.vault = v; await store.create('settings', c.io.clean(v), { id: 'notesVault' }); };
  const relockMs = () => (S.settings.relockMin || 5) * 60000;
  const open = () => { if (S.dek && nowMs() - S.lockedAt > relockMs()) lockNow(); return !!S.dek; };
  const touch = () => { if (S.dek) S.lockedAt = nowMs(); };
  function lockNow() { S.dek = null; S.dekRaw = null; S.plain = new Map(); S.pendingRecovery = null; c.emit('notes.changed', { refs: [], source: 'lock' }); }
  c.vaultOpen = open;
  const needKey = () => { if (!open()) { const e = new Error('Unlock your locked notes first.'); e.code = 'locked'; throw e; } return S.dek; };
  const start = async (raw) => { S.dekRaw = raw; S.dek = await K.keyOf(raw); S.lockedAt = nowMs(); };
  const payloadOf = (h, items) => ({ title: h.title, html: h.html, tags: h.tags, due: h.due, remind: h.remind, attachments: h.attachments, sections: h.sections, shopping: h.shopping, drawing: h.drawing || null, place: h.place || null, items: items.map((i) => ({ id: i.id, t: i.t, done: i.done, parent: i.parent, assignee: i.assignee, section: i.section, order: i.order, pic: i.pic || null, price: i.price == null ? null : i.price })), from: h.from });
  async function seal(h, p) { const blob = await K.sealDoc(needKey(), h.id, p); S.plain.set(h.id, p); return blob; }
  // one sealed record for a locked list or note; fn(payload) returns the new payload
  c.lockedNote = async (h, fn) => { const p = await readPlain(h), n = fn(p); await put(h, { enc: await seal(h, n) }); return 'Saved'; };
  const readPlain = async (h) => { if (!h.locked) return null; if (S.plain.has(h.id)) { touch(); return S.plain.get(h.id); } const p = await K.openDoc(needKey(), h.id, h.enc); S.plain.set(h.id, p); touch(); return p; };
  c.lockedItemsOf = (h) => ((S.plain.get(h.id) || {}).items || []).map((x) => ({ ...x, listId: h.id })).sort((a, b) => a.order - b.order);
  c.lockedItems = async (h, next) => { const old = c.lockedItemsOf(h); const { place } = await import('./rank.js'); const placed = place(old, next).items.map((x) => ({ id: x.id, t: x.t, done: !!x.done, parent: x.parent || null, assignee: x.assignee || null, section: x.section || null, order: x.order, pic: x.pic || null, price: x.price == null ? null : x.price })); const p = await readPlain(h); await put(h, { enc: await seal(h, { ...p, items: placed }) }); return true; };
  // each needs the key: Undo after the notes closed again says so (code 'locked')
  const undoBy = (r, back) => { if (r) r.undo = async () => { if (!(await back())) throw Object.assign(new Error(S.why || 'Unlock your locked notes first.'), { code: 'locked' }); }; return r; };
  const sealIt = (id) => change(async () => {

      const h = head(id); if (!c.guard(h)) return false; if (h.locked) return why('It is already locked.'); if (!S.vault) return why('Set up locking first.'); if (!S.vault.recoveryConfirmed) return why('Confirm your recovery key first.'); if (!open()) return why('Unlock your locked notes first.');
      if (h.space !== 'me') return why('Locked notes cannot be shared. Make it private first.'); if (h.template) return why('A template cannot be locked.'); if ((h.voice || []).length) return why('Remove the recordings first. They cannot be locked.'); if ((h.attachments || []).length && !c.sealFiles) return why('Remove the photos first, or turn on file storage so they can be locked too.');
      const its = itemsOf(id).slice(), p = payloadOf(h, its); if (c.sealFiles && p.attachments.length) p.attachments = await c.sealFiles(h, p.attachments);
      const enc = await seal(h, p); await c.io.run([{ op: 'update', rec: h, fields: { ...SEALED_FIELDS, locked: true, enc } }]); Object.assign(h, SEALED_FIELDS, { locked: true, enc });
      // the old plain records must really go: items and history are removed for good, not put in the Bin
      const hist = [...S.recs.values()].filter((r) => r.type === 'hist' && r.listId === id), gone = [...its, ...hist]; if (gone.length) await c.io.run(gone.map((rec) => ({ op: 'hardDelete', rec }))); for (const r of gone) S.recs.delete(r.id); c.reindex(); c.idx.remove(id); for (const i of its) c.idx.remove(i.id);
      return 'Locked "' + (p.title || 'Untitled') + '"'; });
  // take the lock off one note for good (needs the key open)
  const openIt = (id) => change(async () => {
      const h = head(id); if (!h || !h.locked) return false; const p = await readPlain(h);
      await put(h, { locked: false, enc: null, title: p.title, html: p.html, tags: p.tags || [], due: p.due || null, remind: p.remind || 'off', attachments: p.attachments || [], sections: p.sections || [], from: p.from || null, drawing: p.drawing || null, place: p.place || null });
      if (h.type === 'list') await c.addMany(p.items.map((x) => ({ ...M.normalizeItem({ ...x, listId: id }), id: x.id, type: 'item', space: h.space }))); S.plain.delete(id); c.reindexIf([h]); return 'Lock removed from "' + p.title + '"'; });
  const A = {
    lockStatus: () => ({ exists: !!S.vault, unlocked: open(), recoveryConfirmed: !!(S.vault && S.vault.recoveryConfirmed), hasPasskey: !!(S.vault && S.vault.passkey), relockMin: S.settings.relockMin || 5, pendingRecovery: !!S.pendingRecovery }),
    // first time: choose a passcode; the recovery key is returned ONCE and must be confirmed before any note can be locked
    lockSetup: async (passcode) => { if (S.vault) return { ok: false, code: 'exists', message: 'Locking is already set up.' }; try { const r = await K.createVault({ passcode, iter }); await start(await K.unlockRaw(r.vault, 'passcode', passcode)); await writeVault({ ...r.vault, createdAtMs: nowMs() }); S.pendingRecovery = r.recoveryKey; return { ok: true, recoveryKey: r.recoveryKey }; } catch (e) { return { ok: false, code: e.code, message: e.message }; } },
    // they type the key back: proves they wrote it down. Until then no note can be locked.
    confirmRecovery: async (typed) => { if (!S.vault || !S.pendingRecovery) return { ok: false, code: 'none', message: 'There is no recovery key to confirm.' }; if ((await K.normalizeRecovery(typed)) !== (await K.normalizeRecovery(S.pendingRecovery))) return { ok: false, code: 'mismatch', message: 'That does not match the key shown. Check it and try again.' }; await writeVault({ ...S.vault, recoveryConfirmed: true }); S.pendingRecovery = null; return { ok: true }; },
    showRecovery: () => S.pendingRecovery || null,
    unlock: async (passcode) => { if (!S.vault) return { ok: false, code: 'none', message: 'Locking is not set up yet.' }; try { await start(await K.unlockRaw(S.vault, 'passcode', passcode)); return { ok: true }; } catch (e) { return { ok: false, code: e.code || 'wrong', message: e.code === 'wrong' ? 'That passcode did not unlock your notes.' : e.message }; } },
    unlockRecovery: async (key) => { if (!S.vault) return { ok: false, code: 'none', message: 'Locking is not set up yet.' }; try { await start(await K.unlockRaw(S.vault, 'recovery', key)); return { ok: true }; } catch (e) { return { ok: false, code: e.code || 'wrong', message: e.code === 'wrong' ? 'That recovery key did not unlock your notes.' : e.message }; } },
    unlockPasskey: async (prf) => { try { await start(await K.unlockWithPasskey(S.vault, prf)); return { ok: true }; } catch (e) { return { ok: false, code: e.code || 'wrong', message: e.message }; } },
    addPasskey: async ({ credId, prf }) => { try { needKey(); await writeVault(await K.addPasskey(S.vault, S.dekRaw, { credId, prf })); return { ok: true }; } catch (e) { return { ok: false, code: e.code, message: e.message }; } },
    changePasscode: async (current, next) => { try { const raw = await K.unlockRaw(S.vault, 'passcode', current); await writeVault(await K.rewrapPasscode(S.vault, raw, next, iter)); return { ok: true }; } catch (e) { return { ok: false, code: e.code || 'wrong', message: e.code === 'wrong' ? 'The current passcode is not right.' : e.message }; } },
    newRecoveryKey: async () => { try { needKey(); const r = await K.newRecoveryFor(S.vault, S.dekRaw); await writeVault(r.vault); S.pendingRecovery = r.recoveryKey; return { ok: true, recoveryKey: r.recoveryKey }; } catch (e) { return { ok: false, code: e.code, message: e.message }; } },
    lockNow, lockTouch: touch, lockRelock: open,
    // the words on the lock screen (what it means: said plainly)
    lockExplain: () => ['Locked notes are scrambled on this device with a key only you hold. We cannot read them, and neither can anyone with access to the database.', 'Search and the AI helpers skip locked notes. A locked note cannot be shared.', 'If you forget the passcode, the recovery key opens them. If you lose both, a locked note cannot be opened by anyone, including us.'],
    // lock one note or list, and take the lock off: each is the other's Undo (the plain records are removed for good, so there is nothing to replay)
    lockNote: async (id) => undoBy(await sealIt(id), () => openIt(id)),
    unlockNote: async (id) => undoBy(await openIt(id), () => sealIt(id)),
    // what the screen may show for a head: the plain fields, or the unlocked content, or null when it is still locked
    view: async (id) => { const h = head(id); if (!h) return null; if (!h.locked) return { ...h, items: itemsOf(id), locked: false }; if (!open()) return { id, type: h.type, locked: true, title: 'Locked ' + (h.type === 'note' ? 'note' : 'list'), pin: h.pin, color: h.color, space: h.space, items: [], sealed: true }; try { const p = await readPlain(h); return { ...h, ...p, items: c.lockedItemsOf(h), locked: true, sealed: false }; } catch { return { id, type: h.type, locked: true, title: 'Locked ' + h.type, items: [], sealed: true, broken: true }; } },
    // search text of an unlocked locked note is NEVER indexed; this exists only so a test can prove it
    _searchable: (id) => c.idx.has(id),
    lockedCount: () => c.liveHeads().filter((h) => h.locked).length,
    textOf: (p) => htmlToText(p.html),
  };
  void STEP; void ids; void delMany;
  return A;
}
