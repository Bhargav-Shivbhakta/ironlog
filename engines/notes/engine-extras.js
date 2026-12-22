// Attachments, scan, photo-to-list, voice, commands, import, export, backup, and the AI helpers. Every outside service is a client from adapters.js: off until its key exists,
// every error has a plain message and a fallback, nothing is added until the person confirms.
import { lazy } from './lazy.js';
import { LIM } from './config.js';
import { parseCommand, dumpToItems, fromShare, suggestItems } from './capture.js';
import { htmlToText } from './text.js';
import { DEFAULT_SECTIONS } from './config.js';
import { STEP } from './rank.js';
import * as M from './model.js';

export function createExtras(c, api) {
  const { S, change, why, head, itemsOf, liveHeads, ids, nowMs } = c, d = c.d, on = (k) => () => !!S.settings[k] && (!d.enabled || d.enabled[k.replace('On', '')] !== false);
  const call = d.call || null, none = () => Promise.reject(Object.assign(new Error('off'), { code: 'feature.off' })), fn = call || none;
  // the server clients, the AI door, PDF, import/export and the old-data move load the first time they are used (Notes opens without them)
  const CL = lazy(async () => { const [AD, AI] = await Promise.all([import('./adapters.js'), import('./ai.js')]);
    return { fail: AD.fail, storage: AD.createStorageClient({ call: fn, enabled: call ? on('storageOn') : () => false }), voice: AD.createVoiceClient({ call: fn, device: d.device && d.device.listen, enabled: call ? on('voiceServer') : () => false }),
      push: AD.createPushClient({ call: fn, enabled: call ? on('pushOn') : () => false }), ai: AI.createAi({ call: fn, enabled: call ? on('aiOn') : () => false, learned: () => S.settings.learnedSections || {}, known: () => [...new Set(liveHeads().flatMap((h) => h.tags))], resize: d.device && d.device.resize }) }; });
  const client = (name) => new Proxy({}, { get: (_, k) => (...a) => CL.get().then((x) => x[name][k](...a)) });
  const storage = client('storage'), voice = client('voice'), ai = client('ai'), fail = async (...a) => (await CL.get()).fail(...a);
  const X_ = lazy(() => import('./exchange.js')), LG_ = lazy(() => import('./legacy.js')), PDF_ = lazy(() => import('./pdf.js'));
  c.push = client('push');
  const quote = (t) => '"' + t + '"';
  // a removed file is deleted from storage only once its Undo is long gone, and not if it is back on the note by then (closing the app first leaves the file)
  const dropLater = (id, path) => { const t = setTimeout(() => { if (!((head(id) || {}).attachments || []).some((x) => x.path === path)) storage.remove(path).catch(() => {}); }, d.dropAfter != null ? d.dropAfter : 30000); if (t && t.unref) t.unref(); };
  const A = {
    ai, storage, voice,
    services: () => ({ ai: { on: !!S.settings.aiOn, ready: !!call }, storage: { on: !!S.settings.storageOn, ready: !!call }, voice: { on: !!S.settings.voiceServer, ready: !!call }, push: { on: !!S.settings.pushOn, ready: !!call } }),
    setService: async (k, v) => { const key = ({ ai: 'aiOn', storage: 'storageOn', voice: 'voiceServer', push: 'pushOn' })[k]; if (!key) return false; await c.settingsSave({ [key]: !!v }); return true; },
    // ---- attachments (a photo or a file on a note or list; stored privately; 20 per note, 10 MB each) ----
    attach: async (id, file) => { const h = head(id); if (!h) return fail('invalid'); if (!c.guard(h)) return { ok: false, message: S.why }; if (h.locked) return { ok: false, message: 'Locked notes cannot hold files yet. Take the lock off first.' };
      if ((h.attachments || []).length >= LIM.attachments) return { ok: false, message: 'This note has the most files allowed (' + LIM.attachments + ').' };
      const r = await storage.upload({ noteId: id, name: file.name, type: file.type, bytes: file.bytes, size: file.size }); if (!r.ok) return r; const a = { id: ids('a'), name: String(file.name || 'file').slice(0, 80), type: file.type || '', size: file.size || (file.bytes && file.bytes.length) || 0, path: r.path, at: nowMs() };
      const res = await change(async () => { await c.put(h, { attachments: [...(h.attachments || []), a] }); return 'Added ' + quote(a.name); }, { log: { listId: id, k: 'attach' } }); return { ok: !!res, change: res, attachment: a }; },
    removeAttachment: (id, aid) => change(async () => { const h = head(id); if (!c.guard(h)) return false; const a = (h.attachments || []).find((x) => x.id === aid); if (!a) return false; await c.put(h, { attachments: h.attachments.filter((x) => x.id !== aid) }); dropLater(id, a.path); return 'Removed ' + quote(a.name); }, { log: { listId: id, k: 'attach' } }),
    openAttachment: (id, aid) => { const h = head(id), a = h && (h.attachments || []).find((x) => x.id === aid); return a ? storage.get(a.path) : fail('invalid'); },
    // photos of pages -> one PDF the person can attach (done on the device; jpeg bytes)
    scanToPdf: async (pages) => { if (!pages || !pages.length) return fail('invalid'); try { return { ok: true, bytes: (await PDF_.get()).imagesPdf(pages), type: 'application/pdf' }; } catch { return { ...(await fail('invalid')), fallback: 'Try the photo again.' }; } },
    // ---- photo or text to a proposal; nothing is added until the person confirms (acceptProposal) ----
    readPhoto: (file, hint) => ai.readImage(file, { hint }),
    structureText: (text, id) => { const h = id ? head(id) : null; return h && h.locked ? Promise.resolve({ ok: false, message: 'Locked notes are never sent anywhere.' }) : ai.structure(text, h); },
    // a short summary of a note or list (AI helper; off by default; locked notes are never sent)
    summarise: async (id) => { const h = head(id); if (!h) return { ok: false, message: 'That note is gone.' }; if (h.locked) return { ok: false, message: 'Locked notes are never sent anywhere.' };
      return ai.summarise(h.type === 'note' ? htmlToText(h.html) : itemsOf(id).map((i) => i.t).join('\n'), h); },
    acceptProposal: (p, o = {}) => { const items = (p.items || []).filter((x) => x.keep !== false && x.t); if (!items.length && !p.text) return Promise.resolve(null); if (o.into) return api.addItems(o.into, items.map((x) => x.t).join('\n'), {}); return api.newList({ title: o.title || p.title, type: p.kind === 'note' ? 'note' : 'list', html: p.kind === 'note' ? '<div>' + String(p.text || '').split('\n').map((s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')).join('</div><div>') + '</div>' : undefined, items, shopping: !!o.shopping, tags: p.tags || [] }); },
    // sections for items the word table does not know: ask the AI (off by default); else they stay in Other
    aiSections: async (id) => { const h = head(id); if (!h || h.locked) return { ok: false, message: 'Locked lists are never sent anywhere.' }; const odd = itemsOf(id).filter((i) => !i.section); const r = await ai.sections(odd.map((i) => i.t), h.sections && h.sections.length ? h.sections : DEFAULT_SECTIONS, h); if (!r.ok) return r;
      const by = new Map(r.assign.map((a) => [a.t.toLowerCase(), a.section])), ups = odd.filter((i) => by.has(i.t.toLowerCase())).map((i) => [i, { section: by.get(i.t.toLowerCase()) }]); const res = await change(async () => { await c.putMany(ups); return ups.length ? 'Sorted ' + ups.length + ' more items' : false; }); return { ok: true, change: res, local: !!r.local }; },
    // ---- voice and commands ("add milk and eggs to the shopping list") ----
    listen: async (o) => voice.listen(o),
    command: (text) => parseCommand(text, liveHeads()),
    runCommand: async (text) => { const cmd = parseCommand(text, liveHeads()); if (!cmd) return null; if (cmd.action === 'new') return api.newList({ title: cmd.title, type: cmd.kind === 'note' ? 'note' : 'list' });
      if (cmd.action === 'add') { let id = cmd.list; if (!id && cmd.create) { const r = await api.newList({ title: cmd.listName.replace(/^\w/, (x) => x.toUpperCase()), shopping: /shop|grocer/i.test(cmd.listName), items: [] }); id = r && r.ids.find((x) => head(x) && head(x).type === 'list'); if (!id) return r; } if (!id) { const rec = (S.settings.recents || []).find((x) => head(x) && head(x).type === 'list'); id = rec; if (!id) return null; } return api.addItems(id, cmd.items.join('\n')); } return null; },
    dump: (text) => dumpToItems(text), fromShare: (p) => fromShare(p, liveHeads()), typeAhead: (prefix, id) => { const past = liveHeads().flatMap((h) => itemsOf(h.id).map((i) => ({ t: i.t, at: i._at || 0 }))); return suggestItems(prefix, past, { exclude: itemsOf(id).map((i) => i.t) }); },
    // ---- export ----
    exportOne: async (id, format = 'md') => { const X = await X_.get(); const h = head(id); if (!h) return null; if (h.locked) return { ok: false, message: 'Unlock it to export it.' }; const its = itemsOf(id); return { ok: true, ...(format === 'pdf' ? { name: h.title + '.pdf', type: 'application/pdf', bytes: X.toPdf(h, its) } : format === 'txt' ? { name: h.title + '.txt', type: 'text/plain', text: X.toText(h, its) } : { name: h.title + '.md', type: 'text/markdown', text: X.toMarkdown(h, its) }) }; },
    exportAll: async (format = 'md') => (await X_.get()).exportAll(liveHeads(), (id) => itemsOf(id), { format, now: nowMs() }),
    // the whole thing as one JSON file, for the nightly backup and "Download everything"
    backup: () => A.exportAll('json'),
    // ---- import: read, preview, then apply once confirmed; the count check says if anything is missing ----
    importRead: async (files) => { const X = await X_.get(), r = X.readFiles(files); return { read: r, preview: X.preview(r) }; },
    importApply: async (read) => { const X = await X_.get(), made = { notes: 0, lists: 0, items: 0 }, ref = [], undos = [];
      for (const n of read.notes.filter((x) => !x.trashed)) { const items = n.kind === 'list' ? (n.items || []).slice(0, LIM.items) : [];
        if (n.locked && n.enc) { const u = await c.restoreLocked(n); if (u) { undos.push(u.undo); made[n.kind === 'note' ? 'notes' : 'lists']++; made.items += items.length; } continue; }
        const r = await api.newList({ title: n.title || (n.kind === 'note' ? htmlToText(n.html).slice(0, 40) : 'List'), type: n.kind === 'note' ? 'note' : 'list', html: n.html, items: items.map((i) => ({ t: i.t, done: i.done, parent: i.parent })), tags: n.tags, color: n.color }); if (!r) continue; undos.push(r.undo); const id = r.ids.find((x) => head(x));
        if (id && (n.pin || n.archived)) await c.put(head(id), { pin: !!n.pin, archived: !!n.archived }); made[n.kind === 'note' ? 'notes' : 'lists']++; made.items += items.length; ref.push(id); }
      // one Undo for the whole import: it takes away what the import added
      return { made, check: X.countCheck(read, made), ids: ref, undo: undos.length ? async () => { for (const u of undos.reverse()) await u(); } : null }; },
  };
  // the one-time move of the old data (sticky notes of To-Do, the Checklists document): every list, note and item, with a count check
  A.migrateLegacy = async ({ stickies = [], checklists = null, people = {} } = {}) => {
    const LG = await LG_.get();
    const made = { notes: 0, lists: 0, items: 0 }, recs = [], gone = [], ms = nowMs();
    for (const n of LG.fromStickyNotes(stickies, { now: ms, mk: (p) => ids(p) })) { const h = { ...n.head, id: ids('nt'), space: 'me' }; recs.push(h); if (n.deleted) gone.push(h); else made.notes++; }
    for (const l of LG.fromChecklists(checklists, { me: c.me(), people, now: ms })) { const h = { ...l.head, id: ids('cl'), space: l.shared ? 'household' : 'me' }, map = {}; recs.push(h); if (l.deleted) gone.push(h); else if (!l.head.template) made.lists++;
      const items = l.items.map((i) => { const id = ids('i'); map[i.oldId] = id; return { ...i, id }; }); for (const i of LG.relink(items, map)) { const { oldId, oldParent, ...x } = i; void oldId; void oldParent; recs.push({ ...M.normalizeItem({ ...x, listId: h.id }), id: x.id, type: 'item', space: h.space }); if (l.deleted) gone.push(recs[recs.length - 1]); else made.items++; } }
    await c.addMany(recs); if (gone.length) await c.delMany(gone); const chk = LG.check(stickies.filter((x) => x && !x.del), checklists && { lists: (checklists.lists || []).filter((l) => !l.deleted && !l.gone && !l.template) }, made);
    return { made, check: chk };
  };
  c.restoreLocked = (n) => change(async () => { const h = M.newHead({ type: n.raw.type, title: 'Locked', locked: true, enc: n.enc, space: 'me' }); h.id = ids(n.kind === 'note' ? 'nt' : 'cl'); h.space = 'me'; await c.addMany([h]); return 'Imported'; });
  void STEP;
  return A;
}
