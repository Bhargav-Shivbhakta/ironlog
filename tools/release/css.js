// CSS post-processing for the release build, on esbuild's minified output (no dependencies):
//   purge(css, used)       drop selectors whose class names nothing in the built JS / HTML uses; drop rules and at-rules left empty
//   splitLooks(css)        move the custom-property rules of one look ([data-look="x"], no :not) into per-look files; returns {common, looks:{x: css}}
// Only class selectors are ever judged. Element, id, attribute and pseudo selectors, @font-face, @keyframes, :root and rules with escapes are kept as they are.
'use strict';
// parse a stylesheet into top-level nodes {pre, body|null, raw}; body is the text between the braces ('' for a declaration block is possible)
function nodes(css) {
  const out = []; let i = 0; const n = css.length;
  while (i < n) {
    let j = i, depth = 0, q = null, brace = -1;
    for (; j < n; j++) {
      const c = css[j];
      if (q) { if (c === '\\') j++; else if (c === q) q = null; continue; }
      if (c === '"' || c === "'") q = c; else if (c === '/' && css[j + 1] === '*') { j = css.indexOf('*/', j + 2); if (j < 0) j = n; else j++; }
      else if (c === '{') { if (!depth) brace = j; depth++; } else if (c === '}') { depth--; if (depth === 0) { j++; break; } } else if (c === ';' && !depth) { j++; break; }
    }
    const start = i, raw = css.slice(start, j); i = j; if (!raw.trim()) continue;
    out.push(brace >= 0 ? { pre: css.slice(start, brace), body: css.slice(brace + 1, raw.endsWith('}') ? j - 1 : j), raw } : { pre: raw, body: null, raw });
  }
  return out;
}
const splitTop = (s, ch = ',') => { const r = []; let d = 0, q = null, st = 0; for (let i = 0; i < s.length; i++) { const c = s[i]; if (q) { if (c === '\\') i++; else if (c === q) q = null; continue; } if (c === '"' || c === "'") q = c; else if ('([{'.includes(c)) d++; else if (')]}'.includes(c)) d--; else if (c === ch && !d) { r.push(s.slice(st, i)); st = i + 1; } } r.push(s.slice(st)); return r; };
const classesOf = (sel) => { const s = sel.replace(/\[[^\]]*\]/g, '').replace(/"[^"]*"|'[^']*'/g, ''); return [...s.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]); };
const NEST_AT = /^@(media|supports|container|layer|scope|document)\b/;

function makeUsed(corpus) {
  const cache = new Map();
  return (c) => {
    if (cache.has(c)) return cache.get(c); let ok = corpus.includes(c);
    if (!ok) for (let k = c.indexOf('-'); k >= 0 && !ok; k = c.indexOf('-', k + 1)) { let e = k; while (c[e + 1] === '-') e++; const p = c.slice(0, e + 1); ok = ['\'', '"', '`', '${'].some((t) => corpus.includes(p + t)) || corpus.includes('"' + p) && false; if (!ok && p.length > 2) ok = new RegExp('[\'"`]' + p.replace(/[-\\^$*+?.()|[\]{}]/g, '\\$&') + '[\'"`]|' + p.replace(/[-\\^$*+?.()|[\]{}]/g, '\\$&') + '\\$\\{').test(corpus); }
    cache.set(c, ok); return ok;
  };
}
function purgeNodes(list, used) {
  const out = [];
  for (const nd of list) {
    if (nd.body == null) { out.push(nd.raw); continue; }
    const pre = nd.pre.trim();
    if (pre.startsWith('@')) {
      if (NEST_AT.test(pre)) { const inner = purgeNodes(nodes(nd.body), used); if (inner.length) out.push(pre + '{' + inner.join('') + '}'); } else out.push(nd.raw);
      continue;
    }
    if (/\\/.test(pre)) { out.push(nd.raw); continue; }
    const keep = splitTop(pre).filter((sel) => classesOf(sel).every(used));
    if (keep.length) out.push(keep.join(',') + '{' + nd.body + '}');
  }
  return out;
}
function purge(css, corpus) { const before = css.length, out = purgeNodes(nodes(css), makeUsed(corpus)).join(''); return { css: out, before, after: out.length }; }

// ---- looks
const LOOKRE = /\[data-look=["']?([a-z]+)["']?\]/g;
const looksIn = (sel) => [...new Set([...sel.matchAll(LOOKRE)].map((m) => m[1]))];
const varsOnly = (body) => splitTop(body, ';').filter((d) => d.trim()).every((d) => /^\s*--[\w-]+\s*:/.test(d));
// the one look a rule belongs to, or null: every selector names that look (never inside :not), and the block holds only custom properties
function lookOf(nd) {
  if (nd.body == null) return null; const pre = nd.pre.trim();
  if (pre.startsWith('@')) {
    if (!/^@media\b/.test(pre)) return null; const inner = nodes(nd.body).map(lookOf); if (!inner.length || inner.some((x) => !x) || new Set(inner).size !== 1) return null; return inner[0];
  }
  if (/:not\(|\\/.test(pre) || !varsOnly(nd.body)) return null;
  const sels = splitTop(pre), all = new Set(sels.flatMap(looksIn)); return all.size === 1 && sels.every((s) => looksIn(s).length === 1) ? [...all][0] : null;
}
function splitLooks(css) {
  const common = [], looks = {};
  for (const nd of nodes(css)) { const l = lookOf(nd); if (l) (looks[l] = looks[l] || []).push(nd.raw); else common.push(nd.raw); }
  return { common: common.join(''), looks: Object.fromEntries(Object.entries(looks).map(([k, v]) => [k, v.join('')])) };
}
// ---- the kit rules only some people need: the dark theme and the looks other than Precision
// Each rule gets a condition: 'almanac' | 'daylight' (every selector names that look), 'dark' (every selector asks for data-theme dark or auto), or none.
// `base` = the rules with no condition. Each extra file = the sheet from that condition's first rule to the end, without the other looks' rules. Linked right
// after `base`, it replays that tail in the original order, so the cascade is the original one (a repeated earlier rule changes nothing). A look's file
// holds the dark rules too, so at most one extra file is ever needed: the look's, or `dark` for Precision. The active one must be the last of the extras.
const OTHER_LOOKS = ['almanac', 'daylight'];
const strip = (sel) => { let s = sel, t; do { t = s; s = s.replace(/:not\((?:[^()]|\([^()]*\))*\)/g, ''); } while (s !== t); return s; };
function conditionOf(nd) {
  if (nd.body == null) return null; const pre = nd.pre.trim();
  if (pre.startsWith('@')) { if (!NEST_AT.test(pre)) return null; const inner = nodes(nd.body).map(conditionOf); return inner.length && new Set(inner).size === 1 ? inner[0] : null; }
  const sels = splitTop(pre).map(strip);
  for (const look of OTHER_LOOKS) if (sels.every((s) => new RegExp(`\\[data-look=["']?${look}["']?\\]`).test(s))) return look;
  return sels.every((s) => /\[data-theme=["']?(dark|auto)["']?\]/.test(s)) ? 'dark' : null;
}
function splitConditional(css) {
  const list = nodes(css).map((nd) => ({ raw: nd.raw, c: conditionOf(nd) })), extras = {};
  for (const name of [...OTHER_LOOKS, 'dark']) {
    const at = list.findIndex((x) => x.c === name || (name !== 'dark' && x.c === 'dark')); if (at < 0) continue;
    extras[name] = list.slice(at).filter((x) => x.c === null || x.c === name || x.c === 'dark').map((x) => x.raw).join('');
  }
  return { base: list.filter((x) => x.c === null).map((x) => x.raw).join(''), extras };
}
// Today's sheet in two: rules whose every selector names a part only the Today screen draws (banners, the board, day cards, the empty and edit states,
// the Smart Stack) move out, so app doors do not download them. Every other rule stays, in order. Checked by comparing computed styles (tools/perf/shotdiff.js).
const BOARD_ONLY = /\.(banner[\w-]*|mast|hero-c|p-top|p-greet|thr|thr-[\w-]*|now-[\w-]*|c-rings|day-[\w-]*|td-empty[\w-]*|td-ah|td-edit[\w-]*|td-gal[\w-]*|tpage|tp-[\w-]*|board[\w-]*|sstack[\w-]*)(?![\w-])/;
function splitBoard(css) {
  let base = '', board = '';
  for (const nd of nodes(css)) {
    const pre = (nd.pre || '').trim();
    if (nd.body != null && /^@(media|supports|container)/.test(pre)) { const s = splitBoard(nd.body); if (s.base) base += `${pre}{${s.base}}`; if (s.board) board += `${pre}{${s.board}}`; }
    else if (nd.body != null && !pre.startsWith('@') && splitTop(pre).every((x) => BOARD_ONLY.test(x.replace(/:not\([^()]*\)/g, '')))) board += nd.raw;
    else base += nd.raw;
  }
  return { base, board };
}
// the flat copies of the feature stylesheets in dist/assets/ (what a chunk reaches with new URL('./x.css', import.meta.url)): by file name, and by
// path ('features/grocery/laptop.css' -> 'grocery-laptop.css') where two features share a name. The page's asset map always names the hashed file
// by its full path, so code that reads window.__assets never depends on the flat name. Two paths that still give one name stop the build.
function flatNames(files) {
  const base = (f) => f.split('/').pop(), count = {}; for (const f of files) count[base(f)] = (count[base(f)] || 0) + 1;
  const out = {}, seen = new Map();
  for (const f of files) { const n = count[base(f)] > 1 ? f.replace(/^features\//, '').split('/').join('-') : base(f); if (seen.has(n)) throw new Error(`two feature CSS files give the flat name ${n}: ${seen.get(n)} and ${f}`); seen.set(n, f); out[f] = n; }
  return out;
}
module.exports = { makeUsed, nodes, purge, splitLooks, splitConditional, splitBoard, conditionOf, classesOf, splitTop, flatNames };
