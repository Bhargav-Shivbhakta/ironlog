// Sums while typing (as in Apple's Math Notes): when "=" follows a sum, the answer. No eval; + - * / × ÷ and brackets.
// "1,200" and "1,23,456" are thousands; anything unclear (two numbers with only a space, a stray comma, no operator) gives null.
const NUM = /^(\d{1,3}(,\d{2,3})*,\d{3}(\.\d+)?|\d+(\.\d+)?|\.\d+)/;
function value(src) {
  let i = 0, ops = 0;
  const skip = () => { while (src[i] === ' ' || src[i] === '\u00a0') i++; }, peek = () => { skip(); return src[i]; };
  const atom = () => { const c = peek(); if (c === '-') { i++; return -atom(); }
    if (c === '(') { i++; const v = sum(); if (peek() !== ')') throw 0; i++; return v; }
    const m = NUM.exec(src.slice(i)); if (!m) throw 0; i += m[0].length; return Number(m[0].replace(/,/g, '')); };
  const term = () => { let v = atom(); for (let c = peek(); c === '*' || c === '×' || c === '/' || c === '÷'; c = peek()) { i++; ops++; const b = atom(); v = c === '*' || c === '×' ? v * b : v / b; } return v; };
  const sum = () => { let v = term(); for (let c = peek(); c === '+' || c === '-' || c === '−'; c = peek()) { i++; ops++; const b = term(); v = c === '+' ? v + b : v - b; } return v; };
  try { const v = sum(); skip(); return i === src.length && ops && Number.isFinite(v) ? v : null; } catch { return null; }
}
export function answer(before) {
  const s = String(before || ''); if (!s.endsWith('=')) return null;
  const run = /[-\d(.][\d\s.,()+\-*/×÷−\u00a0]*=$/.exec(s); if (!run) return null;
  const at = run.index; if (at && !/[\s:(]/.test(s[at - 1])) return null;                    // "a2+3=" is a word, not a sum
  const text = run[0].slice(0, -1);
  for (let k = 0; k < text.length; k++) {
    if (k && !/[\s\u00a0]/.test(text[k - 1])) continue;
    if (k && /[\d)][\s\u00a0]+$/.test(text.slice(0, k))) continue;                             // "4 500+2" could be 4500: no guess
    const v = value(text.slice(k)); if (v !== null) return String(Math.round(v * 1e6) / 1e6);
  }
  return null;
}
// put the answer after the "=" just typed, in a field or in the note's text (the browser's own undo takes it back)
export function typed(e) {
  const t = e.target; if (e.data !== '=' || e.isComposing) return;
  if (t.matches('.nt-ed')) { const sel = t.ownerDocument.getSelection(), n = sel && sel.anchorNode; if (!n || n.nodeType !== 3) return; const a = answer(n.data.slice(0, sel.anchorOffset)); if (a !== null) t.ownerDocument.execCommand('insertText', false, a); return; }
  if (!t.matches('[data-key="add"],[data-key="edit"],[data-key="draft"]')) return;
  const at = t.selectionStart, a = at == null ? null : answer(t.value.slice(0, at)); if (a !== null) t.setRangeText(a, at, at, 'end');
}
