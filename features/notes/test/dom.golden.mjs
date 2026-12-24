// Golden test for the DOM rules: features/notes/dom.js against the live assets/notes-core.js (N.sanitize, N.display, N.plain) in a real browser.
// Run: NODE_PATH=$(npm root -g) node features/notes/test/dom.golden.mjs   (needs Playwright; not part of `node --test`)
import { createRequire } from 'node:module'; import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url), { chromium } = require('playwright'), root = new URL('../../../', import.meta.url).pathname;
const live = readFileSync(root + 'assets/notes-core.js', 'utf8'), mine = (readFileSync(root + 'core/text/escape.js', 'utf8') + readFileSync(root + 'features/notes/dom.js', 'utf8').replace(/^import .*$/m, 'const esc = escHtml;')).replace(/export /g, '');
let s = 7; const R = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, pick = (a) => a[Math.floor(R() * a.length)];
const T = ['b', 'i', 'u', 's', 'strong', 'em', 'div', 'p', 'ul', 'ol', 'li', 'span', 'font', 'script', 'style', 'iframe', 'img', 'a', 'h1', 'table', 'object', 'br'], A = ['', ' onclick="x()"', ' style="list-style-type:decimal"', ' style="font-family:Georgia"', ' face="Georgia"', ' href="javascript:x"', ' class="q"'], X = ['hello', 'a & b', '<3', 'Tom\'s "list"', 'line one\nline two', '', 'café', '  spaced  ']; // token-ok: made-up pasted markup, not a design value
const gen = (d = 0) => { let o = ''; for (let i = 0, n = 1 + Math.floor(R() * 4); i < n; i++) { if (R() < 0.45 || d > 3) o += pick(X); else { const t = pick(T); o += t === 'br' ? '<br>' : `<${t}${pick(A)}>${gen(d + 1)}</${t}>`; } } return o; };
const cases = ['', null, 'plain text', 'two\nlines', '<b>x</b>', '<script>alert(1)</script>ok', '<img src=x onerror=y>', '<ul style="list-style-type:square"><li>a</li></ul>', '<font face="Arial" color=red>t</font>', '<h1>big</h1><div>x</div>', '<p>one</p><p>two</p>'];
while (cases.length < 400) cases.push(gen());
// headings and a note checklist are kept on purpose now (gap 2, 2026-12-23; README "Differences"); those inputs are checked by features/notes/test/markdown.js
for (let i = cases.length - 1; i >= 0; i--) if (/<(h[1-3]|table|thead|tbody|tr|td|th)[ >]/i.test(String(cases[i]))) cases.splice(i, 1);
const b = await chromium.launch(), p = await b.newPage(); await p.setContent('<body></body>');
const out = await p.evaluate(({ live, mine, cases }) => { const w = {}; (new Function('window', live))(w); const N = w.NotesCore || w.N || Object.values(w).find((v) => v && v.sanitize); const M = (new Function(mine + '; return {sanitize, display, plain};'))(); const bad = [];
  cases.forEach((c, i) => { for (const f of ['sanitize', 'display', 'plain']) { let a, b2; try { a = N[f](c); } catch (e) { a = 'ERR'; } try { b2 = M[f](c); } catch (e) { b2 = 'ERR'; } if (a !== b2) bad.push([i, f, String(c).slice(0, 80), a, b2]); } }); return { n: cases.length * 3, bad: bad.slice(0, 5), nbad: bad.length }; }, { live, mine, cases });
console.log('DOM golden: ' + out.n + ' comparisons (sanitize, display, plain), differences: ' + out.nbad); if (out.nbad) console.log(JSON.stringify(out.bad, null, 1)); await b.close(); process.exit(out.nbad ? 1 : 0);
