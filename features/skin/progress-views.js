// Progress views: the 56-day completion map, the Insights "Progress" rows and symptom trend chart, the milestones sheet (with the start date) and the month review sheet.
import { ic, esc, seg, plural } from './html.js';
import { parts, longDate } from './model-core.js';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const shortDate = (k) => { const p = parts(k); return MON[p.m - 1] + ' ' + p.d; };
const longDay = (k) => shortDate(k) + ', ' + parts(k).y;
const perName = (p) => (/^\d{4}-\d{2}$/.test(p.name) ? FULL[+p.name.slice(5) - 1] + ' ' + p.name.slice(0, 4) : p.name);

// the live "Adherence" map: the most recent 56 days, darker for more of the day done
export function map56(heat) {
  const a = heat.slice(-56), full = a.filter((x) => x.total > 0 && x.pct >= 100).length, W = ['S', 'M', 'T', 'W', 'T', 'F', 'S'], first = parts(a[0].date).wd;
  return `<div class="sgroup"><h4>Last 56 days · ${full} complete</h4><div class="sk-map" role="img" aria-label="Last 56 days: ${full} complete">${W.map((_, i) => `<span>${W[(first + i) % 7]}</span>`).join('')}${a.map((x, i) => `<i class="l${x.lv}${i === a.length - 1 ? ' today' : ''}" title="${x.date}${x.total ? ' · ' + x.pct + '%' : ' · no plan'}"></i>`).join('')}</div><p class="prose-2">Darker means more of the day was done.</p></div>`;
}
const navRow = (icon, title, sub, sheet) => `<li><button type="button" class="row" data-act="k.sheet|${sheet}"><span class="row-lead">${ic(icon)}</span><span class="row-text"><span class="row-title">${title}</span><span class="row-sub">${esc(sub)}</span></span>${ic('chevron-right', 'icon--s chev')}</button></li>`;
function chart(t) {
  const name = (t.metrics.find((x) => x[0] === t.metric) || [])[1] || '';
  if (!t.points.length) return '<p class="prose-2">Complete nightly check-ins to build a trend.</p>';
  const P = t.points.slice(-60), W = 300, H = 120, pad = 6, span = t.max - t.min || 1;
  const xy = P.map((p, i) => [pad + (P.length === 1 ? (W - 2 * pad) / 2 : (i * (W - 2 * pad)) / (P.length - 1)), H - pad - ((p.v - t.min) * (H - 2 * pad)) / span]);
  const hi = t.metric === 'feel' ? 'Better' : t.max, lo = t.metric === 'feel' ? 'Worse' : t.min, last = P[P.length - 1];
  return `<div class="sk-chart"><div class="sk-y" aria-hidden="true"><span>${hi}</span><span>${lo}</span></div><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(name)}, ${P.length} points from ${esc(shortDate(P[0].d))} to ${esc(shortDate(last.d))}, latest ${last.v}"><path class="ax" d="M${pad} ${H - pad}H${W - pad}M${pad} ${pad}V${H - pad}"/><polyline points="${xy.map((c) => c.join(',')).join(' ')}"/>${xy.map((c) => `<circle cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" r="3"/>`).join('')}</svg></div><div class="sk-x"><span>${esc(shortDate(P[0].d))}</span><span>${esc(shortDate(last.d))}</span></div>`;
}
// the live check-in card's last five counts, newest first
const history = (t) => (t.recent.length ? `<div class="sk-hist"><p class="sk-lab">Last spot counts</p><ul>${t.recent.map((c) => `<li><span>${esc(longDay(c.date))}</span><span>${plural(c.value, 'spot')}</span></li>`).join('')}</ul></div>` : '');
export function trendCard(m, A) {
  const t = A.pg && A.pg.trend; if (!t) return '';
  return `<div class="card d-card"><p class="d-q"><span class="d-qi">${ic('chart-column', 'icon--s')}</span>Symptom trend</p><div class="chips" role="group" aria-label="What to chart">${t.metrics.map(([k, n]) => `<button type="button" class="chip" aria-pressed="${k === t.metric}" data-act="k.metric|${esc(k)}">${esc(n)}</button>`).join('')}</div>${chart(t)}${history(t)}<p class="d-sub">${plural(t.nights, 'nightly check-in')} · ${t.better} better · ${t.worse} worse</p></div>`;
}
export function progressSection(m, A) {
  const G = A.pg, t = G.trend; if (!t) return '';
  const open = G.miles.filter((x) => !x.done), next = open[0], per = G.cur();
  return `<p class="list-head d-lh">Progress</p><ul class="list">` +
    navRow('flag', 'Milestones', next ? plural(open.length, 'to do', 'to do') + ' · next ' + shortDate(next.date) : G.miles.length ? 'All done' : 'None yet', 'milestones') +
    navRow('calendar-check', 'Month review', per ? perName(per) + ' · ' + per.status + (G.reviews[per.key] ? ' · saved' : '') : 'Starts with your first month', 'month') +
    navRow('calendar-days', 'Programme start', G.start ? longDay(G.start) : 'Not set', 'milestones~start') + `</ul>` +
    trendCard(m, A);
}
export function milestones(m, D, app) {
  const G = app.A.pg, today = m.today();
  const start = G.editStart
    ? `<div class="sgroup"><h4><label for="sk-start">Programme starts on</label></h4><input class="input" type="date" id="sk-start" value="${esc(G.start || today)}"><p class="prose-2">Treatment days, review dates and milestones move with it. What you already logged stays on its date.</p><div class="d-two"><button type="button" class="btn btn--primary" data-act="k.stsave">${ic('check', 'icon--s')}<span>Save</span></button><button type="button" class="btn btn--neutral" data-act="k.stcancel">Cancel</button></div></div>`
    : `<div class="sk-jump"><span class="grow">${G.start ? 'Started ' + esc(longDay(G.start)) : 'No start date'}</span><button type="button" class="btn btn--secondary btn--s" data-act="k.stedit">${ic('pencil', 'icon--s')}<span>Change</span></button></div>`;
  const months = []; for (const x of G.miles) { const k = x.date.slice(0, 7); let g = months.find((y) => y.k === k); if (!g) months.push(g = { k, items: [] }); g.items.push(x); }
  const item = (x) => `<li><div class="row d-tickrow d-static sk-ms"><button type="button" class="tick" data-act="k.mstick|${esc(x.id)}~${x.done ? 0 : 1}" aria-pressed="${x.done}" aria-label="${esc((x.done ? 'Untick ' : 'Done: ') + x.text)}"><span>${ic('check')}</span></button><span class="row-text"><span class="row-title">${esc(x.text)}</span><span class="row-sub">${esc(shortDate(x.date))}${x.status === 'overdue' ? ' · <b class="sk-over">Overdue</b>' : x.status === 'today' ? ' · <b>Today</b>' : ''}</span></span>${x.auto ? '' : `<span class="row-trail"><button type="button" class="icon-btn" data-act="k.msdel|${esc(x.id)}" aria-label="Remove ${esc(x.text)}">${ic('trash-2', 'icon--s')}</button></span>`}</div></li>`;
  return { t: 'Milestones', sub: 'Dated goals and reviews', b: start +
    (months.length ? months.map((g) => `<div class="sgroup"><h4>${FULL[+g.k.slice(5) - 1]} ${g.k.slice(0, 4)}</h4><ul class="list">${g.items.map(item).join('')}</ul></div>`).join('') : '<p class="prose-2">No milestones yet. Add a date and what you want to check then.</p>') +
    `<div class="sgroup"><h4>Add a milestone</h4><label class="sk-lab" for="sk-mst">What</label><input class="input" id="sk-mst" placeholder="For example: compare photos" autocomplete="off"><label class="sk-lab" for="sk-msd">When</label><input class="input" type="date" id="sk-msd" value="${esc(today)}"><button type="button" class="btn btn--secondary btn--block" data-act="k.msadd">${ic('plus', 'icon--s')}<span>Add milestone</span></button></div>` };
}
export function month(m, D, app) {
  const G = app.A.pg, p = G.cur(); if (!p) return { t: 'Month review', b: '<p class="prose">Nothing to review yet.</p>' };
  const d = G.draftOf();
  return { t: 'Month review', sub: esc(perName(p)) + ' · ' + p.status,
    b: (G.periods.length > 1 ? `<div class="chips" role="group" aria-label="Which period">${G.periods.map((x) => `<button type="button" class="chip" aria-pressed="${x.key === p.key}" data-act="k.mrper|${esc(x.key)}">${esc(perName(x))}</button>`).join('')}</div>` : '') +
    `<p class="prose-2">${esc(longDate(p.from).replace(/^\w+ /, ''))} to ${esc(longDate(p.to).replace(/^\w+ /, ''))}. ${p.elapsed ? 'Tracking logged ' + p.logged + ' of ' + plural(p.elapsed, 'day') + ' so far.' : 'Starts ' + esc(shortDate(p.from)) + '.'}</p>` +
    p.fields.map((f) => `<div class="sgroup"><h4>${esc(f)}</h4>${seg('mrres', [[f + '~Better', 'Better'], [f + '~Same', 'Same'], [f + '~Worse', 'Worse']], f + '~' + (d.results[f] || ''), f, 'seg--fill')}</div>`).join('') +
    `<div class="sgroup"><h4><label for="sk-mrs">Overall comfort and glow · <output id="sk-mrs-out">${d.score}</output>/10</label></h4><input type="range" class="d-range" min="0" max="10" id="sk-mrs" value="${d.score}" data-chg="mrscore"></div>` +
    `<div class="sgroup"><h4><label for="sk-mrn">Monthly conclusion</label></h4><textarea class="input" id="sk-mrn" data-chg="mrnote" placeholder="What changed, what stayed difficult, what to discuss next">${esc(d.note)}</textarea></div>`,
    f: `<button type="button" class="btn btn--primary btn--block" data-act="k.mrsave">${ic('check', 'icon--s')}<span>Save month review</span></button>` };
}
