// Real folders and smart folders (gap 3, 2026-12-23). Pure rules, no store.
// A folder is a path on the note or list itself (`head.folder`: "Home" or "Home/Garden", one folder each, like Apple Notes); folders with nothing in
// them yet are kept by name in settings.folders. Tags stay as they are (a note can have many tags and one folder).
// A smart folder is a saved search in settings.smart: {id, name, q, kind, tag, folder, due, pinned, left, shared}, worked out each time it opens.
import { htmlToText } from './text.js';
import { tokens } from './search.js';
import { daysBetween } from './dates.js';

export const FOLDER_MAX = 60, SMART_MAX = 20, NAME_MAX = 40, DEPTH_MAX = 3;
// "  home / garden " -> "Home/Garden": each step trimmed, at most 3 steps, no empty steps
export function cleanFolder(path) {
  const parts = String(path == null ? '' : path).split('/').map((p) => p.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX)).filter(Boolean).slice(0, DEPTH_MAX);
  return parts.length ? parts.map((p) => p[0].toUpperCase() + p.slice(1)).join('/') : null;
}
export const parentOf = (path) => (path && path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : null);
export const nameOf = (path) => (path ? path.slice(path.lastIndexOf('/') + 1) : '');
const inside = (path, f) => path === f || (!!path && path.startsWith(f + '/'));
// every folder (saved ones and the ones notes are in, with their parents), as a tree in order: [{path, name, depth, own, total}]
export function folderTree(saved = [], heads = []) {
  const all = new Set(), own = new Map(), add = (p) => { for (let x = p; x; x = parentOf(x)) all.add(x); };
  for (const s of saved) { const p = cleanFolder(s); if (p) add(p); }
  for (const h of heads) { const p = cleanFolder(h.folder); if (!p) continue; add(p); own.set(p, (own.get(p) || 0) + 1); }
  const key = (p) => p.toLowerCase().split('/');
  return [...all].sort((a, b) => { const x = key(a), y = key(b); for (let i = 0; i < Math.max(x.length, y.length); i++) { if (x[i] === undefined) return -1; if (y[i] === undefined) return 1; const c = x[i].localeCompare(y[i]); if (c) return c; } return 0; })
    .map((path) => ({ path, name: nameOf(path), depth: path.split('/').length - 1, own: own.get(path) || 0, total: [...own].filter(([p]) => inside(p, path)).reduce((n, [, k]) => n + k, 0) }));
}
// the notes and lists in a folder (and its folders inside); null = the ones in no folder
export const inFolder = (heads, path) => heads.filter((h) => (path == null ? !cleanFolder(h.folder) : inside(cleanFolder(h.folder), path)));
// a folder renamed or moved: every path under it changes with it
export const renamePath = (path, from, to) => (path === from ? to : path && path.startsWith(from + '/') ? to + path.slice(from.length) : path);

// ---- smart folders ----
export const DUE = [['', 'Any date'], ['overdue', 'Overdue'], ['week', 'Due this week'], ['any', 'Has a date'], ['none', 'No date']];
export const KINDS = [['', 'All'], ['list', 'Checklists'], ['note', 'Notes']];
export function cleanSmart(r = {}) {
  const pick = (v, list) => (list.some((x) => x[0] === v) ? v : '');
  return { id: String(r.id || ''), name: String(r.name || '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX) || 'Smart folder', q: String(r.q || '').trim().slice(0, 80), kind: pick(r.kind, KINDS), tag: String(r.tag || '').toLowerCase().trim().slice(0, 40),
    folder: cleanFolder(r.folder) || '', due: pick(r.due, DUE), pinned: !!r.pinned, left: !!r.left, shared: ['me', 'household'].includes(r.shared) ? r.shared : '' };
}
export const isEmptyRule = (r) => !r.q && !r.kind && !r.tag && !r.folder && !r.due && !r.pinned && !r.left && !r.shared;
// does a note or list fit the rule? ctx: {today, items: (id) => [item]}. A locked note is matched by its title only.
export function smartMatch(h, rule, ctx = {}) {
  const r = cleanSmart(rule);
  if (r.kind === 'list' && h.type !== 'list') return false; if (r.kind === 'note' && h.type !== 'note') return false;
  if (r.tag && !(h.tags || []).some((t) => t === r.tag || t.startsWith(r.tag + '/'))) return false;
  if (r.folder && !inside(cleanFolder(h.folder), r.folder)) return false;
  if (r.pinned && !h.pin) return false;
  if (r.shared === 'me' && h.space && h.space !== 'me') return false; if (r.shared === 'household' && !(h.space === 'household' || h.circle)) return false;
  if (r.due) { const n = h.due && ctx.today ? daysBetween(ctx.today, h.due) : null;
    if (r.due === 'none' ? h.due : r.due === 'any' ? !h.due : r.due === 'overdue' ? !(n != null && n < 0) : !(n != null && n >= 0 && n <= 6)) return false; }
  const items = ctx.items ? ctx.items(h.id) || [] : [];
  if (r.left && !(h.type === 'list' && items.some((i) => !i.done))) return false;
  if (r.q) { const text = [h.title, ...(h.tags || []), ...(h.locked ? [] : [htmlToText(h.html), ...items.map((i) => i.t)])].join(' '), have = tokens(text);
    if (!tokens(r.q).every((w) => have.some((t) => t.startsWith(w)))) return false; }
  return true;
}
export const smartItems = (heads, rule, ctx) => heads.filter((h) => smartMatch(h, rule, ctx));
// the words under a smart folder's name: "Checklists · #trips · due this week"
export function describeSmart(rule) {
  const r = cleanSmart(rule), bits = [];
  if (r.q) bits.push('“' + r.q + '”'); if (r.kind) bits.push(KINDS.find((k) => k[0] === r.kind)[1]); if (r.tag) bits.push('#' + r.tag); if (r.folder) bits.push('in ' + r.folder.replace(/\//g, ' › '));
  if (r.due) bits.push(DUE.find((k) => k[0] === r.due)[1].toLowerCase()); if (r.pinned) bits.push('pinned'); if (r.left) bits.push('items left'); if (r.shared) bits.push(r.shared === 'me' ? 'only me' : 'shared');
  return bits.join(' · ') || 'Everything';
}
