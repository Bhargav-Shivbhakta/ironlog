// Export (Markdown, JSON, PDF) and import (Google Keep Takeout, Apple Notes export, Evernote ENEX, this app's own JSON) with a count check and a preview (N-19).
// Locked notes are never written out in clear: the JSON keeps them sealed, Markdown and PDF say how many were left out.
import { htmlToText, noteLines } from './text.js';
import { textPdf } from './pdf.js';
import { LIM } from './config.js';
import { units } from './list.js';

export const FORMAT = 'home-hub-notes';
const safeName = (s) => (String(s || 'Untitled').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Untitled');
// ---- export ----
export function toMarkdown(head, items = []) {
  if (head.locked) return null; const tags = (head.tags || []).length ? '\n\n' + head.tags.map((t) => '#' + t.replace(/\s+/g, '-')).join(' ') : '', due = head.due ? '\n\nDue: ' + head.due : '';
  if (head.type === 'note') return '# ' + (head.title || 'Untitled') + '\n\n' + noteLines(head.html).map((l, i, all) => (l.row ? '| ' + l.t + ' |' + (l.head ? '\n|' + ' --- |'.repeat(l.t.split(' | ').length) : '') + (all[i + 1] && all[i + 1].row ? '' : '\n') : l.h ? '#'.repeat(l.h + 1) + ' ' + l.t : l.b ? '**' + l.t + '**' : l.t.startsWith('• ') ? '- ' + l.t.slice(2) : /^\[[ x]\] /.test(l.t) ? '- ' + l.t : l.t)).join('\n').replace(/\n+$/, '') + due + tags + '\n';
  const kids = (id) => items.filter((i) => i.parent === id), top = items.filter((i) => !i.parent || !items.some((x) => x.id === i.parent)), line = (i, d) => '  '.repeat(d) + '- [' + (i.done ? 'x' : ' ') + '] ' + i.t + (i.assignee ? ' (' + i.assignee + ')' : '');
  return '# ' + (head.title || 'Untitled') + '\n\n' + top.flatMap((t) => [line(t, 0), ...kids(t.id).map((c) => line(c, 1))]).join('\n') + due + tags + '\n';
}
export function toText(head, items = []) { const md = toMarkdown(head, items); return md == null ? null : md.replace(/^# /, '').replace(/\*\*/g, '').replace(/\[ \]/g, '[ ]'); }
export function toPdf(head, items = []) { const md = toMarkdown(head, items); return md == null ? null : textPdf({ title: head.title || 'Untitled', lines: md.split('\n').slice(2) }); }
// everything: {heads, itemsOf(id)} -> {files:[{name, text, type}], counts, leftOut}
export function exportAll(heads, itemsOf, { format = 'md', now = 0 } = {}) {
  const live = heads.filter((h) => !h.deleted && !h.template && (h.type === 'note' || h.type === 'list')), locked = live.filter((h) => h.locked).length, open = live.filter((h) => !h.locked);
  if (format === 'json') return { files: [{ name: 'notes-and-lists.json', type: 'application/json', text: JSON.stringify({ format: FORMAT, version: 1, exportedAt: now, notes: live.map((h) => ({ ...strip(h), items: h.type === 'list' && !h.locked ? itemsOf(h.id).map(strip) : undefined })) }, null, 1) }], counts: { notes: live.filter((h) => h.type === 'note').length, lists: live.filter((h) => h.type === 'list').length, items: live.reduce((s, h) => s + (h.type === 'list' && !h.locked ? itemsOf(h.id).length : 0), 0) }, leftOut: 0 };
  const used = new Map(), files = open.map((h) => { let n = safeName(h.title), k = used.get(n) || 0; used.set(n, k + 1); if (k) n += ' ' + (k + 1); return { name: n + '.md', type: 'text/markdown', text: toMarkdown(h, itemsOf(h.id)) }; });
  return { files, counts: { notes: open.filter((h) => h.type === 'note').length, lists: open.filter((h) => h.type === 'list').length, items: open.reduce((s, h) => s + (h.type === 'list' ? itemsOf(h.id).length : 0), 0) }, leftOut: locked };
}
const strip = (r) => { const { id, createdAt, createdBy, updatedAt, updatedBy, v, owner, deleted, lastChangeId, ...x } = r; return { id, ...x }; };
// ---- import: every reader returns {notes:[{kind:'note'|'list', title, html?, items?:[{t, done, parent?}], tags[], pin, archived, trashed, color, at}], skipped:[reason]} ----
const MAX_FILE = 5 * 1024 * 1024;
export function safeHtml(html) {                                         // keep bold, italic, underline, strike, lists, line breaks, paragraphs; drop everything else (no DOM)
  const KEEP = new Set(['b', 'strong', 'i', 'em', 'u', 's', 'strike', 'ul', 'ol', 'li', 'br', 'div', 'p']);
  return String(html || '').replace(/<!--[\s\S]*?-->/g, '').replace(/<\?[\s\S]*?\?>/g, '').replace(/<!DOCTYPE[^>]*>/gi, '').replace(/<(script|style|head|object|iframe|svg)[\s\S]*?<\/\1>/gi, '').replace(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b[^>]*?(\/?)>/g, (m, close, tag, self) => { tag = tag.toLowerCase(); if (/^h[1-6]$/.test(tag)) return close ? '</b></div>' : '<div><b>'; return KEEP.has(tag) ? '<' + close + tag + (self && tag === 'br' ? '' : '') + '>' : ''; });
}
const dec = (s) => String(s).replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (m) => ({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' })[m]);
export function fromKeep(files) {                                         // Takeout/Keep/*.json
  const notes = [], skipped = [];
  for (const f of files) {
    if (!/\.json$/i.test(f.name)) { if (!/\.(html|jpg|jpeg|png|webp|m4a|3gp|amr)$/i.test(f.name)) skipped.push(f.name + ': not a note'); continue; }
    let j; try { j = JSON.parse(f.text); } catch { skipped.push(f.name + ': could not be read'); continue; } if (!j || typeof j !== 'object' || (j.title === undefined && !j.textContent && !j.listContent)) { skipped.push(f.name + ': not a Keep note'); continue; }
    const at = Math.floor(Number(j.userEditedTimestampUsec || j.createdTimestampUsec || 0) / 1000), tags = (j.labels || []).map((l) => l && l.name).filter(Boolean), colour = { RED: 'diet', ORANGE: 'diet', YELLOW: 'yellow', BROWN: 'sand', GRAY: 'grey', GREEN: 'grocery', TEAL: 'grocery', BLUE: 'clock', CERULEAN: 'clock', PURPLE: 'schedule', PINK: 'skin' }[j.color] || '';
    const base = { title: String(j.title || '').trim() || undefined, tags, pin: !!j.isPinned, archived: !!j.isArchived, trashed: !!j.isTrashed, color: colour, at, attachments: (j.attachments || []).length };
    if (Array.isArray(j.listContent)) notes.push({ ...base, kind: 'list', items: j.listContent.map((x) => ({ t: String(x.text || '').trim(), done: !!x.isChecked })).filter((x) => x.t) });
    else notes.push({ ...base, kind: 'note', html: String(j.textContent || '').split(/\r?\n/).map((l) => '<div>' + l.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</div>').join('') });
  } return { notes, skipped };
}
export function fromEnex(text) {                                          // one .enex file: <note><title/><content><![CDATA[<en-note>…]]></content><tag/>
  const notes = [], skipped = []; if (String(text).length > 50 * MAX_FILE) return { notes, skipped: ['file too large'] };
  const re = /<note>([\s\S]*?)<\/note>/g; let m;
  while ((m = re.exec(text))) {
    const x = m[1], title = dec((/<title>([\s\S]*?)<\/title>/.exec(x) || [])[1] || '').trim(), content = ((/<content>\s*(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?\s*<\/content>/.exec(x) || [])[1] || ''), tags = [...x.matchAll(/<tag>([\s\S]*?)<\/tag>/g)].map((t) => dec(t[1]).trim()).filter(Boolean), created = (/<created>(\d{8}T\d{6}Z)<\/created>/.exec(x) || [])[1];
    const at = created ? Date.UTC(+created.slice(0, 4), +created.slice(4, 6) - 1, +created.slice(6, 8), +created.slice(9, 11), +created.slice(11, 13), +created.slice(13, 15)) : 0, todos = [...content.matchAll(/<en-todo\s*([^>]*)\/?>([\s\S]*?)(?=<en-todo|<\/div>|<br|$)/gi)];
    if (todos.length >= 2 || (todos.length === 1 && !htmlToText(content.replace(/<en-todo[^>]*>[\s\S]*?(?=<\/div>|<br|$)/i, '')).trim())) notes.push({ kind: 'list', title: title || undefined, tags, at, items: todos.map((t) => ({ t: htmlToText(t[2]), done: /checked\s*=\s*"?true/i.test(t[1]) })).filter((i) => i.t) });
    else notes.push({ kind: 'note', title: title || undefined, html: safeHtml(content.replace(/<en-note[^>]*>|<\/en-note>/gi, '').replace(/<en-media[^>]*\/?>(<\/en-media>)?/gi, '')), tags, at });
  } if (!notes.length && text.trim()) skipped.push('no notes found in that file'); return { notes, skipped };
}
export function fromApple(files) {                                         // an Apple Notes export folder: .html, .md, .txt (first line = title)
  const notes = [], skipped = [];
  for (const f of files) {
    if (!/\.(html?|md|markdown|txt)$/i.test(f.name)) { skipped.push(f.name + ': not a note file'); continue; } if (f.text.length > MAX_FILE) { skipped.push(f.name + ': too large'); continue; }
    const name = f.name.replace(/^.*[\\/]/, '').replace(/\.[^.]+$/, '');
    if (/\.html?$/i.test(f.name)) { const body = /<body[^>]*>([\s\S]*?)<\/body>/i.exec(f.text), t = /<title>([\s\S]*?)<\/title>/i.exec(f.text); notes.push({ kind: 'note', title: dec(t ? t[1] : name).trim() || name, html: safeHtml(body ? body[1] : f.text.replace(/<title>[\s\S]*?<\/title>/i, '')), tags: [], at: 0 }); continue; }
    const lines = f.text.split(/\r?\n/), tasks = lines.filter((l) => /^\s*[-*]\s+\[[ xX]\]\s+/.test(l));
    if (tasks.length >= 2 && tasks.length >= lines.filter((l) => l.trim()).length / 2) notes.push({ kind: 'list', title: name, tags: [], at: 0, items: tasks.map((l) => ({ t: l.replace(/^\s*[-*]\s+\[[ xX]\]\s+/, '').trim(), done: /\[[xX]\]/.test(l), ...(/^\s{2,}/.test(l) ? { sub: true } : {}) })) });
    else notes.push({ kind: 'note', title: name, tags: [], at: 0, html: lines.map((l) => '<div>' + l.replace(/^#+\s*/, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>') + '</div>').join('') });
  } return { notes, skipped };
}
export function fromOwn(text) { let j; try { j = JSON.parse(text); } catch { return { notes: [], skipped: ['That is not a Notes export.'] }; } if (!j || j.format !== FORMAT) return { notes: [], skipped: ['That is not a Notes export.'] };
  return { notes: (j.notes || []).map((n) => ({ kind: n.type === 'note' ? 'note' : 'list', title: n.title, html: n.html, tags: n.tags || [], pin: !!n.pin, color: n.color || '', archived: !!n.archived, locked: !!n.locked, enc: n.enc || null, items: (n.items || []).map((i) => ({ t: i.t, done: !!i.done, parent: i.parent || null, id: i.id, section: i.section || null })), at: 0, raw: n })), skipped: [] }; }
// detect what a set of files is and read it: files [{name, text}] -> {source, notes, skipped}
export function readFiles(files) {
  if (files.length === 1 && /\.enex$/i.test(files[0].name)) return { source: 'Evernote', ...fromEnex(files[0].text) };
  if (files.length === 1 && /\.json$/i.test(files[0].name) && /"format"\s*:\s*"home-hub-notes"/.test(files[0].text.slice(0, 400))) return { source: 'Notes export', ...fromOwn(files[0].text) };
  if (files.some((f) => /\.json$/i.test(f.name))) return { source: 'Google Keep', ...fromKeep(files) };
  return { source: 'Apple Notes', ...fromApple(files) };
}
// what the person sees before saying yes: counts by kind and the first few titles; and the check afterwards (every note made, every item made)
export function preview(read) { const notes = read.notes.filter((n) => !n.trashed), lists = notes.filter((n) => n.kind === 'list'); return { source: read.source, notes: notes.filter((n) => n.kind === 'note').length, lists: lists.length, items: lists.reduce((s, n) => s + n.items.length, 0), trashed: read.notes.length - notes.length, skipped: read.skipped, first: notes.slice(0, 5).map((n) => n.title || (n.kind === 'note' ? htmlToText(n.html).slice(0, 40) : 'List')) }; }
export const countCheck = (read, made) => { const p = preview(read), bad = []; if (made.notes !== p.notes) bad.push('notes ' + p.notes + ' to ' + made.notes); if (made.lists !== p.lists) bad.push('lists ' + p.lists + ' to ' + made.lists); if (made.items !== p.items) bad.push('items ' + p.items + ' to ' + made.items); return { ok: !bad.length, bad, expected: { notes: p.notes, lists: p.lists, items: p.items } }; };
export { units, LIM };
