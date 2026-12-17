// Training insight cards (design/analytics-mockup.html, approved): plain advice first, the numbers behind "Why?". The advice is
// computed from the person's own records through engines/training; the HTML helpers draw the cards and the one merged volume chart.
import { addDays, weekday } from '../../engines/time/civil.js';
import { bestE1rm, exKey, muscleVolume, trainingSplit, weeklyTonnage, muscleGroupFor, countedSets, dayName } from '../../engines/training/index.js';
import { ic, esc } from './html.js';
import * as C from './chart.js';

const r1 = (n) => Math.round(n * 10) / 10, k1 = (kg) => r1(kg / 1000);
const mondayOf = (d) => addDays(d, -((weekday(d) + 6) % 7));
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

export async function insightData(engine, today, unitFor = () => 'kg') {
  const lifts = await engine.lifts({ days: 70 }), plan = await engine.plan(today), tr = await engine.recovery({ today });
  const hist = await engine.history.load(), daily = hist.daily.map((d) => d.data).sort((a, b) => (a.date < b.date ? -1 : 1));
  return { lifts, plan, tr, daily, today, unitFor };
}
function strength(D) {
  const by = {}; D.lifts.forEach((w) => (w.exercises || []).forEach((e) => { if (countedSets(e.sets).some((s) => s.weight > 0 && s.reps > 0)) (by[exKey(e.name)] = by[exKey(e.name)] || { name: e.name, rows: [] }).rows.push({ date: w.date, e1: bestE1rm(e.sets) }); }));
  const main = Object.values(by).sort((a, b) => b.rows.length - a.rows.length)[0]; if (!main || main.rows.length < 4) return null;
  const wk = {}; main.rows.forEach((x) => { if (x.e1 == null) return; const k = mondayOf(x.date); wk[k] = Math.max(wk[k] || 0, x.e1); });
  const keys = Object.keys(wk).sort(); if (keys.length < 3) return null;
  const pts = keys.map((k, i) => ({ label: keys.length - 1 - i ? (keys.length - 1 - i) + 'w' : 'Now', v: r1(wk[k]) })), gain = r1(pts[pts.length - 1].v - pts[0].v), n = keys.length - 1;
  const head = gain >= 1 ? ['You are getting stronger. Lift a little more.', 'Small steps are working.'] : gain <= -2 ? ['Strength dipped. Keep the weights and sleep well.', 'It usually comes back within two weeks.'] : ['Strength is steady. Aim for one more rep.', 'Same weights, a little better each set.'];
  return { id: 'strength', icon: 'target', label: 'Strength', headline: head[0], sub: head[1], action: { label: 'See next weights', act: 'sheet|workout', icon: 'plus' },
    big: (gain > 0 ? '+' : '') + gain + ' kg', bigSub: 'in ' + n + ' weeks, ' + main.name.toLowerCase(), chart: C.spark(pts, { label: main.name + ' estimated max by week, from ' + pts[0].v + ' to ' + pts[pts.length - 1].v + ' kilograms' }),
    basis: 'From ' + main.rows.length + ' ' + main.name.toLowerCase() + ' sessions. Warm-up sets left out.', table: { cap: 'Estimated ' + main.name.toLowerCase() + ' max by week', head: ['Weeks ago', 'Est. max (kg)'], rows: pts.map((p) => [p.label === 'Now' ? 'This week' : p.label, p.v]) } };
}
function today(D, model) {
  const rd = model && model.readiness(); const c = { id: 'today', icon: 'zap', label: 'Today' };
  if (!rd) return { ...c, headline: 'Check in to see how ready you are.', sub: 'It takes about 20 seconds.', action: { label: 'Check in', act: 'sheet|checkin', icon: 'clipboard-check' } };
  const sleeps = D.daily.filter((d) => d.sleep).slice(-14), usual = r1(avg(sleeps.map((d) => d.sleep))), last = D.daily.filter((d) => d.date === D.today)[0], yest = addDays(D.today, -1);
  const lift = (date) => D.lifts.filter((w) => w.date === date).reduce((s, w) => s + (w.exercises || []).reduce((q, e) => q + countedSets(e.sets).reduce((z, x) => z + (x.weight || 0) * (x.reps || 0), 0), 0), 0);
  const per = D.lifts.map((w) => lift(w.date)).filter((x) => x > 0), reasons = rd.R.filter((r) => ['Short', 'Low', 'Go easy', 'High'].includes(r[2])).map((r) => r[1].toLowerCase());
  const easy = rd.sc < 80;
  return { ...c, headline: easy ? 'Take it easy today.' : 'You are ready. Train as planned.', sub: easy ? (reasons.length ? 'Watch out for: ' + reasons.join(', ') + '.' : rd.adv) : 'Sleep, energy and soreness all look fine.',
    action: easy ? { label: 'Swap or rest', act: 'sheet|swap', icon: 'shuffle' } : { label: 'Start guided', act: 'sheet|guided', icon: 'play' },
    table: { cap: 'Today against your usual', head: ['', 'Sleep', 'Lifted'], rows: [['Last night, yesterday', last ? r1(last.sleep) + ' h' : '—', Math.round(lift(yest)).toLocaleString('en-US') + ' kg'], ['Your usual', usual + ' h', Math.round(avg(per)).toLocaleString('en-US') + ' kg']] },
    basis: 'From ' + sleeps.length + ' nights of sleep and ' + per.length + ' sessions.' };
}
function balance(D) {
  const g = D.tr.vol, usualW = [1, 2, 3, 4].map((w) => muscleVolume(D.lifts, addDays(D.today, -7 * w), D.unitFor).vol), groups = Object.keys(g);
  const rows = groups.map((n) => ({ n, now: g[n] || 0, usual: avg(usualW.map((v) => v[n] || 0)) })).filter((x) => x.usual > 0).map((x) => ({ ...x, ratio: x.now / x.usual })).sort((a, b) => a.ratio - b.ratio);
  const low = rows[0], wk = D.tr.tonnage.slice(-8), done = D.lifts.filter((w) => w.date >= addDays(D.today, -6)).length;
  const head = low && low.ratio < 0.6 ? ['Do a ' + low.n.toLowerCase() + ' workout soon.', 'Your ' + low.n.toLowerCase() + ' has had little work this week.'] : ['Your week looks balanced.', 'Every muscle group has had its usual work.'];
  return { id: 'balance', icon: 'chart-column', label: 'Balance', headline: head[0], sub: head[1], action: low && low.ratio < 0.6 ? { label: 'Swap in a ' + low.n.toLowerCase() + ' day', act: 'sheet|swap', icon: 'calendar-check' } : { label: 'See history', act: 'sheet|history', icon: 'history' },
    table: low ? { cap: low.n + ' against your usual', head: [low.n, 'Lifted'], rows: [['This week', Math.round(low.now).toLocaleString('en-US') + ' kg'], ['Your usual', Math.round(low.usual).toLocaleString('en-US') + ' kg']] } : null, volume: true,
    basis: done + ' session' + (done === 1 ? '' : 's') + ' in the last 7 days. ' + (wk.length ? 'Volume is what you lifted, in kg.' : '') };
}
function plan(D) {
  if (!D.plan) return null; const sched = D.plan.resolved.weekSchedule, from = addDays(mondayOf(D.today), -21), trained = new Set(D.lifts.filter((w) => (w.exercises || []).some((e) => e.sets.length)).map((w) => w.date));
  let st = '', due = 0, done = 0, missedRecent = 0, toCome = 0;
  for (let d = from; d <= addDays(mondayOf(D.today), 6); d = addDays(d, 1)) {
    if (d < D.plan.engine.effective || !sched[dayName(d)] || sched[dayName(d)].status !== 'Train') continue;
    if (d > D.today) { st += 't'; toCome++; } else if (trained.has(d)) { st += 'd'; due++; done++; } else if (d === D.today) { st += 't'; toCome++; } else { st += 'm'; due++; if (d >= addDays(D.today, -7)) missedRecent++; }
  }
  return { id: 'plan', icon: 'calendar-check', label: 'Plan', headline: missedRecent ? 'Make up the session you missed.' : 'You are on plan.', sub: missedRecent ? 'Otherwise a strong stretch: ' + done + ' of ' + due + ' done, ' + toCome + ' to come.' : done + ' of ' + due + ' sessions done, ' + toCome + ' to come.',
    action: missedRecent ? { label: 'Reschedule the missed one', act: 'sheet|swap', icon: 'calendar-days' } : { label: 'Open the workout', act: 'sheet|workout', icon: 'dumbbell' }, chart: C.pips(st, { label: done + ' of ' + due + ' planned sessions done, ' + (due - done) + ' missed, ' + toCome + ' still to come' }),
    basis: done + ' of ' + due + ' planned sessions done in 4 weeks.', legend: true };
}
export function buildCards(D, model) { return [strength(D), today(D, model), balance(D), plan(D)].filter(Boolean); }

// ---- the merged volume chart: one chart, three views (Week, Split, Muscles) ----
export const VIEWS = ['Week', 'Split', 'Muscles'];
export function volumeChart(D, view) {
  if (view === 1) { const s = D.tr.split, tot = s.reduce((a, x) => a + x.sets, 0) || 1; return { svg: C.hbars(s.map((x) => ({ label: x.group, v: x.sets / tot * 100, text: Math.round(x.sets / tot * 100) + '%' })), { label: 'Share of sets by muscle, last 30 days', max: 100 }), rows: s.map((x) => [x.group, Math.round(x.sets / tot * 100) + '%']), head: ['Muscle', 'Share'], cap: 'Share of sets, last 30 days' }; }
  if (view === 2) { const v = Object.entries(D.tr.vol).sort((a, b) => b[1] - a[1]); return { svg: C.hbars(v.map(([n, x]) => ({ label: n, v: x / 1000, text: k1(x) + 'k' })), { label: 'Volume last 7 days by muscle', max: Math.max(1, ...v.map((x) => x[1] / 1000)) * 1.15 }), rows: v.map(([n, x]) => [n, k1(x) + 'k kg']), head: ['Muscle', 'Volume'], cap: 'Volume last 7 days' }; }
  const wk = D.tr.tonnage.slice(-8), vals = wk.map((w, i) => ({ label: wk.length - 1 - i ? wk.length - 1 - i + 'w' : 'Now', v: k1(w.kg) })), usual = r1(avg(vals.slice(0, -1).map((x) => x.v)));
  return { svg: C.bars(vals, { label: 'Weekly volume for ' + wk.length + ' weeks, average ' + usual + ' thousand kilograms', ref: usual }), rows: vals.map((x) => [x.label === 'Now' ? 'This week' : x.label + ' ago', x.v + 'k kg']), head: ['Week', 'Volume'], cap: 'Weekly volume' };
}
export const volumeHTML = (D, view) => { const v = volumeChart(D, view);
  return `<div class="seg seg--block" role="radiogroup" aria-label="Volume view">${VIEWS.map((n, i) => `<button type="button" role="radio" aria-checked="${i === view}" data-act="t.volview|${i}">${n}</button>`).join('')}</div><div class="chart">${v.svg}</div>${tableHTML({ cap: v.cap, head: v.head, rows: v.rows }, 'vt' + view)}`; };
const tableHTML = (t, id) => `<div class="tv"><button type="button" class="btn btn--neutral btn--s" aria-expanded="false" data-act="t.tv|${id}"><span>Show as table</span></button><div hidden data-tv="${id}"><table><caption class="sr">${esc(t.cap)}</caption><tr>${t.head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr>${t.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table></div></div>`;

export function cardHTML(c, D, open, view) {
  const why = [];
  if (c.big) why.push(`<div class="big"><b>${esc(c.big)}</b><span class="trend-word">${esc(c.bigSub)}</span></div>`);
  if (c.table && !c.chart) why.push(`<table class="cmpt"><caption class="sr">${esc(c.table.cap)}</caption><thead><tr>${c.table.head.map((h, i) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${c.table.rows.map((r) => `<tr><th scope="row">${esc(r[0])}</th>${r.slice(1).map((x) => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
  if (c.chart && !c.legend) why.push(`<div class="chart">${c.chart}</div>`);
  if (c.volume) why.push(volumeHTML(D, view));
  if (c.legend) why.push(`<div class="legend" aria-hidden="true"><span>${ic('circle-check', 'icon--s')} Done</span><span>${ic('minus', 'icon--s')} Missed</span><span>${ic('circle-dashed', 'icon--s')} To come</span></div>`);
  if (c.basis) why.push(`<p class="basis">${ic('info', 'icon--s')}<span>${esc(c.basis)}</span></p>`);
  if (c.table && c.chart && !c.legend) why.push(tableHTML(c.table, c.id));
  const isOpen = open.has(c.id);
  return `<article class="card insight" data-card="${c.id}" aria-labelledby="ih-${c.id}"><div class="q"><span class="qi">${ic(c.icon, 'icon--s')}</span><span>${c.label}</span></div><h3 class="hl" id="ih-${c.id}">${esc(c.headline)}</h3><p class="sub">${esc(c.sub)}</p>` +
    (c.chart && c.legend ? `<div class="chart">${c.chart}</div>` : '') +
    `<div class="act"><button type="button" class="btn btn--primary" data-act="t.${c.action.act}">${ic(c.action.icon)}<span>${esc(c.action.label)}</span></button>` +
    (why.length ? `<button type="button" class="btn btn--plain whybtn" aria-expanded="${isOpen}" aria-controls="why-${c.id}" data-act="t.why|${c.id}"><span>Why?</span></button>` : '') + '</div>' +
    (why.length ? `<div class="whypanel" id="why-${c.id}"${isOpen ? '' : ' hidden'}>${why.join('')}</div>` : '') + '</article>';
}
