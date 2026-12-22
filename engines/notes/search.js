// Search across notes, lists, list items and tasks, on the device, while you type (N-03). No library: an inverted index with prefix and one-typo matching.
// Locked notes are never indexed (their text is encrypted, and search must not open them). Results are grouped by note or list; an item hit says which item.
import { htmlToText, snippet } from './text.js';

export const tokens = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(Boolean);
const lowerKey = (t) => t;
function within1(a, b) {                       // edit distance <= 1 (insert, delete, replace)
  if (a === b) return true; const la = a.length, lb = b.length; if (Math.abs(la - lb) > 1) return false;
  let i = 0, j = 0, edits = 0; while (i < la && j < lb) { if (a[i] === b[j]) { i++; j++; continue; } if (++edits > 1) return false; if (la > lb) i++; else if (lb > la) j++; else { i++; j++; } }
  return edits + (la - i) + (lb - j) <= 1;
}
export function createIndex() {
  const docs = new Map(), post = new Map(); let sorted = null;
  const add = (d) => {
    remove(d.id); if (d.locked) return; const toks = new Map();
    const put = (s, w) => { for (const t of tokens(s)) toks.set(t, Math.max(toks.get(t) || 0, w)); };
    put(d.title, 3); put(d.text, 1); put((d.tags || []).join(' '), 2);
    docs.set(d.id, { ...d, toks }); for (const t of toks.keys()) { let s = post.get(t); if (!s) { s = new Set(); post.set(t, s); sorted = null; } s.add(d.id); }
  };
  function remove(id) { const d = docs.get(id); if (!d) return; for (const t of d.toks.keys()) { const s = post.get(t); if (s) { s.delete(id); if (!s.size) { post.delete(t); sorted = null; } } } docs.delete(id); }
  const keys = () => sorted || (sorted = [...post.keys()].sort());
  function prefixTokens(p) { const k = keys(); let lo = 0, hi = k.length; while (lo < hi) { const m = (lo + hi) >> 1; if (k[m] < p) lo = m + 1; else hi = m; } const out = []; while (lo < k.length && k[lo].startsWith(p) && out.length < 400) out.push(k[lo++]); return out; }
  // doc ids matching one term, with a strength: exact 3, prefix 2, one typo 1
  function termDocs(term, last) {
    const hit = new Map(), take = (t, strength) => { for (const id of post.get(t) || []) hit.set(id, Math.max(hit.get(id) || 0, strength * (docs.get(id).toks.get(t) || 1))); };
    if (post.has(term)) take(term, 3); for (const t of prefixTokens(term)) if (t !== term && (last || term.length >= 3)) take(t, 2);
    if (!hit.size && term.length >= 4) for (const t of keys()) if (t[0] === term[0] && within1(term, t)) take(t, 1);
    return hit;
  }
  // query -> docs (AND over the words), best first
  function run(q, o = {}) {
    const terms = tokens(q); if (!terms.length) return []; let acc = null;
    terms.forEach((t, i) => { const h = termDocs(t, i === terms.length - 1); if (!acc) acc = h; else { const n = new Map(); for (const [id, s] of acc) if (h.has(id)) n.set(id, s + h.get(id)); acc = n; } });
    const out = []; for (const [id, s] of acc) { const d = docs.get(id); if (o.kinds && !o.kinds.includes(d.kind)) continue; out.push({ id, score: s + (d.pin ? 0.5 : 0) + (d.at ? d.at / 1e15 : 0), doc: d }); }
    return out.sort((a, b) => b.score - a.score);
  }
  return { add, remove, run, size: () => docs.size, has: (id) => docs.has(id), tokens: () => post.size };
}
// groups hits by note or list: [{kind:'note'|'list'|'task', id, title, hit?, tags, score}]. An item hit shows its text; a note hit shows the line it matched.
export function search(idx, q, { limit = 30, kinds = null, titleOf = {} } = {}) {
  const by = new Map();
  for (const r of idx.run(q, { kinds })) {
    const d = r.doc, key = d.kind === 'item' ? d.listId : d.id, cur = by.get(key);
    const head = d.kind === 'item' ? { kind: 'list', id: d.listId, title: titleOf[d.listId] || d.listTitle || 'List' } : { kind: d.kind, id: d.id, title: d.title, tags: d.tags };
    const row = { ...head, score: r.score, ...(d.kind === 'item' ? { hit: d.text, item: d.id } : d.kind !== 'task' && d.titleHit === false ? {} : {}) };
    if (d.kind === 'note' || d.kind === 'task') { const t = d.text || ''; if (t && !tokens(d.title).some((x) => tokens(q).some((y) => x.startsWith(y)))) row.hit = snippet(t, tokens(q)[0] || ''); }
    if (!cur) by.set(key, row); else { cur.score += r.score * 0.1; if (!cur.hit && row.hit) { cur.hit = row.hit; cur.item = row.item; } if (d.kind !== 'item' && d.title) { cur.title = d.title; cur.tags = d.tags; cur.kind = d.kind; } }
  }
  return [...by.values()].sort((a, b) => b.score - a.score).slice(0, limit);
}
// the documents to index for a head and its items (a locked head gives none), and for a task
export const searchDocs = (head, items = []) => {
  if (head.locked) return [];
  const base = [{ id: head.id, kind: head.type === 'note' ? 'note' : 'list', title: head.title || '', text: [head.type === 'note' ? htmlToText(head.html) : '', ...(head.attachments || []).map((a) => a.text || ''), (head.place && head.place.name) || ''].filter(Boolean).join(' '), tags: head.tags || [], pin: head.pin, at: head.updatedAt || 0 }];
  for (const i of items) base.push({ id: i.id, kind: 'item', listId: head.id, listTitle: head.title, title: '', text: i.t, tags: [], at: 0 });
  return base;
};
export const taskDoc = (t) => ({ id: 'task:' + t.id, kind: 'task', taskId: t.id, title: t.title || '', text: [t.notes, (t.subtasks || []).map((s) => s.title).join(' ')].filter(Boolean).join(' '), tags: t.tags || [] });
export { lowerKey, snippet };
