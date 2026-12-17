// Run the LIVE Skin code (read only) in a sandbox, so golden tests compare against the real thing. The live files hold the two owners' personal plan:
// it is read here as test input only and never copied into the engine or into these tests (no names, no products).
import fs from 'node:fs';
import vm from 'node:vm';

export const CORE_FILE = new URL('../../../assets/skin-core.js', import.meta.url);
export const PLAN_FILE = new URL('../../../assets/skin-plan.js', import.meta.url);
export const APP_FILE = new URL('../../../apps/skin.html', import.meta.url);
export const haveLive = fs.existsSync(CORE_FILE) && fs.existsSync(APP_FILE) && fs.existsSync(PLAN_FILE);

// assets/skin-core.js attaches window.SkinCore; the Date it sees is the process's, so set process.env.TZ before calling
export function loadCore() {
  const win = {}, ctx = vm.createContext({ window: win, console, Math, JSON, Date, Object, Array, String, Number, Set, isFinite });
  vm.runInContext(fs.readFileSync(CORE_FILE, 'utf8'), ctx); return win.SkinCore;
}
export function loadPlan() {
  const win = {}, ctx = vm.createContext({ window: win, console, Math, JSON, Date, Object, Array, String, Number, Set, isFinite });
  vm.runInContext(fs.readFileSync(PLAN_FILE, 'utf8'), ctx); return win.SkinPlan;
}
// ---- pull named functions / consts out of apps/skin.html ----
const prevSig = (src, i) => { let j = i - 1; while (j >= 0 && /\s/.test(src[j])) j--; return j >= 0 ? src[j] : ';'; };
function endOfBlock(src, from, open = '{', close = '}') {
  let i = src.indexOf(open, from), depth = 0;
  for (; i < src.length; i++) {
    const c = src[i], n = src[i + 1];
    if (c === '/' && n === '/') { i = src.indexOf('\n', i); if (i < 0) break; continue; }
    if (c === '/' && n === '*') { i = src.indexOf('*/', i) + 1; continue; }
    if (c === '/' && (/[(,=:[!&|?{};]/.test(prevSig(src, i)) || /\breturn\s*$/.test(src.slice(Math.max(0, i - 8), i)))) { for (i++; i < src.length && src[i] !== '/'; i++) { if (src[i] === '\\') i++; else if (src[i] === '[') { for (i++; src[i] !== ']'; i++) if (src[i] === '\\') i++; } } continue; }
    if (c === "'" || c === '"' || c === '`') { const q = c; for (i++; i < src.length && src[i] !== q; i++) if (src[i] === '\\') i++; continue; }
    if (c === open) depth++; else if (c === close && --depth === 0) return i + 1;
  }
  throw new Error('unbalanced');
}
export function extract(src, name) {
  const re = new RegExp(`(?:^|\\n)[ \\t]*((?:async )?function ${name}\\s*\\(|const ${name}\\s*=|let ${name}\\s*=)`);
  const m = re.exec(src); if (!m) throw new Error('live source not found: ' + name);
  const start = m.index + m[0].length - m[1].length;
  if (/^(const|let)/.test(m[1])) { const open = src.indexOf('=', start), ch = src.slice(open + 1).trimStart()[0]; if (ch !== '[' && ch !== '{') return src.slice(start, src.indexOf(';', open) + 1); const b = ch === '[' ? ['[', ']'] : ['{', '}']; return src.slice(start, endOfBlock(src, open, b[0], b[1])) + ';'; }
  return src.slice(start, endOfBlock(src, start));
}
// names: functions/consts to load, in order; env: globals (stubs and the page state). Returns the sandbox: read the names off it.
export function loadApp(names, env = {}) {
  const src = fs.readFileSync(APP_FILE, 'utf8'), ctx = vm.createContext({ console, Math, JSON, Set, Date, Object, Array, String, Number, isFinite, parseFloat, parseInt, Promise, ...env });
  const code = names.map((n) => extract(src, n)).join('\n');
  vm.runInContext(code + '\n' + names.map((n) => `globalThis.${n}=${n};`).join(''), ctx); return ctx;
}
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
