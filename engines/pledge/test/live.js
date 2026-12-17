// Pull live functions out of apps/pledge.html (read only) and run them in a sandbox, so golden tests compare against the real code.
// Same extractor as engines/chores/test/live.js (copied, so Pledge does not depend on another app's test folder).
import fs from 'node:fs';
import vm from 'node:vm';

export const LIVE_FILE = new URL('../../../apps/pledge.html', import.meta.url);
export const haveLive = fs.existsSync(LIVE_FILE);
const prevSig = (src, i) => { let j = i - 1; while (j >= 0 && /\s/.test(src[j])) j--; return j >= 0 ? src[j] : ';'; };
function endOfBlock(src, from, open = '{', close = '}') {
  let i = src.indexOf(open, from), depth = 0;
  for (; i < src.length; i++) {
    const c = src[i], n = src[i + 1];
    if (c === '/' && n === '/') { i = src.indexOf('\n', i); if (i < 0) break; continue; }
    if (c === '/' && n === '*') { i = src.indexOf('*/', i) + 1; continue; }
    if (c === '/' && (/[(,=:[!&|?{};]/.test(prevSig(src, i)) || /\breturn\s*$/.test(src.slice(Math.max(0, i - 8), i)))) { for (i++; i < src.length && src[i] !== '/'; i++) { if (src[i] === '\\') i++; else if (src[i] === '[') { for (i++; i < src.length && src[i] !== ']'; i++) if (src[i] === '\\') i++; } } continue; }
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
    const open = src.indexOf('=', start), ch = src.slice(open + 1).trimStart()[0];
    if (ch !== '[' && ch !== '{') return src.slice(start, src.indexOf(';', open) + 1);
    const b = ch === '[' ? ['[', ']'] : ['{', '}'], e = endOfBlock(src, open, b[0], b[1]); return src.slice(start, src.indexOf(';', e) + 1);
  }
  return src.slice(start, endOfBlock(src, start));
}
// names: functions/consts to load, in order. env: extra globals (stubs).
export function loadLive(names, env = {}, file = LIVE_FILE) {
  const src = fs.readFileSync(file, 'utf8'), ctx = vm.createContext({ console, Math, JSON, Set, Date, Object, Array, String, Number, isFinite, parseFloat, parseInt, Promise, ...env });
  const code = names.map((n) => extract(src, n)).join('\n');
  vm.runInContext(code + '\n;' + names.map((n) => `globalThis.${n}=${n};`).join(''), ctx);
  return ctx;
}
export function fakeDate(ms) { return class FakeDate extends Date { constructor(...a) { if (a.length === 0) super(ms); else super(...a); } static now() { return ms; } }; }
export const localKey = (ms) => { const d = new Date(ms), p = (n) => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
