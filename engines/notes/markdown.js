// Markdown in notes (gap 2, 2026-12-23): pasted Markdown becomes formatted text, and the start-of-line shortcuts the editor reads
// ("# " heading, "- " bullets, "1. " numbers, "[ ] " checklist). Pure: strings in, strings out, no DOM. The HTML it writes uses only
// the tags features/notes/dom.js keeps (h1-h3, ul/ol/li, ul.chk / li.done, table/tbody/tr/th/td, b, i, s, div, br).
import { escHtml as esc } from '../../core/text/escape.js';

const LINE = /^(\s*)(#{1,6})\s+(.*)$|^(\s*)(?:[-*+•]\s+)?\[([ xX]?)\]\s+(.*)$|^(\s*)([-*+•])\s+(.*)$|^(\s*)(\d{1,3})[.)]\s+(.*)$/;
// is this pasted text Markdown (worth turning into formatting)? Two Markdown lines, or one heading, or bold/italic marks.
export function looksLikeMarkdown(text) {
  const lines = String(text || '').split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return false;
  const md = lines.filter((l) => LINE.test(l)).length;
  return lines.some((l) => /^\s*#{1,6}\s+\S/.test(l)) || lines.filter((l) => /^\s*\|.*\|\s*$/.test(l)).length >= 2 || md >= 2 || /\*\*[^*\n]+\*\*|__[^_\n]+__|~~[^~\n]+~~/.test(text);
}
// **bold**, __bold__, *italic*, _italic_, ~~strike~~, `code` (kept as text), [words](link) -> words. Text is escaped first.
export function inline(s) {
  return esc(String(s))
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\((?:[^)\s]+)\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*|__([^_]+)__/g, (m, a, b) => '<b>' + (a || b) + '</b>')
    .replace(/~~([^~]+)~~/g, '<s>$1</s>')
    .replace(/(^|[^*\w])\*([^*\s][^*]*)\*(?!\*)/g, '$1<i>$2</i>')
    .replace(/(^|[^_\w])_([^_\s][^_]*)_(?!\w)/g, '$1<i>$2</i>');
}
// Markdown text -> note HTML. Lists of the same kind next to each other share one <ul>/<ol>; an indented line nests one level.
export function mdToHtml(text) {
  const out = [], stack = [];                       // stack: [{tag, cls, indent}]
  const close = (to = 0) => { while (stack.length > to) { const s = stack.pop(); out.push('</li></' + s.tag + '>'); } };
  const openList = (tag, cls, indent) => {
    const tagOf = (x) => '<' + x.tag + (x.cls ? ' class="' + x.cls + '"' : '') + '>';
    while (stack.length && stack[stack.length - 1].indent > indent) { const x = stack.pop(); out.push('</li></' + x.tag + '>'); }
    const top = stack[stack.length - 1];
    if (top && top.indent === indent) { if (top.tag === tag && top.cls === cls) { out.push('</li>'); return; } stack.pop(); out.push('</li></' + top.tag + '>'); }
    const n = { tag, cls, indent }; out.push(tagOf(n)); stack.push(n);       // a deeper line opens a list inside the open item
  };
  const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
  for (let n = 0; n < lines.length; n++) {
    const raw = lines[n];
    // a pipe table: "| a | b |" lines; a "| --- | --- |" line under the first makes it the header row (gap 10, 2026-12-23)
    if (/^\s*\|.*\|\s*$/.test(raw)) { close(); const rows = []; while (n < lines.length && /^\s*\|.*\|\s*$/.test(lines[n])) rows.push(lines[n++]); n--;
      const cells = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()), sep = (r) => cells(r).every((c) => /^:?-{2,}:?$/.test(c));
      const head = rows.length > 1 && sep(rows[1]), body = rows.filter((r, i) => !(head && i === 1)), width = Math.min(12, Math.max(...body.map((r) => cells(r).length)));
      out.push('<table><tbody>' + body.map((r, i) => { const c = cells(r), tag = head && i === 0 ? 'th' : 'td'; return '<tr>' + Array.from({ length: width }, (_, k) => '<' + tag + '>' + inline(c[k] || '') + '</' + tag + '>').join('') + '</tr>'; }).join('') + '</tbody></table>'); continue; }
    const m = LINE.exec(raw);
    if (m && m[2]) { close(); const n = Math.min(3, m[2].length); out.push('<h' + n + '>' + inline(m[3].replace(/\s+#+\s*$/, '')) + '</h' + n + '>'); continue; }
    if (m && m[6] != null && (m[5] != null)) { const ind = m[4].replace(/\t/g, '  ').length; openList('ul', 'chk', ind); out.push('<li' + (/x/i.test(m[5]) ? ' class="done"' : '') + '>' + inline(m[6])); continue; }
    if (m && m[8]) { const ind = m[7].replace(/\t/g, '  ').length; openList('ul', '', ind); out.push('<li>' + inline(m[9])); continue; }
    if (m && m[11]) { const ind = m[10].replace(/\t/g, '  ').length; openList('ol', '', ind); out.push('<li>' + inline(m[12])); continue; }
    close();
    out.push(raw.trim() ? '<div>' + inline(raw.replace(/^\s*>\s?/, '')) + '</div>' : '<div><br></div>');
  }
  close();
  return out.join('').replace(/^(?:<div><br><\/div>)+|(?:<div><br><\/div>)+$/g, '');
}
// the editor's start-of-line shortcut: the text typed before the space -> what the block becomes, or null
// '#' -> h1, '##' -> h2, '###' -> h3, '-' or '*' -> bullets, '1.' -> numbers, '[]' or '[ ]' -> checklist
export function shortcutFor(before) {
  const s = String(before || '').replace(/\u00a0/g, ' ');
  if (/^#{1,3}$/.test(s)) return { block: 'h' + s.length };
  if (s === '-' || s === '*' || s === '•') return { list: 'ul' };
  if (/^1[.)]$/.test(s)) return { list: 'ol' };
  if (s === '[]' || s === '[ ]') return { list: 'chk' };
  return null;
}
