// The widget bodies S, M, L, Wide, Tall: ported from design/widgets/diet.html (bodyS ... bodyT) onto the model's view (model.js).
import { ic, esc, fmt, btn, tk, ring, meter, bar, cap, list } from './html.js';

const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const parts = (key) => { const [y, m, d] = key.split('-').map(Number); return { y, m, d, wd: WD[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] }; };
export const dayShort = (v, off) => (off === 0 ? 'Today' : off === -1 ? 'Yesterday' : off === 1 ? 'Tomorrow' : parts(v).wd + ' ' + parts(v).d);
export const dayLong = (key) => { const p = parts(key); return ({ Sun: 'Sunday', Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday' })[p.wd] + ', ' + p.d + ' ' + MON[p.m - 1]; };
const tileNum = (look, big, small) => (look === 'almanac' ? `<div class="t-num">${big}<small>${small}</small></div>` : `<div class="t-big">${big}<small>${small}</small></div>`);
const tileMeter = (p, big, small) => { const c = 119.4; return `<div class="t-meter"><svg viewBox="0 0 46 46" aria-hidden="true"><circle cx="23" cy="23" r="19" class="tr"/><circle cx="23" cy="23" r="19" class="vl" stroke-dasharray="${c}" stroke-dashoffset="${(c * (1 - Math.min(1, Math.max(0, p)))).toFixed(1)}"/></svg><div><div class="numc">${big}</div><div class="lbl2">${small}</div></div></div>`; };
const dayLabel = (v) => dayShort(v.date, v.off);

export function headTools(v, size) {
  if (!v || size === 'S' || size === 'M') return '';
  return `<span class="dw-tools"><button type="button" class="icon-btn" data-act="d.day|-1" aria-label="Previous day">${ic('chevron-left', 'icon--s')}</button><button type="button" class="dw-daylbl${v.off !== 0 ? ' off' : ''}" data-act="d.sheet|week" aria-label="${dayLabel(v)}, ${dayLong(v.date)}. Show the week">${dayLabel(v)}</button><button type="button" class="icon-btn" data-act="d.day|1" aria-label="Next day">${ic('chevron-right', 'icon--s')}</button><button type="button" class="icon-btn" data-act="d.menu" aria-haspopup="menu" aria-label="More Diet actions">${ic('ellipsis')}</button></span>`;
}
const sub = (r) => (r.status === 'eaten' ? ic('check') + 'Eaten · ' + fmt(r.kcal) + ' kcal' : r.status === 'skipped' ? 'Skipped' : r.kcal + ' kcal' + (r.choice ? ' · ' + r.nChoices + ' choices' : ''));
const ringBtn = (v, sz) => { const left = v.left, big = fmt(Math.abs(left)); return `<button type="button" class="dw-ring dw-tap" data-act="d.sheet|day" aria-label="${big}${left < 0 ? ' kcal over' : ' kcal left'} of ${fmt(v.goals.calories)}. Show the whole day">${ring(v.t.calories / v.goals.calories, sz, big, left < 0 ? 'kcal over' : 'kcal left')}</button>`; };

function empty(size) {
  return `<p class="widget-sub">Set a target and plan your meals.</p><div class="wfoot">${btn('setup', 'Set up Diet', 'btn--primary', 'target')}${size === 'S' ? '' : btn('sheet|log', 'Log food', 'btn--neutral', 'plus')}</div>`;
}
export function bodyS(v, look) {
  if (!v.hasTargets && !v.count) return empty('S');
  const left = v.left, big = fmt(Math.abs(left)), over = left < 0, nx = v.next;
  const bt = nx ? btn('eat|' + nx.id, 'Ate ' + nx.slot.toLowerCase(), 'btn--secondary', '', `Ate ${nx.slot.toLowerCase()}, ${fmt(nx.kcal)} kcal`) : btn('sheet|log', 'Log food', 'btn--secondary', 'plus');
  const tb = `<div class="t-bar"><i style="width:${Math.min(100, v.t.calories / v.goals.calories * 100).toFixed(0)}%"></i></div>`, lab = `${big}${over ? ' kcal over' : ' kcal left'}. Show the whole day`;
  const tap = (inner) => `<button type="button" class="dw-tap" data-act="d.sheet|day" aria-label="${lab}">${inner}</button>`;
  if (look === 'daylight') return tap(tileMeter(v.t.calories / v.goals.calories, big, over ? 'kcal over' : 'kcal left')) + `<div class="wfoot">${bt}</div>`;
  if (look === 'almanac') return tap(tileNum(look, big, (over ? 'kcal over' : 'kcal left') + ' of ' + fmt(v.goals.calories))) + tb + `<div class="wfoot">${bt}</div>`;
  return tap(tileNum(look, big, over ? 'over' : 'left')) + tb + `<p class="wsub">${nx ? nx.slot + ', ' + fmt(nx.kcal) + ' kcal' : 'All meals logged'}</p><div class="wfoot">${bt}</div>`;
}
export function bodyM(v) {
  if (!v.hasTargets && !v.count) return empty('M');
  const nx = v.next, right = nx ? `<button type="button" class="dw-tap dw-mname" data-act="d.sheet|meal|${nx.id}" aria-label="${nx.slot} at ${nx.time}: ${esc(nx.name)}. Details"><b>${nx.slot} · ${nx.time}</b></button><span class="wsub">${fmt(nx.kcal)} kcal${nx.choice ? ' · ' + nx.nChoices + ' choices' : ''}</span><div class="wrow2" style="flex-wrap:nowrap;gap:var(--space-1)">${btn('eat|' + nx.id, 'Ate it', 'btn--primary', '', 'Ate ' + nx.slot.toLowerCase())}<button type="button" class="btn btn--s btn--plain" data-act="d.skip|${nx.id}" aria-label="Skip ${nx.slot.toLowerCase()}">Skip</button></div>`
    : `<b class="t-subhead semibold">All meals logged</b><span class="wsub">${fmt(v.t.protein)} of ${v.goals.protein} g protein</span><div class="wrow2">${btn('sheet|log', 'Log food', 'btn--neutral', 'plus')}</div>`;
  return `<div class="hero" style="gap:var(--space-3)">${ringBtn(v, 88)}<div class="macros" style="gap:var(--space-1)">${right}</div></div>`;
}
const habitsLink = (v) => { const H = v.habits, n = H.filter((h) => h.on).length; if (!H.length) return `<button type="button" class="dw-link" data-act="d.sheet|habits" aria-label="Habits. Add your first habit"><span>Habits</span><b>Add one</b>${ic('chevron-right', 'chev')}</button>`; return `<button type="button" class="dw-link" data-act="d.sheet|habits" aria-label="Habits: ${n} of ${H.length} done today. Tick habits"><span>Habits</span><span class="dw-dots" aria-hidden="true">${H.slice(0, 6).map((x) => `<i${x.on ? ' class="on"' : ''}></i>`).join('')}</span><b>${n} of ${H.length}</b>${ic('chevron-right', 'chev')}</button>`; };
function mrow(r, extra) {
  const acts = r.status === 'planned' ? btn('eat|' + r.id, 'Ate it', 'btn--primary', '', 'Ate ' + r.slot.toLowerCase()) + btn('skip|' + r.id, 'Skip', 'btn--secondary', '', 'Skip ' + r.slot.toLowerCase())
    : `<button type="button" class="btn btn--plain btn--s" data-act="d.unrow|${r.id}" aria-label="Undo ${r.slot.toLowerCase()} ${r.status === 'eaten' ? 'eaten' : 'skipped'}">Undo</button>`;
  const nm = r.extra ? r.name : r.slot;
  return `<div class="wl ${extra ? 'xr ' : ''}dw-mrow${r.status === 'eaten' ? ' eaten' : r.status === 'skipped' ? ' skip' : ''}"><button type="button" class="t dw-tap" data-act="d.sheet|meal|${r.id}" aria-label="${esc(nm)}${r.time ? ' at ' + r.time : ''}: ${esc(r.name)}. Details"><span class="tt">${esc(nm)}${r.time ? ' · ' + r.time : ''}</span><small>${sub(r)}</small></button>${acts}</div>`;
}
const mrows = (v, n, extra) => v.rows.slice(0, n + extra).map((r, i) => mrow(r, i >= n)).join('');
function panLine(v) {
  if (!v.isToday) return '';
  const nd = v.needed.filter((x) => !x.listed);
  if (!nd.length) { const on = v.needed.filter((x) => x.listed); if (!on.length) return ''; return `<div class="dw-pan ok"><button type="button" class="dw-tap" data-act="d.sheet|pantry">${ic('circle-check')}<span>${cap(list(on.map((p) => p.name.toLowerCase())))}${on.length > 1 ? ' are' : ' is'} on your list</span></button></div>`; }
  const a = nd[0], w = a.status === 'finished' ? ' is out' : ' is low', more = nd.length > 1 ? ' +' + (nd.length - 1) : '';
  return `<div class="dw-pan"><button type="button" class="dw-tap" data-act="d.sheet|low" aria-label="${esc(a.name)}${w}, needed for ${a.slot.toLowerCase()}. Choose what to buy">${ic('shopping-basket')}<span><b>${esc(a.name)}${w}</b> · for ${a.slot.toLowerCase()}${more}</span></button>${btn('buy', 'Add to my list', 'btn--plain', '', 'Add ' + list(nd.map((x) => x.name.toLowerCase())) + ' to my list')}</div>`;
}
const wheyLabel = (v) => esc(v.pinName) + (v.wheyP ? ' · ' + v.wheyP + ' g' : '');
const footBtns = (v) => `<div class="wfoot">${btn('sheet|log', 'Something else', 'btn--neutral', 'plus', 'Log something else')}${v.hasWhey ? btn('whey', wheyLabel(v), 'btn--neutral', 'plus', 'Log ' + v.pinName + (v.wheyP ? ', ' + v.wheyP + ' g protein' : '')) : ''}</div>`;
const trainLine = (v) => (v.trainNote ? `<p class="dw-fast" role="status">${esc(v.trainNote)}</p>` : v.trainProposal ? `<div class="dw-link dw-train" role="group" aria-label="Training day"><span>${esc(v.trainProposal)}</span>${btn('train.use', 'Use it', 'btn--secondary')}${btn('train.no', 'Not today', 'btn--plain')}</div>` : '');
const banner = (v) => trainLine(v) + (v.fasterLine ? `<p class="dw-fast" role="status">${esc(v.fasterLine)}</p>` : '') + (v.openProposal ? `<button type="button" class="dw-link" data-act="d.sheet|weekly">${ic('refresh-cw')}<span>Weekly check: a change to your target is waiting</span>${ic('chevron-right', 'chev')}</button>` : '');
export function bodyL(v) {
  if (!v.hasTargets && !v.count) return empty('L');
  return banner(v) + `<div class="hero dw-hero">${ringBtn(v, 102)}<div class="macros">${meter('Protein', fmt(v.t.protein) + ' / ' + v.goals.protein + ' g', v.t.protein / v.goals.protein)}${habitsLink(v)}</div></div>` + mrows(v, 2, 2) + panLine(v) + footBtns(v);
}
function weekBlock(v) {
  const s = v.week[0], e = v.week[6], sp = parts(s.date), ep = parts(e.date);
  return `<div class="dw-sec"><b>This week</b><span>${sp.d} – ${ep.d} ${MON[ep.m - 1]}</span></div><div class="weekstrip dw-week" role="group" aria-label="Days of the week">${v.week.map((d) => `<button type="button" data-act="d.wsel|${d.off}" aria-pressed="${d.date === v.date}" aria-label="${dayLong(d.date)}${d.future ? ', planned' : ', ' + fmt(d.k) + ' kcal'}">${d.day}<b>${d.num}</b><span class="wb${d.future ? ' plan' : ''}"><i style="width:${d.future ? 100 : Math.min(100, d.k / v.goals.calories * 100).toFixed(0)}%"></i></span></button>`).join('')}</div><div class="wrow2" style="flex-wrap:nowrap">${btn('wcopy', 'Copy previous day', 'btn--neutral', '', 'Copy the day before’s meals to this day')}${btn('wplan', 'Log my plan', 'btn--neutral', '', 'Log the standard plan for this day')}</div>`;
}
const habitsBlock = (v) => { const H = v.habits; if (!H.length) return `<div class="dw-sec"><b>Habits</b><span>None yet</span></div><div class="wl"><button type="button" class="btn btn--neutral btn--s" data-act="d.sheet|habits">${ic('plus', 'icon--s')}Add a habit</button></div>`; return `<div class="dw-sec"><b>Habits</b><span>${H.filter((h) => h.on).length} of ${H.length}</span></div>` + H.map((x) => `<div class="wl dw-hab${x.on ? ' done' : ''}">${tk('habit|' + x.id, x.on, (x.on ? 'Untick ' : 'Tick ') + x.name)}<span class="t"><span class="tt">${esc(x.name)}</span><small>${x.streak} ${x.streak === 1 ? 'day' : 'days'} in a row</small></span></div>`).join(''); };
export function bodyW(v) { if (!v.hasTargets && !v.count) return empty('W'); return `<div class="dw-cols"><div class="dw-col">${bodyL(v)}</div><div class="dw-col dw-col2">${weekBlock(v)}${habitsBlock(v)}</div></div>`; }
export function bodyT(v) {
  if (!v.hasTargets && !v.count) return empty('T'); const t = v.t, g = v.goals, R = v.ref;
  const eaten = v.rows.filter((r) => r.status === 'eaten').length;
  return banner(v) + `<div class="hero dw-hero">${ringBtn(v, 112)}<div class="macros">${meter('Protein', fmt(t.protein) + ' / ' + g.protein + ' g', t.protein / g.protein)}${meter('Carbs', fmt(t.carbs) + ' / ' + g.carbs + ' g', t.carbs / g.carbs)}</div></div>` +
    `<div class="dw-macs">${meter('Fat', fmt(t.fat) + ' / ' + g.fat + ' g', t.fat / g.fat)}${meter('Fibre', fmt(t.fiber) + ' / ' + R.fiber + ' g', t.fiber / R.fiber)}${meter('Sugar', fmt(t.sugar) + ' / ' + R.sugar + ' g', t.sugar / R.sugar)}${meter('Sat fat', fmt(t.satFat) + ' / ' + R.satFat + ' g', t.satFat / R.satFat)}</div>` +
    `<div class="dw-sec"><b>Meals</b><span>${eaten} of ${v.rows.length} meals</span></div>` + mrows(v, 4, 2) + panLine(v) + habitsBlock(v) + footBtns(v);
}
export function widgetBody(v, size, look) { if (!v) return ''; return size === 'S' ? bodyS(v, look) : size === 'M' ? bodyM(v) : size === 'L' ? bodyL(v) : size === 'W' ? bodyW(v) : bodyT(v); }
