// The Wide and Tall bodies (laptop only), on the same helpers as the phone bodies (widget-views-core.js). The Today peek imports this file only when one of those sizes is drawn.
import { ic, esc, fmt, btn, tk, meter } from './html.js';
import { parts, dayLong, MON, ringBtn, bodyL, habitsLink, mrows, panLine, footBtns, banner, empty } from './widget-views-core.js';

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
export const BODIES_WIDE = { W: bodyW, T: bodyT };
