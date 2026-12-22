// The More menu on the large widgets (the mockup's "more" button): everything that lives in the app. HTML only; widget.js places it.
import { ic } from './html2.js';
const mi = (act, label, icon) => `<button type="button" role="menuitem" data-act="${act}">${ic(icon)}<span>${label}</span></button>`;
export function notesMenuHTML(V, m) {
  const h = mi('nt.all', 'All notes and lists', 'list') + mi('nt.sheet|tags', 'Tags', 'tag') + mi('nt.new|tpl', 'From a template', 'copy-plus') + '<hr>' + mi('nt.sheet|lock|', 'Locked notes', 'lock') + mi('nt.sheet|history|', 'Recent activity', 'history') + mi('nt.sheet|io', 'Import or export', 'download') + mi('nt.sheet|insights', 'Insights', 'sparkles') + '<hr>' + mi('nt.settings', 'Notes settings', 'settings') + mi('nt.sheet|help', 'Help', 'book-open') + mi('nt.arrange', 'Arrange widgets', 'layout-grid');
  const body = m.type === 'person' ? V.people.map((p) => mi('nt.person|' + p.id, p.name.replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';'), (V.who || V.me) === p.id ? 'check' : 'user')).join('') : h;
  return `<div class="nmenu-scrim" data-act="nt.menu.close"></div><div class="menu nmenu" role="menu" data-app="notes" style="left:${m.x}px;top:${m.y}px">${body}</div>`;
}
