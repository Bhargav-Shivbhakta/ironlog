// The widget bodies S, M, L, Wide, Tall, ported from design/widgets/water.html (APP.W and its helper functions) onto the engine's numbers.
import { ic, esc, btn, ibtn, tileNum, tileMeter } from './html.js';
import { fmt, litres, toUnit } from '../../engines/water/units.js';
import { timeText } from '../../core/ui/time-text.js';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const parts = (key) => { const [y, m, d] = key.split('-').map(Number); return { wd: new Date(Date.UTC(y, m - 1, d)).getUTCDay(), d, m: m - 1 }; };
export const dlabel = (key) => { const x = parts(key); return WD[x.wd] + ' ' + x.d + ' ' + MON[x.m]; };
export const dshort = (key) => { const x = parts(key); return x.d + ' ' + MON[x.m]; };
const r50 = (ml) => Math.round(ml / 50) * 50;
// big number and its unit: "1.25 L" in ml mode, "42 oz" in oz mode
export const big = (v, ml) => (v.w.unit === 'oz' ? toUnit(v.w, ml) + ' oz' : litres(ml) + ' L');
const bigN = (v, ml) => (v.w.unit === 'oz' ? String(toUnit(v.w, ml)) : litres(ml));

export function paceText(v) {
  const p = v.pace, w = v.w;
  switch (p.kind) {
    case 'hit': return 'Goal reached';
    case 'onPace': return p.ahead ? fmt(w, r50(p.ml)) + ' ahead of pace' : 'On pace';
    case 'behind': return fmt(w, r50(p.ml)) + ' behind pace';
    case 'short': return fmt(w, r50(p.ml)) + ' short of goal';
    case 'dayStart': return 'Day starts at ' + timeText(v.startMin);
    default: return '';
  }
}
const on = (v, k) => v.w[k] !== false;      // the "Show" switches
const amt = (v, ml) => fmt(v.w, ml);

// the extra one-line notes (notes-lines.js) come in with the full widget, not the first paint
export const more = { notes: () => '' };
export function bodyS(v, look) {
  const g = Math.round(v.total / v.w.cup), segs = `<div class="t-segs" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<i${i < g ? ' class="f"' : ''}></i>`).join('')}</div>`;
  const nx = v.next, b = btn(`wt.add|${v.w.cup}|${esc(v.w.ncup)}`, look === 'almanac' ? 'Add a glass' : 'Add ' + amt(v, v.w.cup), 'btn--secondary');
  if (look === 'daylight') return tileMeter(v.total / v.goal, big(v, v.total), 'of ' + big(v, v.goal)) + `<div class="wfoot">${b}</div>`;
  const oz = v.w.unit === 'oz';
  return (look === 'almanac' ? tileNum(look, bigN(v, v.total), (oz ? 'oz' : 'litres') + ' of ' + bigN(v, v.goal)) + segs
    : tileNum(look, bigN(v, v.total), 'of ' + big(v, v.goal)) + segs + `<p class="wsub">${nx ? 'Next at ' + timeText(nx.time) : (v.total >= v.goal ? 'Goal reached' : 'No plan yet')}</p>`) + `<div class="wfoot">${b}</div>`;
}
export const BODIES_CORE = { S: bodyS };
export { parts, amt, on };
