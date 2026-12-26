// The note editor's Markdown helpers (gap 2, 2026-12-23) and tables (gap 10): start-of-line shortcuts ("# " heading, "- " bullets, "1. " numbers,
// "[ ] " checklist), Markdown paste, the text-style menu, and ticking a checklist line (tap its box, or Ctrl/Cmd+Enter).
// Every change goes through the browser's own editing commands, so Ctrl/Cmd+Z undoes it, and through an input event, so it is saved.
import { shortcutFor, looksLikeMarkdown, mdToHtml } from '../../engines/notes/markdown.js';
import { sanitize } from './dom.js';

const edOf = (n) => (n && n.closest ? n.closest('.nt-ed[contenteditable="true"]') : null);
const changed = (ed) => ed.dispatchEvent(new Event('input', { bubbles: true }));
// the block the caret is in, and the text from its start to the caret
function caretBlock(ed) {
  const sel = ed.ownerDocument.getSelection(); if (!sel || !sel.rangeCount || !sel.isCollapsed) return null;
  const r = sel.getRangeAt(0); if (!ed.contains(r.startContainer)) return null;
  let b = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentNode;
  while (b && b !== ed && !/^(DIV|P|LI|H1|H2|H3)$/.test(b.tagName)) b = b.parentNode;
  const pre = ed.ownerDocument.createRange(); pre.setStart(b || ed, 0); pre.setEnd(r.startContainer, r.startOffset);
  return { block: b || ed, before: pre.toString(), range: pre };
}
// a shortcut typed at the start of a line: "#" then a space makes a heading, and so on
export function onShortcut(e) {
  const ed = edOf(e.target); if (!ed || e.inputType !== 'insertText' || e.data !== ' ') return false;
  const c = caretBlock(ed); if (!c) return false;
  const want = shortcutFor(c.before.slice(0, -1)); if (!want) return false;
  if (c.block.tagName === 'LI' && want.list) return false;            // already in a list
  const doc = ed.ownerDocument, sel = doc.getSelection(); sel.removeAllRanges(); sel.addRange(c.range); doc.execCommand('delete');
  if (want.block) doc.execCommand('formatBlock', false, want.block);
  else { const old = lisOf(ed); doc.execCommand(want.list === 'ol' ? 'insertOrderedList' : 'insertUnorderedList'); if (want.list === 'chk') markChecklist(ed, old); }
  return true;
}
// make the list the caret is in a checklist. The browser joins a new list to a list right before or after it, so the lines that
// were already there (`old`: the <li>s before the command) stay in their own list and only the new lines become the checklist.
function markChecklist(ed, old = new Set()) {
  const sel = ed.ownerDocument.getSelection(), n = sel && sel.anchorNode, li = n && (n.nodeType === 1 ? n : n.parentNode).closest('li'), ul = li && li.parentNode;
  if (!ul || ul.tagName !== 'UL' || !ed.contains(ul)) return;
  const kids = [...ul.children], fresh = kids.filter((x) => !old.has(x));
  if (fresh.length === kids.length) { ul.classList.add('chk'); return; }
  const off = sel.anchorOffset, node = sel.anchorNode, chk = ed.ownerDocument.createElement('ul'); chk.className = 'chk';
  const after = kids.indexOf(fresh[0]) > 0; if (after) ul.after(chk); else ul.before(chk);
  for (const x of fresh) chk.append(x);
  try { sel.collapse(node, Math.min(off, node.nodeType === 3 ? node.length : node.childNodes.length)); } catch { /* the caret stays where the browser put it */ }
}
const lisOf = (ed) => new Set(ed.querySelectorAll('li'));
// Markdown pasted as plain text becomes formatting (a paste with its own formatting is left to the browser)
export function onPaste(e) {
  const ed = edOf(e.target); if (!ed || !e.clipboardData) return false;
  const text = e.clipboardData.getData('text/plain') || '', html = e.clipboardData.getData('text/html') || '';
  if (html && /<(b|strong|h\d|ul|ol|li)\b/i.test(html)) return false;
  if (!looksLikeMarkdown(text)) return false;
  e.preventDefault(); ed.ownerDocument.execCommand('insertHTML', false, sanitize(mdToHtml(text))); changed(ed); return true;
}
// the text-style menu: h1 Title, h2 Heading, h3 Subheading, div Body
export function setBlock(ed, tag) {
  if (!ed || !/^(h1|h2|h3|div)$/.test(tag)) return false;
  ed.focus(); ed.ownerDocument.execCommand('formatBlock', false, tag); changed(ed); return true;
}
// the checklist button: the lines become a checklist (or stop being one)
export function toggleChecklist(ed) {
  if (!ed) return false; ed.focus(); const doc = ed.ownerDocument, sel = doc.getSelection(), n = sel && sel.anchorNode;
  const ul = n && ed.contains(n) ? (n.nodeType === 1 ? n : n.parentNode).closest('ul') : null;
  if (ul && ed.contains(ul) && ul.classList.contains('chk')) { doc.execCommand('insertUnorderedList'); }
  else if (ul && ed.contains(ul)) ul.classList.add('chk');
  else { const old = lisOf(ed); doc.execCommand('insertUnorderedList'); markChecklist(ed, old); }
  changed(ed); return true;
}
// tick a checklist line: a tap on its box (the first 32 px of the line), or Ctrl/Cmd+Enter on the line
export function tickLine(li) { const ed = edOf(li); if (!ed || !li.parentNode.classList.contains('chk')) return false; li.classList.toggle('done'); changed(ed); return true; }
export function onClick(e) {
  const li = e.target.closest && e.target.closest('.nt-ed ul.chk > li'); if (!li || !edOf(li)) return false;
  const box = li.getBoundingClientRect(), rtl = getComputedStyle(li).direction === "rtl", x = rtl ? box.right - e.clientX : e.clientX - box.left; if (x < 0 || x > 32) return false;
  e.preventDefault(); return tickLine(li);
}
export function onKey(e) {
  if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey)) return false; const ed = edOf(e.target); if (!ed) return false;
  const c = caretBlock(ed), li = c && c.block.closest && c.block.closest('li'); if (!li || !li.parentNode.classList.contains('chk')) return false;
  e.preventDefault(); return tickLine(li);
}
// tables (gap 10, 2026-12-23): the Table menu inserts one or adds and removes rows and columns where the cursor is; Tab and Shift+Tab move
// between cells, and Tab in the last cell adds a row. Inserting goes through the browser's editing command (Ctrl/Cmd+Z undoes it).
const cellOf = (ed) => { const sel = ed.ownerDocument.getSelection(), n = sel && sel.anchorNode; const el = n && (n.nodeType === 1 ? n : n.parentNode); const c = el && el.closest && el.closest('td,th'); return c && ed.contains(c) ? c : null; };
const caretIn = (cell) => { const d = cell.ownerDocument, r = d.createRange(); r.selectNodeContents(cell); r.collapse(false); const s = d.getSelection(); s.removeAllRanges(); s.addRange(r); };
const newRow = (like) => { const tr = like.ownerDocument.createElement('tr'); for (let i = 0; i < like.cells.length; i++) { const td = like.ownerDocument.createElement('td'); td.innerHTML = '<br>'; tr.append(td); } return tr; };
export function tableAction(ed, what) {
  if (!ed) return false; ed.focus(); const doc = ed.ownerDocument;
  if (what === 'insert') { if (cellOf(ed)) return false; doc.execCommand('insertHTML', false, '<table data-new="1"><tbody><tr><th><br></th><th><br></th></tr><tr><td><br></td><td><br></td></tr></tbody></table><div><br></div>');
    const t = ed.querySelector('table[data-new]'); if (t) { t.removeAttribute('data-new'); caretIn(t.rows[0].cells[0]); } changed(ed); return true; }   // the cursor goes to the first cell
  const cell = cellOf(ed); if (!cell) return false; const tr = cell.parentNode, table = tr.closest('table'), col = cell.cellIndex, rows = [...table.rows];
  if (what === 'row') { const r = newRow(tr); tr.after(r); caretIn(r.cells[Math.min(col, r.cells.length - 1)]); }
  else if (what === 'col') { if (rows[0].cells.length >= 12) return false; for (const r of rows) { const c = doc.createElement(r.cells[col] && r.cells[col].tagName === 'TH' ? 'th' : 'td'); c.append(doc.createElement('br')); r.cells[col] ? r.cells[col].after(c) : r.append(c); } caretIn(tr.cells[col + 1]); }
  else if (what === 'delrow') { if (rows.length <= 1) { table.remove(); } else { const next = tr.nextElementSibling || tr.previousElementSibling; tr.remove(); caretIn(next.cells[Math.min(col, next.cells.length - 1)]); } }
  else if (what === 'delcol') { if (rows[0].cells.length <= 1) { table.remove(); } else { for (const r of rows) if (r.cells[col]) r.cells[col].remove(); caretIn(tr.cells[Math.max(0, col - 1)]); } }
  else return false;
  changed(ed); return true;
}
function onTab(e) {
  if (e.key !== 'Tab' || e.ctrlKey || e.metaKey || e.altKey) return false; const ed = edOf(e.target); if (!ed) return false; const cell = cellOf(ed); if (!cell) return false;
  const cells = [...cell.closest('table').querySelectorAll('td,th')], i = cells.indexOf(cell); e.preventDefault();
  if (e.shiftKey) { if (i > 0) caretIn(cells[i - 1]); return true; }
  const row = cell.parentNode, table = row.closest('table');
  if (row === table.rows[table.rows.length - 1] && table.rows.length > 1 && ![...row.cells].some((c) => c.textContent.trim())) {          // Tab on an empty last row leaves the table (the row goes), so Tab never traps the keyboard
    row.remove(); let after = table.nextElementSibling; if (!after) { after = ed.ownerDocument.createElement('div'); after.innerHTML = '<br>'; table.after(after); } caretIn(after); changed(ed); return true; }
  if (i < cells.length - 1) { caretIn(cells[i + 1]); return true; }
  const r = newRow(row); row.after(r); caretIn(r.cells[0]); changed(ed); return true;
}
export function wireEditor(el) {
  el.addEventListener('keydown', onTab);
  el.addEventListener('input', onShortcut); el.addEventListener('paste', onPaste);
  el.addEventListener('mousedown', onClick); el.addEventListener('keydown', onKey);
}
