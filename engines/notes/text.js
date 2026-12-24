// Plain text rules: pasted lines to items (ported from NotesCore.parseLines), "[ ]" jot, note text without HTML (pure, no DOM), titles and snippets.
import { escHtml as esc } from '../../core/text/escape.js';
import { LIM } from './config.js';

const LINE_RE = /^\s*(?:[-*•▪◦☐☑✔✓]|\d+[.)]|\[[ xX]?\])\s*/;
export { esc };
// the live parser: blank lines skipped, bullets and numbers stripped, an indented line is a sub-item of the last top item. ids come from `mk(i)`.
export function parseLines(txt, mk = (i) => 'p' + i, max = LIM.item) {
  const out = []; let lastTop = null;
  String(txt).split(/\r?\n/).forEach((raw) => {
    if (!raw.trim()) return;
    const indent = /^(\s{2,}|\t)/.test(raw), t = raw.replace(LINE_RE, '').trim().slice(0, max); if (!t) return;
    const it = { id: mk(out.length), t, done: false, parent: null };
    if (indent && lastTop) it.parent = lastTop.id; else lastTop = it;
    out.push(it);
  });
  return out;
}
// the jot field: "[ ] Camping\ntent\nstove" makes a new checklist. Returns null when the text is an ordinary item.
export function jotChecklist(q) {
  const m = String(q || '').trim().match(/^\[ ?\]\s*([\s\S]*)$/); if (!m) return null;
  const parts = m[1].split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  return { title: (parts[0] || 'New checklist').slice(0, LIM.title), items: parts.slice(1) };
}
const BLOCK = /<\/(li|div|p|h[1-6]|tr|td|th)>|<br\s*\/?>/gi;
const ENT = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' };
// text of a note's HTML with no DOM (search, export, snippets)
export function htmlToText(html) {
  return String(html == null ? '' : html).replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(BLOCK, ' $&').replace(/<[^>]*>/g, '')
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (m) => ENT[m]).replace(/\s+/g, ' ').trim();
}
export const firstLine = (html, n = 80) => htmlToText(html).slice(0, n);
export const snippet = (text, q, n = 80) => {
  const t = String(text || ''), i = q ? t.toLowerCase().indexOf(String(q).toLowerCase()) : -1; if (i < 0 || t.length <= n) return t.slice(0, n);
  const a = Math.max(0, i - 20); return (a ? '…' : '') + t.slice(a, a + n);
};
// lines of a note with a bold flag (the widget's note preview): a line that is only bold text is a heading; list items start with a bullet or a number.
// A heading line also carries its level (`h`: 1-3); a table row is one line with its cells joined by " | " (`row`, and `head` for a row of headers); a checklist line (<ul class="chk">) starts with "[ ] " or "[x] " (gap 2, 2026-12-23).
export function noteLines(html) {
  const out = [], stack = []; let buf = '', bold = 0, boldChars = 0, plain = 0, head = 0, lineHead = 0;
  const flush = () => { if (inRow) return; const t = buf.replace(/\s+/g, ' ').trim(); if (t) { const l = { t, b: plain === 0 && boldChars > 0 }; if (lineHead) l.h = lineHead; out.push(l); } buf = ''; boldChars = 0; plain = 0; lineHead = head; };
  const re = /<(\/?)(ul|ol|li|div|p|br|b|strong|h[1-6]|tr|td|th)\b([^>]*)>|<[^>]+>|([^<]+)/gi; let m, inRow = null;
  const src = String(html || '').replace(/<(script|style)[\s\S]*?<\/\1>/gi, '');
  while ((m = re.exec(src))) {
    if (m[4] != null) { const tx = m[4].replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (x) => ENT[x]); if (tx.trim()) { if (bold) boldChars += tx.trim().length; else plain += tx.trim().length; } buf += tx; continue; }
    if (!m[2]) continue; const close = m[1] === '/', tag = m[2].toLowerCase();
    if (tag === 'ul' || tag === 'ol') { flush(); if (close) stack.pop(); else stack.push({ tag, n: 0, chk: tag === 'ul' && /class\s*=\s*["']?[^"'>]*\bchk\b/i.test(m[3] || '') }); }
    else if (tag === 'li') { flush(); if (!close) { const top = stack[stack.length - 1]; if (top) { top.n++; buf = top.chk ? (/class\s*=\s*["']?[^"'>]*\bdone\b/i.test(m[3] || '') ? '[x] ' : '[ ] ') : top.tag === 'ol' ? top.n + '. ' : '• '; } plain += 1; } }
    else if (tag === 'tr') { if (!inRow) flush(); if (!close) { inRow = { cells: [], th: false }; } else if (inRow) { const t = inRow.cells.map((x) => x.replace(/\s+/g, ' ').trim()).join(' | '); if (inRow.cells.some((x) => x.trim())) out.push({ t, b: false, row: true, ...(inRow.th ? { head: true } : {}) }); inRow = null; buf = ''; } }
    else if ((tag === 'td' || tag === 'th') && inRow) { if (!close) { buf = ''; if (tag === 'th') inRow.th = true; } else { inRow.cells.push(buf); buf = ''; } }
    else if (/^h\d$/.test(tag)) { flush(); bold += close ? -1 : 1; head = close ? 0 : Math.min(3, +tag[1]); lineHead = head; }
    else if (tag === 'b' || tag === 'strong') bold += close ? -1 : 1;
    else flush();
  }
  flush(); return out;
}
