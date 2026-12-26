// The widget bodies S, M and L and what every size shares (the Today peek loads this file; Wide and Tall are widget-views-wide.js): ported from design/widgets/diet.html (bodyS ... bodyL) onto the model's view (model.js).
import { ic, esc, fmt, btn, meter } from './html-core.js';
import { timeText } from '../../core/ui/time-text.js';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const parts = (key) => { const [y, m, d] = key.split('-').map(Number); const n = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); return { y, m, d, wd: DAYS[n].slice(0, 3), day: DAYS[n] }; };
export const dayShort = (v, off) => (off === 0 ? 'Today' : off === -1 ? 'Yesterday' : off === 1 ? 'Tomorrow' : off < -7 ? parts(v).d + ' ' + MON[parts(v).m - 1].slice(0, 3) : parts(v).wd + ' ' + parts(v).d);
export const dayLong = (key) => { const p = parts(key); return p.day + ', ' + p.d + ' ' + MON[p.m - 1]; };
const dayLabel = (v) => dayShort(v.date, v.off);

export function headTools(v, size) {
  if (!v || size === 'S' || size === 'M') return '';
  return `<span class="dw-tools"><button type="button" class="icon-btn" data-act="d.day|-1" aria-label="Previous day">${ic('chevron-left', 'icon--s')}</button><button type="button" class="dw-daylbl${v.off !== 0 ? ' off' : ''}" data-act="d.sheet|week" aria-label="${dayLabel(v)}, ${dayLong(v.date)}. Show the week">${dayLabel(v)}</button><button type="button" class="icon-btn" data-act="d.day|1" aria-label="Next day">${ic('chevron-right', 'icon--s')}</button><button type="button" class="icon-btn" data-act="d.menu" aria-haspopup="menu" aria-label="More Diet actions">${ic('ellipsis')}</button></span>`;
}
export const sub = (r) => (r.status === 'eaten' ? ic('check') + 'Eaten · ' + fmt(r.kcal) + ' kcal' : r.status === 'skipped' ? 'Skipped' : r.kcal + ' kcal' + (r.choice ? ' · ' + r.nChoices + ' choices' : ''));
// The ring: divided by meal (the default, widget-views-ring.js) or one arc ("Ring: single", widget-views-single.js). Only the chosen one is loaded:
// the peek imports it before the first draw, widget-views.js has both. A segment opens its meal; the middle opens the day.
let one = null, meal = null;
export const useSingle = (m) => { one = m; }, useRing = (m) => { meal = m; };
export function ringBtn(v, size) {
  const left = v.left, over = left < 0, eaten = v.ring.centre === 'eaten';
  const big = fmt(eaten ? v.t.calories : Math.abs(left)), small = eaten ? 'of ' + fmt(v.goals.calories) : over ? 'kcal over' : 'kcal left';
  const lab = `${big} ${eaten ? 'kcal eaten' : small} of ${fmt(v.goals.calories)}${eaten && over ? ', over' : ''}. Show the whole day`;
  return v.ring.mode === 'single' ? one.ringOne(v, size, lab, big, small, over) : meal(v, size, lab, big, small, over);
}
export function empty(size) {
  return `<p class="widget-sub">Set a target and plan your meals.</p><div class="wfoot">${btn('setup', 'Set up Diet', 'btn--primary', 'target')}${size === 'S' ? '' : btn('sheet|log', 'Log food', 'btn--neutral', 'plus')}</div>`;
}
export function bodyS(v, look) {
  if (!v.hasTargets && !v.count) return empty('S');
  const left = v.left, big = fmt(Math.abs(left)), over = left < 0, nx = v.next;
  const bt = nx ? btn('eat|' + nx.id, 'Ate ' + nx.slot.toLowerCase(), 'btn--secondary', '', `Ate ${nx.slot.toLowerCase()}, ${fmt(nx.kcal)} kcal`) : btn('sheet|log', 'Log food', 'btn--secondary', 'plus');
  return v.ring.mode === 'meal' ? `<div class="dr-s">${ringBtn(v, 96)}</div><div class="wfoot">${bt}</div>` : one.smallOne(v, look, bt);
}
export function bodyM(v) {
  if (!v.hasTargets && !v.count) return empty('M');
  const nx = v.next, right = nx ? `<button type="button" class="dw-tap dw-mname" data-act="d.sheet|meal|${nx.id}" aria-label="${nx.slot} at ${timeText(nx.time) || nx.time}: ${esc(nx.name)}. Details"><b>${nx.slot} · ${timeText(nx.time) || nx.time}</b></button><span class="wsub">${fmt(nx.kcal)} kcal${nx.choice ? ' · ' + nx.nChoices + ' choices' : ''}</span><div class="wrow2" style="flex-wrap:nowrap;gap:var(--space-1)">${btn('eat|' + nx.id, 'Ate it', 'btn--primary', '', 'Ate ' + nx.slot.toLowerCase())}<button type="button" class="btn btn--s btn--plain" data-act="d.skip|${nx.id}" aria-label="Skip ${nx.slot.toLowerCase()}">Skip</button></div>`
    : `<b class="t-subhead semibold">All meals logged</b><span class="wsub">${fmt(v.t.protein)} of ${v.goals.protein} g protein</span><div class="wrow2">${btn('sheet|log', 'Log food', 'btn--neutral', 'plus')}</div>`;
  return `<div class="hero" style="gap:var(--space-3)">${ringBtn(v, 88)}<div class="macros" style="gap:var(--space-1)">${right}</div></div>`;
}
export const habitsLink = (v) => { const H = v.habits, n = H.filter((h) => h.on).length; if (!H.length) return `<button type="button" class="dw-link" data-act="d.sheet|habits" aria-label="Habits. Add your first habit"><span>Habits</span><b>Add one</b>${ic('chevron-right', 'chev')}</button>`; return `<button type="button" class="dw-link" data-act="d.sheet|habits" aria-label="Habits: ${n} of ${H.length} done today. Tick habits"><span>Habits</span><span class="dw-dots" aria-hidden="true">${H.slice(0, 6).map((x) => `<i${x.on ? ' class="on"' : ''}></i>`).join('')}</span><b>${n} of ${H.length}</b>${ic('chevron-right', 'chev')}</button>`; };
// nx: what the row adds for a meal that needs something Grocery is low on ({line, buy}: widget-views-pan.js needRow, the full widget only)
function mrow(r, extra, nx) {
  const acts = r.status === 'planned' ? (nx ? nx.buy : '') + btn('eat|' + r.id, 'Ate it', 'btn--primary', '', 'Ate ' + r.slot.toLowerCase()) + btn('skip|' + r.id, 'Skip', 'btn--secondary', '', 'Skip ' + r.slot.toLowerCase())
    : `<button type="button" class="btn btn--plain btn--s" data-act="d.unrow|${r.id}" aria-label="Undo ${r.slot.toLowerCase()} ${r.status === 'eaten' ? 'eaten' : 'skipped'}">Undo</button>`;
  const nm = r.extra ? r.name : r.slot;
  return `<div class="wl ${extra ? 'xr ' : ''}dw-mrow${r.status === 'eaten' ? ' eaten' : r.status === 'skipped' ? ' skip' : ''}"><button type="button" class="t dw-tap" data-act="d.sheet|meal|${r.id}" aria-label="${esc(nm)}${r.time ? ' at ' + (timeText(r.time) || r.time) : ''}: ${esc(r.name)}. Details"><span class="tt">${esc(nm)}${r.time ? ' · ' + (timeText(r.time) || r.time) : ''}</span><small>${nx ? nx.line + ' · ' : ''}${sub(r)}</small></button>${acts}</div>`;
}
export const mrows = (v, n, extra) => v.rows.slice(0, n + extra).map((r, i) => mrow(r, i >= n, v.needRow && r.status === 'planned' ? v.needRow(r) : null)).join('');
const wheyLabel = (v) => esc(v.pinName) + (v.wheyP ? ' · ' + v.wheyP + ' g' : '');
export const footBtns = (v) => `<div class="wfoot">${btn('sheet|log', 'Something else', 'btn--neutral', 'plus', 'Log something else')}${v.hasWhey ? btn('whey', wheyLabel(v), 'btn--neutral', 'plus', 'Log ' + v.pinName + (v.wheyP ? ', ' + v.wheyP + ' g protein' : '')) : ''}</div>`;
export const banner = (v) => (v.trainNote ? `<p class="dw-fast" role="status">${esc(v.trainNote)}</p>` : '') + (v.ban || '') + (v.more || '') + (v.openProposal ? `<button type="button" class="dw-link" data-act="d.sheet|weekly">${ic('refresh-cw')}<span>Weekly check: a change to your target is waiting</span>${ic('chevron-right', 'chev')}</button>` : '');
export function bodyL(v) {
  if (!v.hasTargets && !v.count) return empty('L');
  return banner(v) + `<div class="hero dw-hero">${ringBtn(v, 102)}<div class="macros">${meter('Protein', fmt(v.t.protein) + ' / ' + v.goals.protein + ' g', v.t.protein / v.goals.protein)}${habitsLink(v)}</div></div>` + mrows(v, 2, 2) + (v.pan || '') + footBtns(v);
}
export const BODIES_CORE = { S: bodyS, M: bodyM, L: bodyL };
// The row fit (LAUNCH A5 "never clipped"): the low-stock line, then the extra meal rows (.xr) while the card has room, so the "Something else"
// button is never cut (the order the Today card already had; the dev page showed every row and cut the button). The full widget and the peek both call it after a draw.
export function fitDiet(root = document) {
  root.querySelectorAll('.widget[data-type="diet"] .widget-body').forEach((b) => {
    const xs = [...b.querySelectorAll('.dw-mrow.xr')], pan = b.querySelector(':scope > .dw-pan'), over = () => b.scrollHeight > b.clientHeight + 0.5;
    xs.forEach((x) => x.classList.remove('xr-on')); if (pan) { pan.style.display = ''; if (over()) pan.style.display = 'none'; }     // the low-stock line first (a meal needs it today); .dw-pan sets display, so [hidden] would not hide it
    for (const x of xs) { x.classList.add('xr-on'); if (over()) { x.classList.remove('xr-on'); break; } }          // then the day's other meals while they fit
  });
}
// a body that went in later than its own load() expected (features/today/frames.js puts at most 3 in per frame and says when each is in): fit it then
if (typeof document !== 'undefined') document.addEventListener('hub:filled', (e) => { if (e.detail === 'diet') fitDiet(); });
