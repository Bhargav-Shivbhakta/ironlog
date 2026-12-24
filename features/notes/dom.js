// The note editor's DOM rules, ported from assets/notes-core.js (N.sanitize, N.display, N.plain). A golden test (test/dom.golden.mjs) compares them with the live code in a real browser.
const KEEP = { B: 1, STRONG: 1, I: 1, EM: 1, U: 1, S: 1, STRIKE: 1, UL: 1, OL: 1, LI: 1, BR: 1, DIV: 1, P: 1, FONT: 1, SPAN: 1, H1: 1, H2: 1, H3: 1, TABLE: 1, THEAD: 1, TBODY: 1, TR: 1, TH: 1, TD: 1 }, LS = /^(decimal|lower-alpha|upper-roman|disc|circle|square)$/, TAGS = /<\/?(b|strong|i|em|u|s|font|span|ul|ol|li|div|p|br|h[1-3]|table|tr|td|th)[ \/>]/i;
// New on purpose (gap 2 and 10, 2026-12-23; the golden test leaves these out): tables (table, thead, tbody, tr, th, td; no attributes), headings h1-h3, and a checklist inside a note: <ul class="chk"> with <li class="done">.
const CLS = { UL: 'chk', LI: 'done' };
import { escHtml as esc } from '../../core/text/escape.js';
export function sanitize(html) {
  const d = new DOMParser().parseFromString('<body>' + String(html || '') + '</body>', 'text/html').body;
  (function walk(n) {
    Array.prototype.slice.call(n.childNodes).forEach((c) => {
      if (c.nodeType === 3) return; if (c.nodeType !== 1) { n.removeChild(c); return; }
      if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT'].includes(c.tagName)) { n.removeChild(c); return; }
      walk(c); if (!KEEP[c.tagName]) { while (c.firstChild) n.insertBefore(c.firstChild, c); n.removeChild(c); return; }
      const cls = CLS[c.tagName] && c.classList && c.classList.contains(CLS[c.tagName]) ? CLS[c.tagName] : null;
      const face = c.tagName === 'FONT' ? c.getAttribute('face') : null, ls = (c.tagName === 'UL' || c.tagName === 'OL') ? (c.style && c.style.listStyleType) : null, ff = c.tagName === 'SPAN' ? (c.style && c.style.fontFamily) : null;
      Array.prototype.slice.call(c.attributes).forEach((a) => c.removeAttribute(a.name));
      if (cls) c.className = cls; if (face && /^[\w ,'"-]{1,60}$/.test(face)) c.setAttribute('face', face); if (ls && LS.test(ls)) c.style.listStyleType = ls; if (ff && /^[\w ,'"-]{1,60}$/.test(ff)) c.style.fontFamily = ff;
    });
  })(d);
  return d.innerHTML;
}
export const display = (text) => (!text ? '' : TAGS.test(text) ? sanitize(text) : esc(text).replace(/\n/g, '<br>'));
export function plain(html) { const d = document.createElement('div'); d.innerHTML = display(html).replace(/<\/(li|div|p)>|<br\s*\/?>/gi, ' $&'); return (d.textContent || '').replace(/\s+/g, ' ').trim(); }
