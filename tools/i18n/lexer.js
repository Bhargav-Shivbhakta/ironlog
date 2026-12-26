// A small JavaScript lexer for the string tools (tools/i18n/extract.js, tools/check/i18n-strings.js). No dependencies, so it runs in CI as is.
// It finds every string and template literal with enough context to tell code words (ids, classes, events) from words people read.
// Tokens: { type: 'str'|'tpl'|'id'|'num'|'punct'|'regex', value, start, end, line }. A template has `quasis` (the text pieces, cooked)
// and `exprs` ([{ src, start, end }]) between them. Strings inside a template's ${…} are tokens too, with `inTpl` set to the template's index.

const PUNCT_BEFORE_REGEX = new Set(['(', ',', '=', ':', '[', '!', '&', '|', '?', '{', '}', ';', '+', '-', '*', '%', '<', '>', '~', '^', '=>', '&&', '||', '??', '==', '===', '!=', '!==', '+=', '-=', '...']);
const KW_BEFORE_REGEX = new Set(['return', 'typeof', 'case', 'in', 'of', 'new', 'delete', 'void', 'throw', 'else', 'yield', 'await', 'do']);
const ESC = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', 0: '\0' };

function cook(raw) {
  return raw.replace(/\\(u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|\r\n|[\s\S])/g, (m, e) => {
    if (e[0] === 'u') return String.fromCodePoint(parseInt(e[1] === '{' ? e.slice(2, -1) : e.slice(1), 16));
    if (e[0] === 'x') return String.fromCharCode(parseInt(e.slice(1), 16));
    if (e === '\n' || e === '\r\n') return '';
    return ESC[e] ?? e;
  });
}

export function lex(src) {
  const toks = [];
  let i = 0, line = 1;
  const n = src.length;
  const tplStack = [];                    // open templates: { tok, depth } (depth = open braces inside the current ${…})
  const lastSig = () => toks[toks.length - 1];
  const regexOk = () => {
    const p = lastSig();
    if (!p) return true;
    if (p.type === 'punct') return PUNCT_BEFORE_REGEX.has(p.value) || (p.value === ')' ? false : !['}', ']'].includes(p.value));
    if (p.type === 'id') return KW_BEFORE_REGEX.has(p.value);
    return false;
  };
  function readTemplateChunk(tok) {         // from just after ` or }, up to ` or ${
    let raw = '';
    while (i < n) {
      const c = src[i];
      if (c === '\\') { raw += c + src[i + 1]; if (src[i + 1] === '\n') line++; i += 2; continue; }
      if (c === '`') { i++; tok.quasis.push(cook(raw)); tok.raws.push(raw); tok.end = i; return 'end'; }
      if (c === '$' && src[i + 1] === '{') { i += 2; tok.quasis.push(cook(raw)); tok.raws.push(raw); tok.exprs.push({ start: i, end: -1, src: '' }); return 'expr'; }
      if (c === '\n') line++;
      raw += c; i++;
    }
    tok.quasis.push(cook(raw)); tok.raws.push(raw); tok.end = n; return 'end';
  }
  function closeTemplate(tok) { tok.value = tok.quasis.join('\u0000'); toks.push(tok); }
  while (i < n) {
    const c = src[i];
    if (c === '\n') { line++; i++; continue; }
    if (c === ' ' || c === '\t' || c === '\r' || c === '\uFEFF') { i++; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); const stop = e < 0 ? n : e + 2; for (let k = i; k < stop; k++) if (src[k] === '\n') line++; i = stop; continue; }
    if (c === '#' && i === 0 && src[1] === '!') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '"' || c === "'") {
      const start = i, l0 = line; let raw = ''; i++;
      while (i < n && src[i] !== c) { if (src[i] === '\\') { raw += src[i] + src[i + 1]; if (src[i + 1] === '\n') line++; i += 2; continue; } if (src[i] === '\n') break; raw += src[i]; i++; }
      i++;
      toks.push({ type: 'str', value: cook(raw), raw, quote: c, start, end: i, line: l0, inTpl: tplStack.length ? tplStack[tplStack.length - 1].tok.idx : undefined });
      continue;
    }
    if (c === '`') {
      const tok = { type: 'tpl', quasis: [], raws: [], exprs: [], start: i, end: -1, line, idx: -1, inTpl: tplStack.length ? tplStack[tplStack.length - 1].tok.idx : undefined };
      tok.idx = toks.length; toks.push(null);  // reserve the slot so nested tokens can point at it
      i++;
      const r = readTemplateChunk(tok);
      if (r === 'end') { tok.value = tok.quasis.join('\u0000'); toks[tok.idx] = tok; }
      else tplStack.push({ tok, depth: 0 });
      continue;
    }
    if (tplStack.length && (c === '{' || c === '}')) {
      const top = tplStack[tplStack.length - 1];
      if (c === '{') { top.depth++; toks.push({ type: 'punct', value: '{', start: i, end: i + 1, line }); i++; continue; }
      if (top.depth > 0) { top.depth--; toks.push({ type: 'punct', value: '}', start: i, end: i + 1, line }); i++; continue; }
      // end of a ${…}
      const ex = top.tok.exprs[top.tok.exprs.length - 1]; ex.end = i; ex.src = src.slice(ex.start, i); i++;
      const r = readTemplateChunk(top.tok);
      if (r === 'end') { tplStack.pop(); top.tok.value = top.tok.quasis.join('\u0000'); toks[top.tok.idx] = top.tok; toks.push({ type: 'punct', value: '`end', start: i - 1, end: i, line }); }
      continue;
    }
    if (c === '/' && regexOk()) {
      const start = i; i++; let inClass = false;
      while (i < n) { const d = src[i]; if (d === '\\') { i += 2; continue; } if (d === '\n') break; if (d === '[') inClass = true; else if (d === ']') inClass = false; else if (d === '/' && !inClass) break; i++; }
      i++; while (i < n && /[a-z]/i.test(src[i])) i++;
      toks.push({ type: 'regex', value: src.slice(start, i), start, end: i, line });
      continue;
    }
    if (/[A-Za-z_$\u00c0-\uffff]/.test(c)) { const start = i; while (i < n && /[\w$\u00c0-\uffff]/.test(src[i])) i++; toks.push({ type: 'id', value: src.slice(start, i), start, end: i, line }); continue; }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1]))) { const start = i; while (i < n && /[\w.]/.test(src[i])) i++; toks.push({ type: 'num', value: src.slice(start, i), start, end: i, line }); continue; }
    const three = src.slice(i, i + 3), two = src.slice(i, i + 2);
    const p = ['===', '!==', '...', '**=', '>>>', '??='].includes(three) ? three : ['=>', '==', '!=', '&&', '||', '??', '+=', '-=', '<=', '>=', '?.', '++', '--', '*=', '/=', '**', '<<', '>>'].includes(two) ? two : c;
    toks.push({ type: 'punct', value: p, start: i, end: i + p.length, line }); i += p.length;
  }
  for (const t of tplStack) { t.tok.value = t.tok.quasis.join('\u0000'); toks[t.tok.idx] = t.tok; }
  for (let k = 0; k < toks.length; k++) if (!toks[k]) toks[k] = { type: 'punct', value: '', start: 0, end: 0, line: 0 };
  return toks;
}
