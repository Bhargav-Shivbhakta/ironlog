// Real folders and smart folders on the engine (gap 3, 2026-12-23): make, rename, remove a folder, move a note or list into one, and save,
// change or remove a smart folder. Every call returns {msg, undo} (or null when nothing changed); Undo puts the notes and the saved folders back.
import { cleanFolder, folderTree, inFolder, renamePath, cleanSmart, isEmptyRule, smartItems, nameOf, FOLDER_MAX, SMART_MAX } from './folders.js';

export function createFolders(c, api) {
  const { S, change, why, head, put, liveHeads } = c;
  const visible = () => liveHeads().filter((h) => !h.template && !h.archived);
  const saved = () => (Array.isArray(S.settings.folders) ? S.settings.folders : []);
  const smart = () => (Array.isArray(S.settings.smart) ? S.settings.smart : []);
  const words = (p) => p.replace(/\//g, ' › ');
  // a change to notes (journalled by change()) plus a change to settings, as one Undo
  async function both(fn, settingsNext, msgIfOnlySettings) {
    const before = { folders: saved().slice(), smart: smart().slice() };
    const r = await change(fn);
    const next = settingsNext ? settingsNext(before) : null, setChanged = next && JSON.stringify(next) !== JSON.stringify({ folders: before.folders, smart: before.smart, ...next });
    if (next) await c.settingsSave(next);
    if (!r && !(next && (setChanged || msgIfOnlySettings))) return null;
    const msg = r ? r.msg : msgIfOnlySettings;
    return { msg, ids: r ? r.ids : [], undo: async () => { if (r) await r.undo(); if (next) await c.settingsSave({ folders: before.folders, smart: before.smart }); } };
  }
  return {
    folderTree: () => folderTree(saved(), visible()),
    inFolder: (path) => inFolder(visible(), path == null ? null : cleanFolder(path)),
    folderOf: (id) => cleanFolder((head(id) || {}).folder),
    makeFolder: async (path) => {
      const p = cleanFolder(path); if (!p) { why('Give the folder a name.'); return null; }
      if (folderTree(saved(), visible()).some((f) => f.path.toLowerCase() === p.toLowerCase())) { why('There is already a folder called ' + nameOf(p) + '.'); return null; }
      if (saved().length >= FOLDER_MAX) { why('That is the most folders there can be (' + FOLDER_MAX + ').'); return null; }
      return both(async () => false, (b) => ({ folders: [...b.folders, p] }), 'Made the folder ' + words(p));
    },
    renameFolder: async (from, to) => {
      const a = cleanFolder(from), parent = a && a.includes('/') ? a.slice(0, a.lastIndexOf('/')) : '', b = cleanFolder(String(to || '').includes('/') ? to : (parent ? parent + '/' : '') + to);
      if (!a || !b) { why('Give the folder a name.'); return null; } if (a === b) return null;
      if (b.startsWith(a + '/')) { why('A folder cannot go inside itself.'); return null; }
      return both(async () => { let n = 0; for (const h of liveHeads()) { const p = cleanFolder(h.folder), q = renamePath(p, a, b); if (p && q !== p) { await put(h, { folder: q }); n++; } } return n ? 'Renamed the folder to ' + words(b) : false; },
        (s) => ({ folders: [...new Set(s.folders.map((p) => renamePath(cleanFolder(p), a, b)).filter(Boolean))], smart: s.smart.map((r) => (r.folder ? { ...r, folder: renamePath(r.folder, a, b) } : r)) }), 'Renamed the folder to ' + words(b));
    },
    // the folder goes; what was in it stays, in no folder (Undo puts it all back)
    removeFolder: async (path) => {
      const a = cleanFolder(path); if (!a) return null;
      return both(async () => { let n = 0; for (const h of liveHeads()) { const p = cleanFolder(h.folder); if (p && (p === a || p.startsWith(a + '/'))) { await put(h, { folder: null }); n++; } } return n ? 'Removed the folder ' + words(a) + '. ' + n + (n === 1 ? ' note or list is' : ' notes and lists are') + ' in no folder now' : false; },
        (s) => ({ folders: s.folders.filter((p) => { const q = cleanFolder(p); return q && q !== a && !q.startsWith(a + '/'); }) }), 'Removed the folder ' + words(a));
    },
    moveToFolder: (id, path) => change(async () => {
      const h = head(id); if (!c.guard(h)) return false; const p = path == null || path === '' ? null : cleanFolder(path);
      if ((cleanFolder(h.folder) || null) === p) return false; await put(h, { folder: p });
      return p ? 'Moved “' + (h.locked ? 'Locked note' : h.title || 'Untitled') + '” to ' + words(p) : 'Took “' + (h.locked ? 'Locked note' : h.title || 'Untitled') + '” out of its folder';
    }),
    smartFolders: () => smart().map(cleanSmart),
    smartItems: (idOrRule) => { const r = typeof idOrRule === 'string' ? smart().find((x) => x.id === idOrRule) : idOrRule; return r ? smartItems(visible(), r, { today: c.today(), items: c.itemsOf }) : []; },
    // save a new smart folder, or change one (same id)
    saveSmart: async (rule) => {
      const r = cleanSmart({ ...rule, id: rule.id || c.ids('sf') }); if (isEmptyRule(r)) { why('Pick at least one thing for the smart folder to look for.'); return null; }
      const had = smart().some((x) => x.id === r.id); if (!had && smart().length >= SMART_MAX) { why('That is the most smart folders there can be (' + SMART_MAX + ').'); return null; }
      const res = await both(async () => false, (s) => ({ smart: had ? s.smart.map((x) => (x.id === r.id ? r : x)) : [...s.smart, r] }), (had ? 'Changed the smart folder ' : 'Made the smart folder ') + r.name);
      if (res) res.id = r.id; return res;
    },
    removeSmart: async (id) => { const r = smart().find((x) => x.id === id); if (!r) return null; return both(async () => false, (s) => ({ smart: s.smart.filter((x) => x.id !== id) }), 'Removed the smart folder ' + r.name); },
  };
}
