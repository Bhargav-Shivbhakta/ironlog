// Training insight cards (design/analytics-mockup.html, approved): plain advice first, the numbers behind "Why?". The advice comes from the Insights engine (T1 to T4);
// this file gives it Training's records and draws the cards and the one merged volume chart.
import { addDays, weekday } from '../../engines/time/civil.js';
import { createInsights } from '../../engines/insights/index.js';
import { TRAINING } from '../../engines/insights/defs/training.js';
import { liftsOf, e1rmInput, legsInput, muscleInput, planInput, sleepInput } from '../../engines/insights/adapters/body.js';
import { ic, esc } from './html.js';
import * as C from './chart.js';

const r1 = (n) => Math.round(n * 10) / 10, k1 = (kg) => r1(kg / 1000);
const mondayOf = (d) => addDays(d, -((weekday(d) + 6) % 7));
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

export async function insightData(engine, today, unitFor = () => 'kg') {
  const lifts = await engine.lifts({ days: 70 }), plan = await engine.plan(today), tr = await engine.recovery({ today });
  const hist = await engine.history.load(), daily = hist.daily.map((d) => d.data).sort((a, b) => (a.date < b.date ? -1 : 1));
  const D = { lifts, plan, tr, daily, today, unitFor };
  D.cards = runEngine(D);
  return D;
}

// ---- the four advice cards come from the Insights engine (engines/insights/defs/training.js T1 to T4); this file only gives it Training's records and draws what it returns ----
const SLOTS = { T1: ['strength', 'target', 'Strength'], T3: ['today', 'zap', 'Today'], T2: ['balance', 'chart-column', 'Balance'], T4: ['plan', 'calendar-check', 'Plan'] };
const ACTS = { 'training.addWeight': ['sheet|workout', 'plus'], 'training.addRep': ['sheet|workout', 'plus'], 'training.openLog': ['sheet|workout', 'dumbbell'], 'training.swapUpper': ['sheet|swap', 'shuffle'], 'training.startLight': ['sheet|guided', 'play'],
  'training.start': ['sheet|guided', 'play'], 'training.addDay': ['sheet|swap', 'shuffle'], 'training.openWeek': ['sheet|workout', 'dumbbell'], 'training.reschedule': ['sheet|swap', 'calendar-days'], 'training.openPlan': ['sheet|workout', 'dumbbell'] };
function runEngine(D) {
  const records = D.lifts.map((w) => ({ date: w.date, exercises: Object.fromEntries((w.exercises || []).map((e, i) => [e.id || 'e' + i, e])) })), lifts = liftsOf(records);
  const week = D.plan && D.plan.resolved && D.plan.resolved.weekSchedule;
  const data = { e1rm: e1rmInput(lifts, D.today), sleep: sleepInput(D.daily), legs: legsInput(lifts, D.today), muscles: muscleInput(lifts, D.today), plan: week ? planInput({ week }, records, D.today) : null };
  return createInsights(TRAINING).run(data, { today: D.today, viewer: 'me', owner: 'me' });
}
const fromEngine = (c) => {
  const [id, icon, label] = SLOTS[c.id], a = ACTS[c.action && c.action.id] || ['sheet|workout', 'dumbbell'], n = c.why && c.why.numbers && c.why.numbers[0], t = c.why && c.why.tables && c.why.tables[0], v = c.why && c.why.chart, pips = c.visual && c.visual.form === 'pips' ? c.visual : null;
  const states = pips ? 'd'.repeat(pips.done) + 'm'.repeat(Math.max(0, pips.missed)) + 't'.repeat(pips.toCome || 0) : '';
  const pts = v && v.series && v.series[0] ? v.series[0].points.map((p, i, all) => ({ label: all.length - 1 - i ? (all.length - 1 - i) + 'w' : 'Now', v: p.y })) : null;
  return { id, icon, label, headline: c.headline, sub: c.support, action: { label: c.action.label, act: a[0], icon: a[1] }, basis: c.dataNote || (c.basis && c.basis.text) || '',
    ...(n && !pips ? { big: n.value, bigSub: n.label.toLowerCase() + ' ' + (n.note || '') } : {}), ...(t ? { table: { cap: t.title, head: t.cols, rows: t.rows } } : {}),
    ...(pts && pts.length > 1 ? { chart: C.spark(pts, { label: v.series[0].name + ' by week, from ' + pts[0].v + ' to ' + pts[pts.length - 1].v }) } : {}), ...(pips ? { chart: C.pips(states, { label: pips.done + ' sessions done' }), legend: true } : {}) };
};
// a "needs" card (not enough data yet) shows its message in the same place instead of advice
const needsCard = (c) => { const [id, icon, label] = SLOTS[c.id]; return { id, icon, label, headline: 'Not enough yet to say.', sub: c.needs + '.', action: { label: 'Open the workout', act: 'sheet|workout', icon: 'dumbbell' } }; };
export function buildCards(D, model) {
  const cards = (D.cards || []).filter((c) => SLOTS[c.id]).map((c) => (c.needs ? needsCard(c) : fromEngine(c)));
  if (model && model.readiness && !model.readiness()) { const i = cards.findIndex((c) => c.id === 'today'); const ci = { id: 'today', icon: 'zap', label: 'Today', headline: 'Check in to see how ready you are.', sub: 'It takes about 20 seconds.', action: { label: 'Check in', act: 'sheet|checkin', icon: 'clipboard-check' } }; if (i >= 0) cards[i] = ci; else cards.push(ci); }
  return ['strength', 'today', 'balance', 'plan'].map((id) => cards.find((c) => c.id === id)).filter(Boolean);
}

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
