// Year in review (engines/training/year.js): this year or last, from saved workouts and cardio; a picture of it can be shared (share-card.js).
import { ic, esc, btn } from './html.js';
import { n2 } from './model-view.js';

const share = (on) => btn('share|year', 'Share a picture', 'btn--primary btn--block', 'share', on ? '' : ' disabled');          // always there, so the footer is drawn from the first frame
const fmtN = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
// D.yr: the review shown; D.yrs: the years to pick from (this year first)
export function year(m, D) {
  const R = D.yr, ys = D.yrs || (R ? [R.year] : []);
  const seg = ys.length > 1 ? `<div class="seg seg--block" role="radiogroup" aria-label="Year">${ys.map((y) => `<button type="button" role="radio" aria-checked="${!!R && R.year === y}" data-act="t.yr|${y}">${y}</button>`).join('')}</div>` : '';
  if (!R) return { t: 'Year in review', sub: '', b: seg + '<p class="wsub" role="status">Counting your year…</p>', f: share(false) };
  if (!R.workouts) return { t: 'Year in review', sub: String(R.year), b: seg + `<p class="wsub">No workouts saved in ${R.year} yet.</p>`, f: share(false) };
  let b = seg + `<div class="stats"><div class="stat"><b>${fmtN(R.workouts)}</b><span>Workouts</span></div><div class="stat"><b>${fmtN(R.sets)}</b><span>Sets</span></div><div class="stat"><b>${n2(Math.round(R.kg / 100) / 10)}</b><span>Tonnes lifted</span></div><div class="stat"><b>${R.weeksInRow}</b><span>Weeks in a row</span></div></div>`;
  const row = (i, t, s, trail) => `<li class="row">${ic(i, 'icon--s')}<span class="row-text"><span class="row-title">${t}</span>${s ? `<span class="row-sub">${s}</span>` : ''}</span>${trail ? `<span class="row-trail">${trail}</span>` : ''}</li>`;
  b += `<p class="lh">Most done</p><ul class="list grp">${R.top.map((x) => row('dumbbell', esc(x.name), 'Heaviest ' + n2(x.top) + ' ' + x.unit, x.sessions + ' sessions')).join('')}</ul>`;
  const more = [R.gain && row('chart-column', 'Biggest gain', esc(R.gain.name) + ': ' + R.gain.from + ' to ' + R.gain.to + ' ' + R.gain.unit + ' estimated best', '+' + R.gain.pct + '%'),
    R.bestMonth && row('calendar-days', 'Best month', R.bestMonth.name, R.bestMonth.workouts + ' workouts'),
    R.minutes ? row('clock', 'Time training', '', fmtN(Math.round(R.minutes / 60)) + ' h') : '',
    R.cardio.sessions ? row('activity', 'Cardio', fmtN(R.cardio.minutes) + ' minutes', R.cardio.sessions + ' sessions') : ''].filter(Boolean).join('');
  if (more) b += `<p class="lh">Highlights</p><ul class="list grp">${more}</ul>`;
  return { t: 'Year in review', sub: R.year + ' · ' + R.days + ' days trained', b, f: share(true) };
}
