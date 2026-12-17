// The Energy card (CEO 2026-12-17: deficit first, split in plain words), drawn from engine.energy.forDate(). Used in the day sheet and the insight card.
import { ic, fmt } from './html.js';

export function energyBlock(e) {
  if (!e || e.hidden) return '';
  if (e.empty) return `<div class="card dw-energy"><p class="list-head">Energy today</p><p class="dw-note">${e.label}. Add your height, weight and age in Diet setup to see this.</p><button type="button" class="btn btn--neutral btn--s" data-act="d.setup">${ic('target', 'icon--s')}Set up Diet</button></div>`;
  const b = e.bars, pct = (x) => (x * 100).toFixed(1) + '%';
  const T = 'var(--fill-training,var(--app-training-graphic))', seg = (w, bg, o) => `<span class="eb-seg" style="width:${pct(w)};background:${bg};opacity:${o}"></span>`;
  const used = seg(b.used.atRest, T, 1) + seg(b.used.moving, T, 0.78) + seg(b.used.workouts, T, 0.6);
  const eaten = `<span class="eb-seg" style="width:${pct(b.eaten)};background:var(--fill-diet,var(--app-diet-graphic))"></span>` + (e.gap > 0 ? `<span class="eb-gap" style="width:${pct(b.gap)}" title="${fmt(e.gap)} under"><i>${fmt(e.gap)}</i></span>` : '');
  return `<div class="card dw-energy" aria-label="Energy today"><p class="list-head">Energy today</p><p class="wbig dw-ebig">${e.kind === 'even' ? 'Even' : fmt(e.big)}<small>${e.kind === 'deficit' ? 'kcal under today' : e.kind === 'surplus' ? 'kcal over today' : 'today'}</small></p><p class="wsub">${e.statusLabel}${e.remaining != null && e.vsGoal !== 'none' ? ' · ' + fmt(e.remaining) + ' kcal left of your target' : ''}</p>` +
    `<div class="eb" role="img" aria-label="Energy used ${fmt(e.used)}, food eaten ${fmt(e.eaten)}, ${fmt(Math.abs(e.gap))} ${e.kind === 'deficit' ? 'under' : 'over'}"><div class="eb-row"><span class="eb-l">Energy used</span><span class="eb-t">${used}</span></div><div class="eb-row"><span class="eb-l">Food eaten</span><span class="eb-t">${eaten}</span></div></div>` +
    `<ul class="erows">${e.rows.map((r, i) => `<li><span class="sw" style="background:var(${i === 3 ? '--fill-diet,var(--app-diet-graphic)' : '--fill-training,var(--app-training-graphic)'});opacity:${[1, 0.78, 0.6, 1][i]}"></span><span class="lab">${r.label}<small>${r.info}</small></span><span class="src" style="color:var(${i === 3 ? '--app-diet-ink' : '--app-training-ink'})">${fmt(r.kcal)}</span></li>`).join('')}</ul><p class="sumline">${e.sum}. ${e.note}</p></div>`;
}
