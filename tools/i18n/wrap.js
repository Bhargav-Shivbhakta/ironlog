// Moves a file's words into core/i18n t() calls (rule I-1), the same words tools/i18n/extract.js finds, with the catalogue's keys:
//   'Save'                                  -> t('budget.save', 'Save')
//   `Nothing on <b>${day}</b> yet`          -> `${t('calendar.nothing_on_day_yet', 'Nothing on <b>{day}</b> yet', { day: day })}`
//   `${n} item${n === 1 ? '' : 's'} left`   -> t('grocery.n_items_left', '{n, plural, one {{n} item left} other {{n} items left}}', { n: n })
// It never rewrites a sentence that is built from pieces (joined with + or around a call): those are listed for a person to rewrite as one message.
// A word the file also compares with (=== 'Off') is left alone, so the code's logic never depends on the language.
//   node tools/i18n/wrap.js <file>... [--write]    prints what it did (and what it left) per file
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lex, contextOf, isText, exprRole, areaOf } from './classify.js';
import { ROOT, readCatalogue, slugOf } from './extract.js';

const INLINE = new Set(['b', 'strong', 'i', 'em', 'a', 'code', 'mark', 'sub', 'sup', 'br', 'abbr', 'u', 'q', 'kbd', 'bdi']);
const ATTR_RE = /\b(aria-label|aria-description|aria-roledescription|aria-valuetext|title|placeholder|alt|data-tip|data-said|data-label|label|summary)\s*=\s*(")([^"]*)"|\b(aria-label|aria-description|title|placeholder|alt|data-tip|data-said|label)\s*=\s*(')([^']*)'/g;
const cook = (raw) => raw.replace(/\\(u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|[\s\S])/g, (m, e) => (e[0] === 'u' ? String.fromCodePoint(parseInt(e[1] === '{' ? e.slice(2, -1) : e.slice(1), 16)) : e[0] === 'x' ? String.fromCharCode(parseInt(e.slice(1), 16)) : ({ n: '\n', t: '\t', r: '\r' })[e] ?? e));
const squash = (s) => s.replace(/[ \t\r\n]+/g, ' ').trim();
const lit = (s) => "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n') + "'";

// runs of text (and label attributes) in a template's raw text with ${} markers, with their positions
function rawRuns(flat, html) {
  if (!html) return [{ start: 0, end: flat.length }];
  const out = []; let run = null, skip = 0, open = [];
  const close = () => { if (run) out.push(run); run = null; open = []; };
  const re = /<\/?[A-Za-z][^>]*>|<!--[\s\S]*?-->|[^<]+|</g; let m;
  while ((m = re.exec(flat))) {
    const tok = m[0], at = m.index;
    if (tok[0] === '<' && tok.length > 1) {
      if (tok.startsWith('<!--')) continue;
      const nm = ((/^<\/?([A-Za-z][\w-]*)/.exec(tok) || [])[1] || '').toLowerCase(), isClose = tok[1] === '/';
      if (['script', 'style', 'svg', 'template'].includes(nm)) { close(); if (!isClose && !/\/>$/.test(tok)) skip++; else if (isClose) skip = Math.max(0, skip - 1); continue; }
      if (skip) continue;
      let a; ATTR_RE.lastIndex = 0;
      while ((a = ATTR_RE.exec(tok))) { const v = a[3] ?? a[6], q = a[2] ?? a[5]; const vs = at + a.index + a[0].indexOf(q) + 1; out.push({ start: vs, end: vs + v.length, attr: true }); }
      // an inline tag joins the run, unless it closes one the run did not open (then the run ends before it)
      if (INLINE.has(nm) && !/\u0001/.test(tok) && !(isClose && !open.includes(nm))) {
        if (isClose) open.splice(open.lastIndexOf(nm), 1); else if (nm !== 'br' && !/\/>$/.test(tok)) open.push(nm);
        if (run) run.end = at + tok.length; else run = { start: at, end: at + tok.length }; continue;
      }
      close(); continue;
    }
    if (skip) continue;
    if (run) run.end = at + tok.length; else run = { start: at, end: at + tok.length };
  }
  close();
  return out;
}

// one run -> the piece to wrap ({start, end, msg, vars}) or a reason it is left for a person
function pieceOf(flat, run, roles, exprSrc, html) {
  let { start, end } = run;
  const MK = /\u0001(\d+)\u0002/g;
  // split at markers that are not a placeholder: keep the run only if exactly one piece has words
  const cuts = [start]; let m; MK.lastIndex = 0; const body = flat.slice(start, end);
  while ((m = MK.exec(body))) if (roles[+m[1]].split) { cuts.push(start + m.index, start + m.index + m[0].length); }
  cuts.push(end);
  const pieces = []; for (let i = 0; i < cuts.length; i += 2) pieces.push([cuts[i], cuts[i + 1]]);
  const text = (a, b) => cook(flat.slice(a, b).replace(/\u0001(\d+)\u0002/g, (x, i) => (roles[+i].name ? `{${roles[+i].name}}` : ' ')));
  const wordy = pieces.filter(([a, b]) => isText(squash(text(a, b))));
  if (!wordy.length) return null;
  if (wordy.length > 1) return { left: 'joined', text: squash(text(run.start, run.end)) };
  // the other pieces must be empty: "…, not ${link}." is one sentence around a link, for a person to write as one message
  if (pieces.some((pc) => pc !== wordy[0] && squash(text(pc[0], pc[1]).replace(/<[^>]*>/g, '')) !== '')) return { left: 'joined', text: squash(text(run.start, run.end)) };
  [start, end] = wordy[0];
  // trim spaces, a tag around all of it, empty tags at the edges
  const trim = () => { while (start < end && /\s/.test(flat[start])) start++; while (end > start && /\s/.test(flat[end - 1])) end--; };
  for (let k = 0; k < 6; k++) {
    trim(); const s = flat.slice(start, end);
    let x = /^<([a-z]+)\b[^>]*><\/\1>/i.exec(s); if (x) { start += x[0].length; continue; }
    x = /<([a-z]+)\b[^>]*><\/\1>$/i.exec(s); if (x) { end -= x[0].length; continue; }
    x = /^<([a-z]+)\b[^>]*>([\s\S]*)<\/\1>$/i.exec(s); if (x && !new RegExp('</?' + x[1] + '\\b', 'i').test(x[2])) { start += s.indexOf('>') + 1; end -= x[1].length + 3; continue; }
    break;
  }
  const raw = flat.slice(start, end);
  if (/^<\//.test(raw) || /<[a-z][^>]*$/i.test(raw) || (raw.match(/<[a-z]/gi) || []).length !== (raw.match(/<\/[a-z]/gi) || []).length + (raw.match(/<br\b/gi) || []).length) return { left: 'html', text: squash(text(start, end)) };
  const cooked = cook(raw);
  if (!html && /[\n\t]| {2}/.test(cooked.replace(/\u0001\d+\u0002/g, 'X'))) return { left: 'spacing', text: squash(text(start, end)) };
  // the message, its placeholders and a plural
  const vars = new Map(); let plural = null;
  let msg = cooked.replace(/\u0001(\d+)\u0002/g, (x, i) => {
    const r = roles[+i];
    if (r.plural) { if (plural) return '\u0004'; plural = { ...r, src: /^\s*\(?\s*([\w$.]+)/.exec(exprSrc[+i])[1] }; return '\u0003'; }
    let nm = r.name; while (vars.has(nm) && vars.get(nm) !== exprSrc[+i]) nm += '2'; vars.set(nm, exprSrc[+i]); return `{${nm}}`;
  });
  if (msg.includes('\u0004')) return { left: 'two plurals', text: squash(msg) };
  msg = html ? squash(msg) : msg.trim();
  if (/[{}]/.test(msg.replace(/\{[\w$]+\}|\u0003/g, ''))) return { left: 'braces', text: msg };
  const plainMsg = msg.replace('\u0003', plural ? plural.other : '');
  if (!isText(plainMsg)) return null;
  if (plural) {
    if (vars.has(plural.plural) && vars.get(plural.plural) !== plural.src) return { left: 'plural name', text: msg };
    vars.set(plural.plural, plural.src);
    msg = `{${plural.plural}, plural, one {${msg.replace('\u0003', plural.one)}} other {${msg.replace('\u0003', plural.other)}}}`;
  }
  return { start, end, msg, vars };
}

// ---------- 'Pay ' + bill.name + ' now'  ->  one message 'Pay {name} now' ----------
const OPEN = { '(': ')', '[': ']', '{': '}' }, CLOSE = { ')': '(', ']': '[', '}': '{' };
const STOP = new Set([',', ';', '=', ':', '?', '=>', '&&', '||', '??', 'return', 'case', '!', '==', '===', '!=', '!==', '<', '>', '<=', '>=', '-', '*', '/', '%', 'typeof', 'new', 'await', 'throw', '`end', '...', 'else', 'in', 'of']);
function operandBack(toks, i) {            // toks[i] is the last token of an operand: its first token's index
  let k = i, depth = 0;
  for (;;) {
    const x = toks[k]; if (!x) return k + 1;
    if (x.type === 'punct' && CLOSE[x.value]) depth++;
    else if (x.type === 'punct' && OPEN[x.value]) { if (depth === 0) return k + 1; depth--; }
    else if (depth === 0 && ((x.type === 'punct' && (STOP.has(x.value) || x.value === '+')) || (x.type === 'id' && STOP.has(x.value)))) return k + 1;
    if (depth === 0 && k < i && (x.type === 'str' || x.type === 'tpl' || x.type === 'num') && toks[k + 1] && !(toks[k + 1].type === 'punct' && (toks[k + 1].value === '.' || toks[k + 1].value === '?.' || toks[k + 1].value === '['))) return k + 1;
    k--;
  }
}
function operandFwd(toks, i) {             // toks[i] is the first token of an operand: its last token's index
  let k = i, depth = 0;
  for (;;) {
    const x = toks[k]; if (!x) return k - 1;
    if (x.type === 'punct' && OPEN[x.value]) depth++;
    else if (x.type === 'punct' && CLOSE[x.value]) { if (depth === 0) return k - 1; depth--; }
    else if (depth === 0 && k > i && ((x.type === 'punct' && (STOP.has(x.value) || x.value === '+')) || (x.type === 'id' && STOP.has(x.value)))) return k - 1;
    if (depth === 0 && k > i && (x.type === 'str' || x.type === 'tpl' || x.type === 'num' || x.type === 'id') && toks[k - 1] && toks[k - 1].type !== 'punct') return k - 1;
    k++;
  }
}
export function concatChain(toks, k, src) {
  if ((toks[k - 1] || {}).value !== '+' && (toks[k + 1] || {}).value !== '+') return null;
  let a = k, b = k;
  while ((toks[a - 1] || {}).value === '+') { const s0 = operandBack(toks, a - 2); if (s0 > a - 2) return null; a = s0; }
  while ((toks[b + 1] || {}).value === '+') { const e0 = operandFwd(toks, b + 2); if (e0 < b + 2) return null; b = e0; }
  // the operands between a and b, split at the top-level +
  const ops = []; let st = a, depth = 0;
  for (let i = a; i <= b; i++) { const x = toks[i]; if (x.type === 'punct' && OPEN[x.value]) depth++; else if (x.type === 'punct' && CLOSE[x.value]) depth--; else if (depth === 0 && x.value === '+' && x.type === 'punct') { ops.push([st, i - 1]); st = i + 1; } }
  ops.push([st, b]);
  return { a, b, start: toks[a].start, end: toks[b].end, ops: ops.map(([p, q]) => ({ one: p === q ? toks[p] : null, src: src.slice(toks[p].start, toks[q].end) })) };
}

// xs.join(', ') -> the language's list (core/i18n list())
const JOIN = /^([\s\S]+)\.join\(\s*(['"]), \2\s*\)$/;
export function wrapSource(src, { area, cat, keyFor, fn = 't', state = { list: false } }) {
  const toks = lex(src), lines = src.split('\n'), edits = [], left = [], used = [], doneTok = new Set();
  const compared = new Set();
  for (let k = 0; k < toks.length; k++) { const x = toks[k]; if (x.type === 'str' && contextOf(toks, k, '').skip === 'compare') compared.add(squash(x.value)); }
  const call = (msg, vars) => { const key = keyFor(msg); used.push([key, msg]); const v = [...vars].map(([n, e]) => (n === e.trim() ? n : `${/^[A-Za-z_$][\w$]*$/.test(n) ? n : lit(n)}: ${e.trim()}`)); return `${fn}(${lit(key)}, ${lit(msg)}${v.length ? `, { ${v.join(', ')} }` : ''})`; };
  for (let k = 0; k < toks.length; k++) {
    const x = toks[k];
    if (x.type !== 'str' && x.type !== 'tpl') continue;
    if (x.inTpl != null || doneTok.has(k)) continue;                 // inside a template's ${…}: done when that template is rebuilt (below)
    const ln = lines[x.line - 1] || '', ctx = contextOf(toks, k, ln);
    if (ctx.skip && x.type === 'tpl') { const ex = x.exprs.map((e) => sub(e.src, x.line)); if (ex.some((e, i) => e !== x.exprs[i].src)) edits.push([x.start, x.end, '`' + x.raws.map((q, i) => q + (i < ex.length ? '${' + ex[i] + '}' : '')).join('') + '`']); continue; }
    if (ctx.skip) continue;
    if (x.type === 'str' && (toks[k - 1] || {}).value === '(' && /^(t|tt)$/.test((toks[k - 2] || {}).value) && (toks[k + 1] || {}).value === ',') { k += 2; continue; }   // already t('key', …)
    if (x.type === 'str' && (toks[k - 3] || {}).value === '(' && /^(t|tt)$/.test((toks[k - 4] || {}).value)) continue;
    const plus = (toks[k - 1] || {}).value === '+' || (toks[k + 1] || {}).value === '+';
    const tagged = x.type === 'tpl' && (toks[k - 1] || {}).type === 'id' && !['return', 'case', 'typeof', 'in', 'of', 'yield', 'await', 'else'].includes(toks[k - 1].value);
    if (tagged) continue;
    if (x.type === 'str') {
      const v = x.value;
      if (/<[a-z][^>]*>/i.test(v)) {      // HTML in a plain string: make it a template so the words can be wrapped
        const flat = x.raw.replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
        const out = rewriteTpl(flat, [], [], true);
        if (out.changed) edits.push([x.start, x.end, '`' + out.text + '`']);
        continue;
      }
      const msg = squash(v);
      if (!isText(msg) || compared.has(msg)) continue;
      if (plus) { const r = foldChain(k); if (r) continue; left.push([x.line, 'joined', msg]); continue; }
      if (msg !== v) { left.push([x.line, 'spacing', msg]); continue; }
      if (/[{}]/.test(msg.replace(/\{[\w$]+\}/g, '')) || /'(?=[{}])/.test(msg)) { left.push([x.line, 'braces', msg]); continue; }
      edits.push([x.start, x.end, call(msg, new Map())]);
      continue;
    }
    // a template: its runs, then its expressions (wrapped on their own)
    const roles = x.exprs.map((e) => (JOIN.test(e.src.trim()) ? { name: 'list' } : exprRole(e.src))), exSrc = x.exprs.map((e) => { const j = JOIN.exec(e.src.trim()); if (j) { state.list = true; return `tList(${sub(j[1], x.line)})`; } return sub(e.src, x.line); });
    const flat = x.raws.map((q, i) => q + (i < x.exprs.length ? `\u0001${i}\u0002` : '')).join('');
    const html = /<[a-z!/][^>]*>/i.test(flat);
    const out = rewriteTpl(flat, roles, exSrc, html, x.line);
    if (!out.whole && !out.changed && exSrc.some((e, i) => e !== x.exprs[i].src)) { edits.push([x.start, x.end, '`' + x.raws.map((q, i) => q + (i < exSrc.length ? '${' + exSrc[i] + '}' : '')).join('') + '`']); continue; }
    // a template that is all one message (no HTML) becomes the call itself
    if (out.whole && !html) { edits.push([x.start, x.end, out.whole]); continue; }
    if (out.changed) edits.push([x.start, x.end, '`' + out.text + '`']);
  }
  // a chain of strings and values joined with +: one message, if every value can be a placeholder
  function foldChain(k) {
    const c = concatChain(toks, k, src); if (!c) return false;
    const vars = new Map(); let msg = '', plural = null, words = false;
    for (const op of c.ops) {
      if (op.one && op.one.type === 'str') { if (/<[a-z/][^>]*>/i.test(op.one.value)) return false; msg += op.one.value; if (isText(squash(op.one.value))) words = true; continue; }
      if (op.one && op.one.type === 'tpl') return false;
      let e = op.src.trim(); const bare = e.replace(/^\((.*)\)$/s, '$1');
      const j = JOIN.exec(e);
      if (j) { state.list = true; e = `tList(${sub(j[1], toks[k].line)})`; let nm = 'list'; while (vars.has(nm) && vars.get(nm) !== e) nm += '2'; vars.set(nm, e); msg += `{${nm}}`; continue; }
      const r = exprRole(bare);
      if (r.plural) { if (plural) return false; plural = { ...r, src: /^\s*\(?\s*([\w$.]+)/.exec(bare)[1] }; msg += '\u0003'; continue; }
      if (r.split) return false;
      if (/['"`]/.test(e) && !/^\w+\(\s*['"][\w-]+['"]/.test(e)) e = sub(e, toks[k].line);      // words inside a value: wrapped on their own
      let nm = r.name; while (vars.has(nm) && vars.get(nm) !== e) nm += '2'; vars.set(nm, e); msg += `{${nm}}`;
    }
    if (!words || c.ops.length > 10) return false;
    if (/[\n\t]/.test(msg) || /[{}]/.test(msg.replace(/\{[\w$]+\}/g, ''))) return false;
    const lead = /^\s*/.exec(msg)[0], trail = /\s*$/.exec(msg)[0]; msg = msg.trim();
    if (lead || trail) return false;               // ' · ' + x: a separator around a value belongs to the screen, not a sentence
    if (plural) { if (vars.has(plural.plural) && vars.get(plural.plural) !== plural.src) return false; vars.set(plural.plural, plural.src); msg = `{${plural.plural}, plural, one {${msg.replace('\u0003', plural.one)}} other {${msg.replace('\u0003', plural.other)}}}`; }
    if (compared.has(msg)) return false;
    edits.push([c.start, c.end, call(msg, vars)]);
    for (let i = c.a; i <= c.b; i++) doneTok.add(i);
    return true;
  }
  // an expression inside ${…}: wrapped on its own (its words, its own templates)
  function sub(code, line) { const r = wrapSource(code, { area, cat, keyFor, fn, state }); for (const l of r.left) left.push([line + l[0] - 1, l[1], l[2]]); used.push(...r.used); return r.text; }
  function rewriteTpl(flat, roles, exprSrc, html, line) {
    const runs = rawRuns(flat, html); const reps = [];
    for (const r of runs) {
      const p = pieceOf(flat, r, roles, exprSrc, html || r.attr);
      if (!p) continue;
      if (p.left) { left.push([line, p.left, p.text]); continue; }
      if (compared.has(p.msg)) continue;
      reps.push([p.start, p.end, call(p.msg, p.vars)]);
    }
    if (!reps.length) return { changed: false };
    if (!html && reps.length === 1 && flat.slice(0, reps[0][0]).trim() === '' && flat.slice(reps[0][1]).trim() === '' && flat.slice(0, reps[0][0]) === '' && flat.slice(reps[0][1]) === '') return { whole: reps[0][2] };
    let s = flat; for (const [a, b, c] of reps.sort((p, q) => q[0] - p[0])) s = s.slice(0, a) + '${' + c + '}' + s.slice(b);
    s = s.replace(/\u0001(\d+)\u0002/g, (m, i) => '${' + exprSrc[+i] + '}');
    return { changed: true, text: s };
  }
  // apply from the end (edits never overlap: words inside a template come with the template's own edit)
  edits.sort((a, b) => b[0] - a[0]);
  let out = src;
  for (const [a, b, c] of edits) out = out.slice(0, a) + c + out.slice(b);
  return { text: out, applied: used.length, left, used };
}

export function wrapFile(file, { write = false, cat = null } = {}) {
  const abs = path.join(ROOT, file), src = fs.readFileSync(abs, 'utf8'), area = areaOf(file);
  const en = cat || readCatalogue('en'), mine = en[area] || {}, byMsg = new Map(Object.entries(mine).map(([k, v]) => [v, k]));
  const taken = new Set(Object.keys(mine));
  const keyFor = (msg) => { if (byMsg.has(msg)) return byMsg.get(msg); let k = `${area}.${slugOf(msg)}`; let n = 2; while (taken.has(k)) k = `${area}.${slugOf(msg)}_${n++}`; taken.add(k); byMsg.set(msg, k); mine[k] = msg; return k; };
  const ids = new Set(lex(src).filter((x) => x.type === 'id').map((x) => x.value));
  const hasImport = /import\s*\{[^}]*\bt\b[^}]*\}\s*from\s*['"][./]*core\/i18n\/i18n\.js['"]/.test(src) || /from\s*['"][^'"]*core\/i18n\/i18n\.js['"]/.test(src);
  const fn = hasImport ? (/import\s*\{[^}]*\bt as tt\b/.test(src) ? 'tt' : 't') : ids.has('t') ? 'tt' : 't';
  if (fn === 'tt' && ids.has('tt') && !hasImport) return { file, applied: 0, left: [[0, 'name', 'the file already uses t and tt']], used: [] };
  const state = { list: false };
  if (ids.has('tList')) return { file, applied: 0, left: [[0, 'name', 'the file already uses tList']], used: [] };
  const r = wrapSource(src, { area, cat: mine, keyFor, fn, state });
  let text = r.text;
  if (state.list && hasImport && !/\blist as tList\b/.test(text)) text = text.replace(/import\s*\{([^}]*)\}\s*from\s*(['"][^'"]*core\/i18n\/i18n\.js['"])/, (m, names, from) => `import {${names.replace(/\s*$/, '')}, list as tList } from ${from}`);
  if (r.applied && !hasImport) {
    const rel = path.relative(path.dirname(abs), path.join(ROOT, 'core/i18n/i18n.js')).replace(/\\/g, '/');
    const spec = rel.startsWith('.') ? rel : './' + rel, imp = `import { t${fn === 'tt' ? ' as tt' : ''}${state.list ? ', list as tList' : ''} } from '${spec}';\n`;
    const im = [...text.matchAll(/^import[^;]*?from\s*['"][^'"]+['"];?[ \t]*(\/\/[^\n]*)?\n/gms)];
    const at = im.length ? im[im.length - 1].index + im[im.length - 1][0].length : (/^(\/\/[^\n]*\n)+/.exec(text) || [''])[0].length;
    text = text.slice(0, at) + imp + text.slice(at);
  }
  if (write && text !== src) fs.writeFileSync(abs, text);
  return { file, applied: r.applied, left: r.left, used: r.used, changed: text !== src };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const files = process.argv.slice(2).filter((a) => !a.startsWith('--')), write = process.argv.includes('--write'), cat = readCatalogue('en');
  let a = 0, l = 0;
  for (const f of files) {
    const r = wrapFile(f, { write, cat }); a += r.applied; l += r.left.length;
    console.log(`${String(r.applied).padStart(4)} wrapped  ${String(r.left.length).padStart(3)} left  ${f}`);
    if (process.argv.includes('--left')) for (const [ln, why, txt] of r.left) console.log(`        ${f}:${ln} ${why}: ${JSON.stringify(txt).slice(0, 110)}`);
  }
  console.log(`total: ${a} wrapped, ${l} left for a person`);
}
