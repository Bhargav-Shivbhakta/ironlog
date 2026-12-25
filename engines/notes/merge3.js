// Two people editing one note at once (gap 8, 2026-12-24): a three-way merge of the note's text by blocks (each line, heading, list, table),
// instead of "the later save wins". base = the text both started from, mine = what I saved, theirs = what is on the server now.
// A block only one side changed takes that side; both sides changing the same block keeps theirs and puts mine right after it, so nothing
// typed is lost. Pure, no DOM.
const VOID = /^(br|hr|img|input|meta|link)$/i;
// the top-level blocks of a note's HTML: whole elements, and runs of text between them
export function blocks(html) {
  const s = String(html || ''), out = []; let i = 0, depth = 0, start = 0;
  const re = /<\/?([a-zA-Z][\w-]*)\b[^>]*?(\/?)>/g; let m;
  while ((m = re.exec(s))) {
    const close = m[0][1] === '/', self = m[2] === '/' || VOID.test(m[1]);
    if (depth === 0 && m.index > i && s.slice(i, m.index).trim()) out.push(s.slice(i, m.index));
    if (depth === 0 && !close) start = m.index;
    if (self) { if (depth === 0) { out.push(s.slice(m.index, re.lastIndex)); i = re.lastIndex; } continue; }
    if (close) { depth = Math.max(0, depth - 1); if (depth === 0) { out.push(s.slice(start, re.lastIndex)); i = re.lastIndex; } }
    else depth++;
  }
  if (depth > 0) out.push(s.slice(start)); else if (s.slice(i).trim()) out.push(s.slice(i));
  return out;
}
// longest common subsequence pairs [ai, bi] of two arrays
function lcs(a, b) {
  const n = a.length, m = b.length, t = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const out = []; let i = 0, j = 0; while (i < n && j < m) { if (a[i] === b[j]) { out.push([i, j]); i++; j++; } else if (t[i + 1][j] >= t[i][j + 1]) i++; else j++; }
  return out;
}
// diff3 on block arrays: [{ok:[...]} | {mine:[...], theirs:[...], base:[...]}]
function diff3(o, a, b) {
  const ma = new Map(lcs(o, a)), mb = new Map(lcs(o, b)), out = []; let io = 0, ia = 0, ib = 0;
  const stable = (k) => ma.has(k) && mb.has(k);
  while (io <= o.length) {
    let k = io; while (k < o.length && !stable(k)) k++;            // the next base block both sides kept
    const ea = k < o.length ? ma.get(k) : a.length, eb = k < o.length ? mb.get(k) : b.length;
    const oc = o.slice(io, k), ac = a.slice(ia, ea), bc = b.slice(ib, eb);
    if (oc.length || ac.length || bc.length) out.push({ base: oc, mine: ac, theirs: bc });
    if (k >= o.length) break;
    out.push({ ok: [o[k]] }); io = k + 1; ia = ea + 1; ib = eb + 1;
  }
  return out;
}
const same = (x, y) => x.length === y.length && x.every((v, i) => v === y[i]);
// -> {html, conflicts}: conflicts counts the places both changed (mine kept right after theirs)
export function merge3(base, mine, theirs) {
  if (mine === theirs || theirs === base) return { html: mine, conflicts: 0 };
  if (mine === base) return { html: theirs, conflicts: 0 };
  const o = blocks(base), a = blocks(mine), b = blocks(theirs); let conflicts = 0; const out = [];
  for (const h of diff3(o, a, b)) {
    if (h.ok) { out.push(...h.ok); continue; }
    if (same(h.mine, h.base)) out.push(...h.theirs);
    else if (same(h.theirs, h.base) || same(h.mine, h.theirs)) out.push(...h.mine);
    else if (h.base.length === h.mine.length && h.base.length === h.theirs.length) {         // the same lines on both sides, each changed in its own places: line by line
      h.base.forEach((x, i) => { const m = h.mine[i], t = h.theirs[i]; if (m === x) out.push(t); else if (t === x || t === m) out.push(m); else { conflicts++; out.push(t, m); } }); }
    else { conflicts++; out.push(...h.theirs, ...h.mine.filter((x) => !h.theirs.includes(x))); }
  }
  return { html: out.join(''), conflicts };
}
