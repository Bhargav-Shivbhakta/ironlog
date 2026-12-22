// CSS helpers for the landing sections (site/landing): parse a stylesheet into blocks, scope every selector under a section's root,
// rename keyframes per family. Pure functions, no dependencies; used by tools/landing/split.mjs and its tests.

// css -> [{type:'rule', sel, body} | {type:'media', prelude, blocks} | {type:'raw', text}]   (comments are dropped; @keyframes and
// @font-face stay raw text; @media/@supports/@container nest)
export function parse(css) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  let i = 0;
  const n = css.length;
  function block(end) {
    const out = [];
    while (i < n) {
      while (i < n && /\s/.test(css[i])) i++;
      if (i >= n) break;
      if (css[i] === '}') { i++; if (end) return out; continue; }
      // prelude up to { or ;
      let s = i, depth = 0, q = null;
      while (i < n) {
        const c = css[i];
        if (q) { if (c === '\\') i++; else if (c === q) q = null; }
        else if (c === '"' || c === "'") q = c;
        else if (c === '(' || c === '[') depth++;
        else if (c === ')' || c === ']') depth--;
        else if (depth === 0 && (c === '{' || c === ';')) break;
        i++;
      }
      const prelude = css.slice(s, i).trim();
      if (css[i] === ';') { i++; out.push({ type: 'raw', text: prelude + ';' }); continue; }
      i++; // {
      if (/^@(media|supports|container|layer)\b/.test(prelude)) { out.push({ type: 'media', prelude, blocks: block(true) }); continue; }
      // a body: read to the matching }
      let b = i; depth = 1; q = null;
      while (i < n && depth) {
        const c = css[i];
        if (q) { if (c === '\\') i++; else if (c === q) q = null; }
        else if (c === '"' || c === "'") q = c;
        else if (c === '{') depth++;
        else if (c === '}') depth--;
        i++;
      }
      const body = css.slice(b, i - 1).trim();
      if (prelude.startsWith('@')) out.push({ type: 'raw', text: `${prelude}{${body}}`, at: prelude });
      else out.push({ type: 'rule', sel: prelude, body });
    }
    return out;
  }
  return block(false);
}

// split on top-level commas (not inside () or [])
export function splitList(s) {
  const out = []; let depth = 0, cur = '', q = null;
  for (let k = 0; k < s.length; k++) {
    const c = s[k];
    if (q) { cur += c; if (c === q) q = null; continue; }
    if (c === '"' || c === "'") { q = c; cur += c; continue; }
    if (c === '(' || c === '[') depth++;
    if (c === ')' || c === ']') depth--;
    if (c === ',' && depth === 0) { out.push(cur.trim()); cur = ''; continue; }
    cur += c;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

// a selector -> [compound, combinator, compound, ...] (combinators: ' ', '>', '+', '~')
export function compounds(sel) {
  const parts = []; let cur = '', depth = 0, q = null;
  const push = () => { if (cur) parts.push(cur); cur = ''; };
  for (let k = 0; k < sel.length; k++) {
    const c = sel[k];
    if (q) { cur += c; if (c === q) q = null; continue; }
    if (c === '"' || c === "'") { q = c; cur += c; continue; }
    if (c === '(' || c === '[') depth++;
    if (c === ')' || c === ']') depth--;
    if (depth === 0 && /[\s>+~]/.test(c)) {
      // read the whole combinator
      let comb = c === ' ' || c === '\n' || c === '\t' ? ' ' : c; let k2 = k + 1;
      while (k2 < sel.length && /[\s>+~]/.test(sel[k2])) { if (sel[k2] !== ' ' && sel[k2] !== '\n') comb = sel[k2]; k2++; }
      push(); if (parts.length) parts.push(comb.trim() || ' '); k = k2 - 1; continue;
    }
    cur += c;
  }
  push();
  return parts;
}

// the simple-selector pieces of one compound: "html.js:not(.rm)" -> ['html', '.js', ':not(.rm)']
export function pieces(comp) {
  const out = []; let cur = '', depth = 0;
  for (let k = 0; k < comp.length; k++) {
    const c = comp[k];
    if (depth === 0 && (c === '.' || c === '[' || c === '#' || (c === ':' && comp[k - 1] !== ':')) && cur) { out.push(cur); cur = ''; }
    if (c === '(' || c === '[') depth++;
    if (c === ')' || c === ']') depth--;
    cur += c;
  }
  if (cur) out.push(cur);
  return out;
}

/* Scope one selector under `scope` (e.g. ".lp-c2" or ".ls-c2-hero").
   opts.doc:   pieces that stay on <html> (".js", ".rm", ":not(.js)", ":not(.rm)")
   opts.state: { piece: replacement } pieces that move onto the scope root (".cine" -> ".is-cine", '[data-nav="dark"]' -> itself)
   opts.ids:   { oldId: newId }
   :root, html and body become the scope root itself. */
export function scopeSelector(sel, scope, opts = {}) {
  const doc = new Set(opts.doc || ['.js', '.rm', ':not(.js)', ':not(.rm)']);
  const state = opts.state || {};
  const ids = opts.ids || {};
  sel = sel.replace(/#([A-Za-z][\w-]*)/g, (m, id) => (ids[id] ? '#' + ids[id] : m));
  const parts = compounds(sel);
  const first = parts[0];
  const ps = pieces(first);
  const isDocRoot = (p) => p === 'html' || p === ':root' || p === 'body';
  const docLike = ps.every((p) => isDocRoot(p) || doc.has(p) || p in state || /^:not\(\[data-nav\]\)$/.test(p));
  if (!docLike) return `${scope} ${sel}`;
  const onHtml = ps.filter((p) => doc.has(p));
  const onScope = ps.filter((p) => p in state).map((p) => state[p]);
  const rest = parts.slice(2).join('').trim() ? parts.slice(1) : [];
  const comb = rest.length ? rest[0] : null;
  const head = (onHtml.length ? 'html' + onHtml.join('') + ' ' : '') + scope + onScope.join('');
  if (!rest.length) return head;
  return head + (comb === ' ' ? ' ' : ` ${comb} `) + joinParts(rest.slice(1));
}
function joinParts(parts) { return parts.map((p) => (p === ' ' ? ' ' : /^[>+~]$/.test(p) ? ` ${p} ` : p)).join(''); }

// the first "real" simple selector of a selector, after document-level pieces: ".tile .sch" -> ".tile"; "html.cine .scene" -> ".scene"
export function subjectKey(sel, opts = {}) {
  const doc = new Set(opts.doc || ['.js', '.rm', ':not(.js)', ':not(.rm)']); const state = opts.state || {};
  const parts = compounds(sel).filter((p) => !/^[\s>+~]$/.test(p));
  for (const comp of parts) {
    const ps = pieces(comp).filter((p) => !(p === 'html' || p === ':root' || p === 'body' || doc.has(p) || p in state || p === ':not([data-nav])'));
    if (ps.length) return ps[0].replace(/^(\.[\w-]+).*$/, '$1');
  }
  return ':root';
}

export function renameKeyframes(text, prefix, names) {
  // @keyframes name -> @keyframes prefix-name, and every animation / animation-name value that names one
  let t = text.replace(/@keyframes\s+([\w-]+)/g, (m, nm) => (names.has(nm) ? `@keyframes ${prefix}${nm}` : m));
  t = t.replace(/(animation(?:-name)?\s*:)([^;}]*)/g, (m, k, v) => k + v.replace(/(^|[\s,])([\w-]+)(?=$|[\s,!])/g, (mm, a, w) => (names.has(w) ? a + prefix + w : mm)));
  return t;
}

export function serialize(blocks, indent = '') {
  return blocks.map((b) => {
    if (b.type === 'rule') return `${indent}${b.sel}{${b.body}}`;
    if (b.type === 'media') return `${indent}${b.prelude}{\n${serialize(b.blocks, indent + '  ')}\n${indent}}`;
    return indent + b.text;
  }).join('\n');
}
