// Tags, folders, pinned first, linked notes (N-07), and the order of notes (the live NotesCore.sort).
import { htmlToText } from './text.js';
import { tokens } from './search.js';
import { LIM } from './config.js';

// the live sort: pinned first (when asked), then newest, oldest or last edited
export function sortNotes(items, how, pinFirst, pinOf, createdOf, editedOf) {
  const a = items.slice();
  a.sort((x, y) => { if (pinFirst) { const p = (pinOf(y) ? 1 : 0) - (pinOf(x) ? 1 : 0); if (p) return p; } if (how === 'old') return createdOf(x) - createdOf(y); if (how === 'edit') return editedOf(y) - editedOf(x); return createdOf(y) - createdOf(x); });
  return a;
}
// words that suggest a tag when the person has none of their own yet (our own words)
export const HINTS = {
  trips: 'packing trip travel passport flight hotel luggage holiday suitcase visa', shopping: 'shopping groceries grocery buy store supermarket milk eggs bread', home: 'wifi router landlord rent repair plumber cleaning chores bins',
  health: 'doctor dentist medicine pills prescription appointment vitamins', work: 'meeting project deadline client report email invoice', money: 'budget bill tax receipt invoice loan rent bank', ideas: 'idea ideas maybe someday try', recipes: 'recipe dinner lunch cook bake ingredients', gifts: 'gift gifts birthday present anniversary',
};
// suggest up to `n` tags for a note or list: the person's own tags that appear in the text, tags that were used with the same words before, then the hint words
export function suggestTags({ title = '', text = '', tags = [] }, { known = [], prefs = {}, n = 3 } = {}) {
  const toks = new Set(tokens(title + ' ' + text)), have = new Set(tags), score = new Map(), bump = (t, w) => { if (!have.has(t)) score.set(t, (score.get(t) || 0) + w); };
  for (const t of known) if (toks.has(t.toLowerCase()) || tokens(t).every((x) => toks.has(x))) bump(t, 3);
  for (const [word, tag] of Object.entries(prefs)) if (toks.has(word)) bump(tag, 2);                   // "packing" was filed under Trips before
  for (const [tag, words] of Object.entries(HINTS)) { const hits = words.split(' ').filter((w) => toks.has(w)).length; if (hits) bump(tag, Math.min(2, hits) * 0.9); }
  return [...score.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n).map(([t]) => t);
}
// remember a tag the person chose: each distinctive word of the title points at it next time
export function learnTag(prefs, title, tag) { const out = { ...prefs }; for (const w of tokens(title)) if (w.length > 3) out[w] = tag; return out; }
export const countTags = (heads) => { const c = new Map(); for (const h of heads) for (const t of h.tags || []) c.set(t, (c.get(t) || 0) + 1); return [...c.entries()].map(([tag, n]) => ({ tag, n })).sort((a, b) => b.n - a.n || a.tag.localeCompare(b.tag)); };
// folders view: heads grouped by tag, pinned first inside a group; untagged ones go to "No tag". A slash makes a folder inside a folder
// ("home/garden" is Garden inside Home): every step of the path is a folder, listed right after its parent; `items` are its own, `total` counts inside too.
export function folders(heads) {
  const by = new Map(), all = new Map(), at = (m, k) => m.get(k) || m.set(k, new Set()).get(k);
  for (const h of heads) for (const t of h.tags && h.tags.length ? h.tags : ['']) { const parts = t ? t.split('/') : [''];
    at(by, t).add(h); parts.forEach((_, i) => { const p = parts.slice(0, i + 1).join('/'); at(all, p).add(h); at(by, p); }); }
  const order = (a, b) => (a === '') - (b === '') || a.split('/').reduce((r, x, i) => r || (b.split('/')[i] === undefined ? 1 : x.localeCompare(b.split('/')[i])), 0) || a.split('/').length - b.split('/').length;
  return [...by.keys()].sort(order).map((tag) => ({ tag, name: tag ? tag.split('/').pop() : 'No tag', depth: tag ? tag.split('/').length - 1 : 0, total: all.get(tag).size,
    items: [...by.get(tag)].sort((x, y) => (y.pin ? 1 : 0) - (x.pin ? 1 : 0) || (y.order || 0) - (x.order || 0)) }));
}
export const addTag = (tags, t) => { const x = String(t || '').toLowerCase().replace(/^#/, '').replace(/\s+/g, ' ').split('/').map((p) => p.trim()).filter(Boolean).join('/').slice(0, LIM.tag).replace(/[\s/]+$/, ''); return x && !tags.includes(x) && tags.length < LIM.tags ? [...tags, x] : null; };
export const removeTag = (tags, t) => (tags.includes(t) ? tags.filter((x) => x !== t) : null);
// linked notes: [[Title]] in a note's text; backlinks are the notes that link to a title
export const linksIn = (html) => { const out = new Set(); String(htmlToText(html)).replace(/\[\[([^\]]{1,120})\]\]/g, (m, t) => { out.add(t.trim()); return m; }); return [...out]; };
// [[Title#Heading]] links to a heading inside a note (gap 10, 2026-12-23): {title, heading}; "#" only splits when a title comes before it
export const splitLink = (t) => { const s = String(t || ''), i = s.indexOf('#'); return i > 0 ? { title: s.slice(0, i).trim(), heading: s.slice(i + 1).trim() } : { title: s.trim(), heading: '' }; };
export function backlinks(heads, target) {
  const want = String(target.title || '').trim().toLowerCase(); if (!want) return [];
  return heads.filter((h) => h.id !== target.id && !h.locked && h.type === 'note' && linksIn(h.html).some((t) => splitLink(t).title.toLowerCase() === want));
}
export const resolveLink = (heads, title) => { const want = splitLink(title).title.toLowerCase(); return heads.find((h) => !h.locked && String(h.title || '').trim().toLowerCase() === want) || null; };
// the headings of a note, in order: [{level, text}] (h1-h3)
export const headingsIn = (html) => { const out = []; String(html || '').replace(/<h([1-3])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (m, l, inner) => { const text = htmlToText(inner); if (text) out.push({ level: +l, text }); return m; }); return out; };
export const hasHeading = (html, heading) => !!heading && headingsIn(html).some((x) => x.text.toLowerCase() === String(heading).trim().toLowerCase());
