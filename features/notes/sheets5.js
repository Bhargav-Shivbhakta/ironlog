// Folders and smart folders (gap 3, 2026-12-23): the Folders sheet (real folders, smart folders, then the tag folders as before), one folder's
// notes, a smart folder's notes, the smart folder form, and "Move to a folder" for one note or list. Built from the kit parts the other sheets use.
import { ic, esc, btn, row, seg } from './html2.js';
import { describeSmart, DUE, KINDS, cleanSmart } from '../../engines/notes/folders.js';
import { SHEETS3 } from './sheets3.js';

const list = (h) => `<ul class="list" role="list">${h}</ul>`;
const kindIcon = (h) => (h.type === 'note' ? 'notebook-pen' : 'list-checks');
const count = (n) => n + (n === 1 ? ' note or list' : ' notes and lists');
const items = (hs) => (hs.length ? list(hs.slice(0, 60).map((h) => row(kindIcon(h), h.title || 'Untitled', h.locked ? 'Locked' : '', h.pin ? `<span class="row-trail" role="img" aria-label="Pinned">${ic('pin')}</span>` : '', 'pick|' + h.id)).join('')) : '<p class="nt-empty">Nothing here yet</p>');
const form = (key, label, ph, value = '', button = 'Save') => `<form class="nt-add" data-form="${key}"><div class="input-wrap"><input class="input" name="q" value="${esc(value)}" placeholder="${esc(ph)}" aria-label="${esc(label)}" maxlength="40" autocomplete="off"></div><button class="btn btn--neutral" type="submit">${esc(button)}</button></form>`;
const back = (act, label) => `<div class="wrow2">${btn(act, label, 'btn--plain btn--s', 'chevron-left')}</div>`;

export const SHEETS5 = {
  folders(V, S) {
    const E = V.engine;
    if (S.path) {                                   // one folder: its notes, rename, remove
      const f = E.folderTree().find((x) => x.path === S.path); const name = f ? f.name : S.path.split('/').pop();
      return { t: name, b: `<div class="sheet-body">${back('sheet|folders', 'All folders')}${items(E.inFolder(S.path))}
        <p class="sh-sub">Folder</p>${form('nt.fold.rename|' + S.path, 'New name for the folder', 'Rename the folder', name, 'Rename')}${form('nt.fold.new|' + S.path, 'Name a folder inside this one', 'New folder inside', '', 'Add')}
        <div class="wrow2">${btn('fold.del|' + S.path, 'Remove the folder', 'btn--neutral', 'trash-2')}</div></div>` };
    }
    if (S.smart) {                                  // one smart folder: what it finds right now
      const r = E.smartFolders().find((x) => x.id === S.smart); if (!r) return SHEETS5.folders(V, {});
      return { t: r.name, b: `<div class="sheet-body">${back('sheet|folders', 'All folders')}<p class="nt-foot" style="margin-top:0">${esc(describeSmart(r))}</p>${items(E.smartItems(r.id))}
        <div class="wrow2">${btn('smart.edit|' + r.id, 'Change', 'btn--neutral', 'pencil')}${btn('smart.del|' + r.id, 'Remove', 'btn--neutral', 'trash-2')}</div></div>` };
    }
    const tree = E.folderTree(), sm = E.smartFolders(), tags = SHEETS3.folders(V, S).b.replace(/^<div class="sheet-body">|<\/div>$/g, '');
    const folders = tree.length ? list(tree.map((f) => `<li class="nt-fold${f.depth ? ' nt-d' + Math.min(f.depth, 3) : ''}">${row('folder', f.name, count(f.total), '', 'fold.open|' + f.path).replace(/^<li>|<\/li>$/g, '')}</li>`).join('')) : '';
    const smart = sm.length ? list(sm.map((r) => row('list-filter', r.name, describeSmart(r), '', 'smart.open|' + r.id)).join('')) : '';
    return { t: 'Folders', b: `<div class="sheet-body"><p class="sh-sub">Folders</p>${folders}${form('nt.fold.new|', 'Name a new folder', 'New folder', '', 'Add')}
      <p class="sh-sub">Smart folders</p>${smart}<div class="wrow2">${btn('sheet|smart', 'New smart folder', 'btn--neutral', 'plus')}</div>
      <p class="sh-sub">Tags</p>${tags}</div>` };
  },
  // a smart folder: name, words, kind, tag, folder, date, pinned, items left, shared
  smart(V, S) {
    const E = V.engine, r = S.draft || (S.edit ? E.smartFolders().find((x) => x.id === S.edit) : null) || cleanSmart({ name: '' }); S.draft = r;
    const sel = (k, label, opts) => `<label class="select-wrap input-wrap"><select class="input select" data-chg="nt.smart.f|${k}" aria-label="${esc(label)}">${opts.map((o) => `<option value="${esc(o[0])}"${String(r[k] || '') === String(o[0]) ? ' selected' : ''}>${esc(o[1])}</option>`).join('')}</select>${ic('chevron-down', 'icon--s chev')}</label>`;
    const tog = (k, label) => `<li><label class="row"><span class="row-text"><span class="row-title">${esc(label)}</span></span><input type="checkbox" class="toggle" role="switch" data-chg="nt.smart.f|${k}"${r[k] ? ' checked' : ''}></label></li>`;
    const tags = [['', 'Any tag'], ...E.tags().map((t) => [t.tag, '#' + t.tag])], folders = [['', 'Any folder'], ...E.folderTree().map((f) => [f.path, f.path.replace(/\//g, ' › ')])];
    return { t: S.edit ? 'Change smart folder' : 'New smart folder', b: `<div class="sheet-body">
      <div class="input-wrap"><input class="input" data-in="nt.smart.f|name" value="${esc(r.name === 'Smart folder' && !S.edit ? '' : r.name)}" placeholder="Name" aria-label="Name of the smart folder" maxlength="40"></div>
      <div class="input-wrap">${ic('search', 'icon--s lead')}<input class="input" data-in="nt.smart.f|q" value="${esc(r.q)}" placeholder="Words to look for" aria-label="Words to look for" maxlength="80"></div>
      ${seg('Kind', KINDS, r.kind, 'smart.kind')}
      <div class="wrow2 nt-smart-sel">${sel('due', 'Date', DUE)}${sel('tag', 'Tag', tags)}${sel('folder', 'Folder', folders)}</div>
      <ul class="list nt-list" role="list">${tog('pinned', 'Only pinned')}${tog('left', 'Checklists with items left')}${tog('shared', 'Only shared')}</ul>
      <p class="nt-foot">${esc(E.smartItems({ ...r, shared: r.shared ? 'household' : '' }).length + ' found now')}</p>
      <div class="wrow2">${btn('smart.save', 'Save', 'btn--primary', 'check')}${btn('sheet|folders', 'Cancel', 'btn--plain')}</div></div>` };
  },
  // "Move to a folder" for one note or list
  folderpick(V, S) {
    const E = V.engine, L = V.by.get(S.id); if (!L) return { t: 'Move to a folder', b: '' }; const cur = E.folderOf(S.id);
    const mark = (on) => (on ? `<span class="row-trail" role="img" aria-label="In this folder">${ic('check')}</span>` : '');
    return { t: 'Move to a folder', b: `<div class="sheet-body"><p class="nt-foot" style="margin-top:0">${esc(L.n)}</p>${list(row('circle-slash', 'No folder', '', mark(!cur), 'fold.move|' + S.id + '|')
      + E.folderTree().map((f) => `<li class="nt-fold${f.depth ? ' nt-d' + Math.min(f.depth, 3) : ''}">${row('folder', f.name, '', mark(cur === f.path), 'fold.move|' + S.id + '|' + f.path).replace(/^<li>|<\/li>$/g, '')}</li>`).join(''))}
      ${form('nt.fold.newmove|' + S.id, 'Name a new folder and move it there', 'New folder', '', 'Move')}</div>` };
  },
};
