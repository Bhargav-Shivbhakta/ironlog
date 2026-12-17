// Getting things in without typing (M2): a spoken or shared sentence ("add milk, eggs and rice to the shopping list"), pasted lines, a dictated dump, and suggestions from your own history.
import { parseLines } from './text.js';
import { tokens } from './search.js';
import { LIM } from './config.js';

const KEEP_TOGETHER = ['salt and pepper', 'mac and cheese', 'fish and chips', 'bread and butter', 'bread and jam', 'peanut butter and jelly', 'rice and beans', 'bacon and eggs', 'salt and vinegar', 'pen and paper', 'nuts and bolts', 'tea and coffee', 'oil and vinegar'];
const FILLER = /^(please|some|a|an|the|more|um|uh|also|and|plus|then)\s+/i;
// split a spoken list: commas, "and", "&", "plus", new lines, semicolons; keep well-known pairs together
export function splitSpoken(text) {
  let t = String(text || '').trim(); if (!t) return []; const hold = [];
  KEEP_TOGETHER.forEach((p, i) => { const re = new RegExp('\\b' + p.replace(/ /g, '\\s+') + '\\b', 'ig'); t = t.replace(re, (m) => { hold.push(m); return '\u0001' + (hold.length - 1) + '\u0001'; }); });
  return t.split(/\r?\n|;|,|\s+&\s+|\s+plus\s+|\s+and\s+|\band\b(?=\s)/i).map((s) => s.trim().replace(/\u0001(\d+)\u0001/g, (m, i) => hold[+i]).replace(FILLER, '').replace(FILLER, '').replace(/[.!]+$/, '').trim()).filter(Boolean).map((s) => s.charAt(0).toUpperCase() + s.slice(1)).slice(0, LIM.paste);
}
const ADD = /^(?:please\s+)?(?:hey\s+)?(?:add|put|get|buy|pick up|remember|note|write down)\s+([\s\S]+?)\s+(?:to|on|onto|in|into)\s+(?:my\s+|the\s+|our\s+)?([\s\S]+?)(?:\s+(?:list|note))?\s*[.!]?$/i;
const NEW = /^(?:please\s+)?(?:new|make|create|start)\s+(?:a\s+|an\s+)?(note|list|checklist)(?:\s+(?:called|named|about|for|:)\s*|\s*:\s*)([\s\S]+)$/i;
const BARE = /^(?:please\s+)?(?:add|put|get|buy|pick up)\s+([\s\S]+?)[.!]?$/i;
// "add milk, eggs and rice to the shopping list" -> {action:'add', items:[...], list: the best matching list, listName}
export function parseCommand(text, heads = []) {
  const s = String(text || '').trim(); if (!s) return null;
  let m = NEW.exec(s); if (m) return { action: 'new', kind: m[1].toLowerCase() === 'note' ? 'note' : 'list', title: m[2].trim().slice(0, LIM.title) };
  m = ADD.exec(s);
  if (m) { const name = m[2].trim(), list = bestList(name, heads); return { action: 'add', items: splitSpoken(m[1]), listName: name, list: list ? list.id : null, create: !list }; }
  m = BARE.exec(s); if (m) return { action: 'add', items: splitSpoken(m[1]), listName: null, list: null, create: false };
  return null;
}
// which list does the person mean by "shopping" or "the grocery list": exact title, then a title that contains the words, then a list marked shopping when the words say shop/grocery
export function bestList(name, heads) {
  const want = tokens(name).filter((w) => !['list', 'my', 'the', 'our'].includes(w)); if (!want.length) return null; const live = heads.filter((h) => h.type !== 'note' && !h.archived && !h.template && !h.locked && !h.deleted);
  const score = (h) => { const t = tokens(h.title); let s = 0; if (t.join(' ') === want.join(' ')) s += 10; for (const w of want) if (t.includes(w)) s += 3; else if (t.some((x) => x.startsWith(w) || w.startsWith(x))) s += 1; if (h.shopping && want.some((w) => ['shopping', 'shop', 'grocery', 'groceries', 'supermarket', 'store'].includes(w))) s += 4; return s; };
  const best = live.map((h) => [h, score(h)]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]); return best.length ? best[0][0] : null;
}
// a dictated dump or a paste: lines when there are several, else a spoken list
export function dumpToItems(text) { const t = String(text || ''); return /\r?\n/.test(t.trim()) ? parseLines(t, (i) => 'p' + i, LIM.item).map((x) => x.t) : splitSpoken(t); }
// type-ahead from what you have added before (N-26): prefix first, then words inside; more often and more recent first
export function suggestItems(prefix, past, { exclude = [], n = 5 } = {}) {
  const p = String(prefix || '').trim().toLowerCase(); if (p.length < 1) return []; const have = new Set(exclude.map((x) => x.toLowerCase())), by = new Map();
  for (const x of past) { const k = String(x.t || '').trim().toLowerCase(); if (!k || have.has(k)) continue; const e = by.get(k) || { t: x.t.trim(), n: 0, at: 0 }; e.n++; e.at = Math.max(e.at, x.at || 0); by.set(k, e); }
  const out = []; for (const e of by.values()) { const k = e.t.toLowerCase(), pre = k.startsWith(p), inside = !pre && k.split(/\s+/).some((w) => w.startsWith(p)); if (pre || inside) out.push({ t: e.t, score: (pre ? 10 : 4) + Math.log2(1 + e.n) * 2 + e.at / 1e14 }); }
  return out.sort((a, b) => b.score - a.score || a.t.localeCompare(b.t)).slice(0, n).map((x) => x.t);
}
// the Android share sheet and the iOS Shortcut `/do?cmd=` send {title, text, url}: a note, or a command
export function fromShare({ title = '', text = '', url = '' } = {}, heads = []) {
  const body = [text, url].filter(Boolean).join('\n').trim(), cmd = parseCommand(title || body, heads); if (cmd && cmd.action !== 'note') return cmd;
  return { action: 'new', kind: 'note', title: String(title || body.split('\n')[0] || 'Shared note').slice(0, LIM.title), text: body };
}
