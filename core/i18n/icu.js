// ICU MessageFormat, the part the app uses: {name}, {n, plural, =0 {…} one {# item} other {# items}}, {x, select, a {…} other {…}},
// {n, selectordinal, …} and {n, number}. Apostrophes follow ICU's rule: '' is one apostrophe, and a single ' only quotes when it comes
// before { } # (inside a plural) or |, so "don't" needs no escaping. Messages are parsed once and kept.
// Numbers: in English a plain {n} is written as it was given (the app's own text, unchanged); in every other language a number is written
// with the locale's digits (Arabic-Indic in ar-SA, for example), grouped from 10,000 up so a year stays "2026".

const cache = new Map();
function parse(s) {
  let i = 0;
  function msg(inPlural) {
    const out = []; let lit = '';
    const flush = () => { if (lit) { out.push(lit); lit = ''; } };
    while (i < s.length) {
      const c = s[i];
      if (c === '}') break;
      if (c === '{') { flush(); i++; out.push(arg()); continue; }
      if (c === '#' && inPlural) { flush(); out.push({ hash: true }); i++; continue; }
      if (c === "'") {
        const d = s[i + 1];
        if (d === "'") { lit += "'"; i += 2; continue; }
        if (d === '{' || d === '}' || d === '|' || (d === '#' && inPlural)) {
          i++; while (i < s.length) { if (s[i] === "'") { if (s[i + 1] === "'") { lit += "'"; i += 2; continue; } i++; break; } lit += s[i++]; }
          continue;
        }
      }
      lit += c; i++;
    }
    flush(); return out;
  }
  function word() { while (/\s/.test(s[i] || '')) i++; const st = i; while (i < s.length && !/[\s,{}]/.test(s[i])) i++; return s.slice(st, i); }
  function arg() {
    const name = word(); while (/\s/.test(s[i] || '')) i++;
    if (s[i] === '}') { i++; return { arg: name }; }
    if (s[i] !== ',') throw new SyntaxError('bad message near ' + i);
    i++; const type = word(); while (/\s/.test(s[i] || '')) i++;
    if (s[i] === '}') { i++; return { arg: name, type }; }
    if (s[i] !== ',') throw new SyntaxError('bad message near ' + i);
    i++;
    if (type === 'plural' || type === 'selectordinal' || type === 'select') {
      const opts = {}; let offset = 0;
      for (;;) {
        let sel = word();
        if (!sel) { while (/\s/.test(s[i] || '')) i++; if (s[i] === '}') { i++; break; } throw new SyntaxError('bad option near ' + i); }
        if (sel.startsWith('offset:')) { offset = +sel.slice(7); continue; }
        while (/\s/.test(s[i] || '')) i++;
        if (s[i] !== '{') throw new SyntaxError('expected { near ' + i);
        i++; opts[sel] = msg(type !== 'select'); if (s[i] !== '}') throw new SyntaxError('unclosed option'); i++;
      }
      if (!opts.other) throw new SyntaxError('an "other" option is needed');
      return { arg: name, type, opts, offset };
    }
    const st = i; let depth = 0; while (i < s.length && (s[i] !== '}' || depth)) { if (s[i] === '{') depth++; else if (s[i] === '}') depth--; i++; }
    const style = s.slice(st, i).trim(); i++; return { arg: name, type, style };
  }
  const ast = msg(false);
  if (i < s.length) throw new SyntaxError('unexpected } at ' + i);
  return ast;
}
export function compile(s) { let a = cache.get(s); if (!a) { a = parse(String(s)); cache.set(s, a); } return a; }

const NF = new Map(), PR = new Map();
const nf = (loc, o) => { const k = loc + JSON.stringify(o || {}); let f = NF.get(k); if (!f) { try { f = new Intl.NumberFormat(loc, o); } catch { f = new Intl.NumberFormat('en', o); } NF.set(k, f); } return f; };
const pr = (loc, type) => { const k = loc + type; let f = PR.get(k); if (!f) { try { f = new Intl.PluralRules(loc, { type }); } catch { f = new Intl.PluralRules('en', { type }); } PR.set(k, f); } return f; };
const english = (loc) => /^en\b/i.test(loc || 'en');
export function num(n, loc, style) {
  if (style === 'integer') return nf(loc, { maximumFractionDigits: 0 }).format(n);
  if (style === 'percent') return nf(loc, { style: 'percent' }).format(n);
  if (english(loc) && !style) return String(n);
  return nf(loc, { useGrouping: Math.abs(n) >= 10000, maximumFractionDigits: 20 }).format(n);
}

function run(ast, vars, loc, hashN) {
  let out = '';
  for (const p of ast) {
    if (typeof p === 'string') { out += p; continue; }
    if (p.hash) { out += hashN == null ? '#' : num(hashN, loc); continue; }
    const v = vars ? vars[p.arg] : undefined;
    if (!p.type) { out += v == null ? `{${p.arg}}` : typeof v === 'number' ? num(v, loc) : String(v); continue; }
    if (p.type === 'number') { out += Number.isFinite(+v) ? num(+v, loc, p.style || 'grouped') : String(v ?? ''); continue; }
    if (p.type === 'select') { const o = p.opts[String(v)] || p.opts.other; out += run(o, vars, loc, hashN); continue; }
    if (p.type === 'plural' || p.type === 'selectordinal') {
      const n = Number(v), x = n - p.offset;
      const o = p.opts['=' + n] || p.opts[pr(loc, p.type === 'plural' ? 'cardinal' : 'ordinal').select(x)] || p.opts.other;
      out += run(o, vars, loc, x); continue;
    }
    out += v == null ? '' : String(v);           // date, time and others: the caller formats them (core/region)
  }
  return out;
}
export function format(msg, vars, loc = 'en') {
  let ast; try { ast = compile(msg); } catch { return String(msg); }   // a broken message shows itself rather than nothing
  return run(ast, vars, loc, null);
}
// the argument names a message uses (the check compares them between languages)
export function argsOf(msg) {
  const names = new Set();
  const walk = (ast) => { for (const p of ast) { if (typeof p === 'string' || p.hash) continue; names.add(p.arg); if (p.opts) for (const o of Object.values(p.opts)) walk(o); } };
  walk(compile(msg)); return [...names].sort();
}
export function optionsOf(msg) {      // the plural/select options a message offers, per argument (for the check)
  const out = {};
  const walk = (ast) => { for (const p of ast) { if (p && p.opts) { out[p.arg] = Object.keys(p.opts).sort(); for (const o of Object.values(p.opts)) walk(o); } } };
  walk(compile(msg)); return out;
}
