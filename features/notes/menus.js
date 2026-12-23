// The More menu on the large widgets (the mockup's "more" button): everything that lives in the app. HTML only; widget.js places it.
import { ic } from './html2.js';
const mi = (act, label, icon) => `<button type="button" role="menuitem" data-act="${act}">${ic(icon)}<span>${label}</span></button>`;
export function notesMenuHTML(V, m) {
  const h = mi('nt.settings', 'Notes settings', 'settings') + '<hr>' + mi('nt.all', 'All notes and lists', 'list') + (V.who ? '' : mi('nt.daily', "Today's note", 'notebook-pen')) + mi('nt.sheet|folders', 'Folders', 'folder') + mi('nt.sheet|tags', 'Tags', 'tag') + (V.who ? '' : mi('nt.new|tpl', 'From a template', 'copy-plus')) + '<hr>' + mi('nt.sheet|lock|', 'Locked notes', 'lock') + mi('nt.sheet|history|', 'Recent activity', 'history') + mi('nt.sheet|io', 'Import or export', 'download') + mi('nt.sheet|insights', 'Insights', 'sparkles') + '<hr>' + mi('nt.sheet|help', 'Help', 'book-open') + mi('nt.arrange', 'Arrange widgets', 'layout-grid');
  const body = m.type === 'lapmore' ? lapMore(V) : m.type === 'listact' ? listAct(V, m.arg) : m.type === 'listmore' ? listMore(V, m.arg) : m.type === 'person' ? V.people.map((p) => mi('nt.person|' + p.id, p.name.replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';'), (V.who || V.me) === p.id ? 'check' : 'user')).join('') : h;
  return `<div class="nmenu-scrim" data-act="nt.menu.close"></div><div class="menu nmenu" role="menu" data-app="notes" style="left:${m.x}px;top:${m.y}px">${body}</div>`;
}
// The laptop page's two menus (design/laptop-pages-a.html: notes-more and notes-listmenu)
const hr = '<hr>';
function lapMore(V) {
  return mi('nt.settings', 'Notes settings', 'settings') + hr + mi('nt.sheet|history|', 'Recent activity', 'history') + (V.who ? '' : mi('nt.daily', "Today's note", 'notebook-pen')) + mi('nt.sheet|folders', 'Folders', 'folder') + mi('nt.sheet|tags', 'Tags', 'tag') + mi('nt.sheet|lock|', 'Locked notes', 'lock') + (V.who ? '' : mi('nt.new|tpl', 'From a template', 'layers')) + hr
    + mi('nt.sheet|io', 'Import or export', 'file-spreadsheet') + mi('nt.sheet|insights', 'Insights', 'chart-column') + (V.switchOn ? mi('nt.menu|person|', 'Switch person', 'users') : '') + hr
    + mi('nt.sheet|help', 'Help', 'info');
}
// the design's own menu for the open list or note; everything else it can do is one step further
function listAct(V, id) {
  const L = V.by.get(id); if (!L) return '';
  const c = L.kind === 'check', ro = !L.canWrite, sh = (k) => 'nt.sheet|' + k + '|' + id, a = (name) => 'nt.' + name + '|' + id;
  return (ro ? '' : mi(sh('folderpick'), 'Move to a folder', 'folder')) + (c && !V.who ? mi(a('tpl.save'), 'Save as a template', 'layers') : '') + (ro ? '' : mi('nt.kind|' + id + '|' + (c ? 'note' : 'check'), c ? 'Change to a note' : 'Change to a checklist', c ? 'notebook-pen' : 'list-checks'))
    + mi(sh('history'), 'History', 'history') + (c ? mi(sh('reset'), 'Repeat and reset…', 'repeat') : '') + mi(sh('attach'), 'Files and photos', 'paperclip') + mi(sh('lock'), L.locked ? 'Locked' : 'Lock', 'lock')
    + mi('nt.menu|listmore|' + id, 'More options', 'ellipsis') + hr
    + (L.archived ? mi(a('unarchive'), 'Restore', 'rotate-ccw') : mi(a('archive'), 'Archive', 'archive')) + mi(a('del'), 'Delete', 'trash-2');
}
function listMore(V, id) {
  const L = V.by.get(id), E = V.engine; if (!L) return '';
  const c = L.kind === 'check', ro = !L.canWrite, sh = (k) => 'nt.sheet|' + k + '|' + id, a = (name) => 'nt.' + name + '|' + id, ai = E.services().ai.on;
  return mi(sh('due'), 'Due date and reminder', 'calendar-days') + mi(sh('look'), 'Colour and tags', 'tag') + mi(sh('share'), 'Who can see it', 'users')
    + (ro ? '' : mi(a('draw'), L.rec && L.rec.drawing ? 'Edit drawing' : 'Draw', 'pencil') + mi(sh('place'), 'Remind at a place', 'map-pin') + (L.locked ? '' : mi(sh('voice'), 'Voice note', 'mic')))
    + (c ? (ro ? '' : mi(a('recipe'), 'Add from a recipe', 'copy-plus') + (L.shopping && L.items.some((x) => x.done) ? mi(a('stock'), 'Add ticked to Grocery stock', 'package') : '')) + mi(a('sort'), 'Sort by shelf', 'layers') + mi(a('shop'), L.shopping ? 'Not a shopping list' : 'Make a shopping list', 'list-checks') + mi(a('block'), 'Add to Schedule', 'calendar-clock') : mi(sh('links'), 'Links', 'link'))
    + (V.partner && L.space === 'me' && !L.locked ? mi(a('sendcopy'), 'Send a copy to ' + (V.people.length > 2 ? 'the household' : escName(V.partner.name)), 'send') : '')
    + mi(a('export'), 'Export', 'download') + mi(a('lapsuggest'), 'Suggest tags', 'sparkles')
    + (L.locked ? '' : ai ? mi(a('summarise'), 'Summarise', 'wand-sparkles') + mi(a('structure'), 'Tidy into a checklist', 'sparkles') : mi('nt.settings', 'AI off', 'sparkles'))
    + (E.sharedBy(id) ? mi(sh('report'), 'Report or block', 'flag') : '');
}
const escName = (s) => String(s).replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';');
