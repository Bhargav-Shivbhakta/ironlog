// Pull the live functions out of apps/schedule.html and assets/schedcats.js (read only) and run them in a sandbox, so golden tests compare against the real code.
import fs from 'node:fs';
import vm from 'node:vm';

export const LIVE_FILE = new URL('../../../apps/schedule.html', import.meta.url);
export const CATS_FILE = new URL('../../../assets/schedcats.js', import.meta.url);
export const haveLive = fs.existsSync(LIVE_FILE) && fs.existsSync(CATS_FILE);

const prevSig = (src, i) => { let j = i - 1; while (j >= 0 && /\s/.test(src[j])) j--; return j >= 0 ? src[j] : ';'; };
function endOfBlock(src, from, open = '{', close = '}') {
  let i = src.indexOf(open, from), depth = 0;
  for (; i < src.length; i++) {
    const c = src[i], n = src[i + 1];
    if (c === '/' && n === '/') { i = src.indexOf('\n', i); if (i < 0) break; continue; }
    if (c === '/' && n === '*') { i = src.indexOf('*/', i) + 1; continue; }
    if (c === '/' && (/[(,=:[!&|?{};]/.test(prevSig(src, i)) || /\breturn\s*$/.test(src.slice(Math.max(0, i - 8), i)))) { for (i++; i < src.length && src[i] !== '/'; i++) { if (src[i] === '\\') i++; else if (src[i] === '[') { for (i++; src[i] !== ']'; i++) if (src[i] === '\\') i++; } } continue; }
    if (c === "'" || c === '"' || c === '`') { const q = c; for (i++; i < src.length && src[i] !== q; i++) if (src[i] === '\\') i++; continue; }
    if (c === open) depth++;
    else if (c === close && --depth === 0) return i + 1;
  }
  throw new Error('unbalanced');
}
export function extract(src, name) {
  const re = new RegExp(`(?:^|\\n)[ \\t]*((?:async )?function ${name}\\s*\\(|const ${name}\\s*=)`);
  const m = re.exec(src); if (!m) throw new Error('live source not found: ' + name);
  const start = m.index + m[0].length - m[1].length;
  if (m[1].startsWith('const')) {
    const open = src.indexOf('=', start), rest = src.slice(open + 1).trimStart(), ch = rest[0];
    if (rest.startsWith('function')) { const e = endOfBlock(src, src.indexOf('{', open)); return src.slice(start, e) + ';'; }
    if (ch !== '[' && ch !== '{') return src.slice(start, src.indexOf(';', open) + 1);
    const b = ch === '[' ? ['[', ']'] : ['{', '}']; const e = endOfBlock(src, open, b[0], b[1]); return src.slice(start, src.indexOf(';', e) + 1);
  }
  return src.slice(start, endOfBlock(src, start));
}
// names: functions / consts to load, in order. env: extra globals (stubs: the live code reads module state such as events, autoConfig, dayTemplates).
export function loadLive(names, env = {}, file = LIVE_FILE) {
  const src = fs.readFileSync(file, 'utf8'), ctx = vm.createContext({ console, Math, JSON, Set, Date, Object, Array, String, Number, isFinite, parseFloat, parseInt, Promise, RegExp, ...env });
  const code = names.map((n) => extract(src, n)).join('\n');
  vm.runInContext(code + '\n' + names.map((n) => `globalThis.${n}=${n};`).join(''), ctx);
  return ctx;
}
// Run the live code with module-level `let` state we can set from the test: setState({events: [...]}) rewrites the lets.
export function loadWithState(names, lets, env = {}, file = LIVE_FILE) {
  const src = fs.readFileSync(file, 'utf8'), ctx = vm.createContext({ console, Math, JSON, Set, Date, Object, Array, String, Number, isFinite, parseFloat, parseInt, Promise, RegExp, ...env });
  const code = Object.keys(lets).map((k) => `let ${k} = ${JSON.stringify(lets[k])};`).join('\n') + '\n' + names.map((n) => extract(src, n)).join('\n') +
    `\nglobalThis.__set = (o) => { ${Object.keys(lets).map((k) => `if ('${k}' in o) ${k} = o.${k};`).join(' ')} };\n` + names.map((n) => `globalThis.${n}=${n};`).join('');
  vm.runInContext(code, ctx);
  return ctx;
}
// the live category code is one IIFE on `window`
export function loadCats(storage = {}) {
  const win = {}, ctx = vm.createContext({ window: win, console, Math, JSON, Set, Object, Array, String, Number, RegExp, localStorage: { getItem: (k) => (k in storage ? storage[k] : null), setItem() {} }, document: { getElementById: () => null, addEventListener() {}, head: { appendChild() {} }, createElement: () => ({}) } });
  vm.runInContext(fs.readFileSync(CATS_FILE, 'utf8').replace(/\}\)\(window\);?\s*$/, '})(window);'), ctx);
  return win.SchedCats;
}
// a few lines of the editor's closure (const sortKey = function...) read as text and evaluated
export function grabLines(re, count = 1, file = LIVE_FILE) {
  const lines = fs.readFileSync(file, 'utf8').split('\n'), i = lines.findIndex((l) => re.test(l));
  if (i < 0) throw new Error('live source not found: ' + re);
  return lines.slice(i, i + count).join('\n');
}
