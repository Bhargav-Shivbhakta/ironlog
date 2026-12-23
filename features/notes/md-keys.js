// The note editor's Markdown helpers (gap 2, 2026-12-23): start-of-line shortcuts ("# " heading, "- " bullets, "1. " numbers,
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
export function wireEditor(el) {
  el.addEventListener('input', onShortcut); el.addEventListener('paste', onPaste);
  el.addEventListener('mousedown', onClick); el.addEventListener('keydown', onKey);
}
