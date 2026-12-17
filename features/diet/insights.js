// Diet insight cards (design/analytics-mockup.html): plain advice first, numbers behind "Why?". The rules live in engines/insights (D1 today, D2 diet working, D3 goal date);
// this file only gathers the inputs from the Diet engine and draws the card. A card the engine cannot build yet says what it still needs.
import { createStandard } from '../../engines/insights/index.js';
import { addDays } from '../../engines/time/civil.js';
import { ic, esc } from './html.js';

const eng = createStandard();
export async function insightData(engine, today, v) {
  const [en, w, tg, su] = [await engine.energy.forDate(today), await engine.diary.weighIns(90), await engine.targets(), await engine.setup.rec('setup')];
  const meals = v ? v.rows.filter((r) => r.status === 'eaten').length + 0 : 0, nx = v && v.next ? String(v.next.slot).toLowerCase() : '';
  const energy = en && !en.hidden ? { ...en, meals, nextMeal: nx, band: tg && tg.goal === 'lose' && tg.offset > 0 ? { min: Math.round(tg.offset * 0.7), max: Math.round(tg.offset * 1.5) } : null } : null;
  const start = w.length ? w[0].weight : su && su.startWeightKg || null;
  const days = []; for (let i = 6; i >= 0; i--) { const d = addDays(today, -i), t = await engine.diary.totals(d); if (t && t.calories > 0) days.push({ date: d, g: Math.round(t.protein || 0) }); }
  const water = { days: await engine.library.waterDays(7).catch(() => []) };
  return { water, protein: { target: tg && tg.protein || (await engine.diary.goals()).goals.protein, days }, energy, weighIns: w, weightGoal: tg && tg.goalWeightKg ? { goalKg: tg.goalWeightKg, startKg: start } : null };
}
export function buildCards(data, today) {
  const all = eng.run(data, { today, viewer: 'me', owner: 'me', levelOf: () => 'view' }).filter((c) => /^D[1-5]$/.test(c.id) && !c.needs);
  return all.map((c) => (c.id === 'D5' ? { ...c, action: null } : c));   // adding water belongs to the Water app: no button here until Diet has a water port
}
const F = (n) => Math.round(n * 10) / 10, W = 340;
function line(c) {
  const pts = c.series[0].points, ys = pts.map((p) => p.y), lo = Math.min(...ys), hi = Math.max(...ys), span = Math.max(0.4, hi - lo), l = 8, r = 8, t = 14, ph = 56, n = pts.length;
  const X = (i) => l + (W - l - r) * (n < 2 ? 0 : i / (n - 1)), Y = (y) => t + ph - ph * (y - lo) / span;
  return `<svg viewBox="0 0 ${W} ${t + ph + 22}" width="100%" role="img" aria-label="${esc(c.series[0].name)} from ${pts[0].y} to ${pts[n - 1].y}"><polyline fill="none" stroke="var(--app-diet-graphic)" stroke-width="3" stroke-linecap="round" points="${pts.map((p, i) => F(X(i)) + ',' + F(Y(p.y))).join(' ')}"/>${pts.map((p, i) => `<circle cx="${F(X(i))}" cy="${F(Y(p.y))}" r="4.5" fill="var(--app-diet-graphic)"/><text x="${F(X(i))}" y="${t + ph + 18}" text-anchor="${i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}" class="ic-axis">${esc(p.x)}</text>`).join('')}</svg>`;
}
function progress(v) { const span = Math.max(0.1, Math.abs(v.start - v.goal)), done = Math.max(0, Math.min(1, Math.abs(v.start - v.now) / span)); return `<div class="ic-prog" role="img" aria-label="Start ${v.start} kg, now ${v.now} kg, goal ${v.goal} kg"><div class="bar"><span style="--v:${Math.round(done * 100)}%"></span></div><div class="ic-pl"><span>${v.start} kg</span><b>${v.now} kg now</b><span>${v.goal} kg</span></div></div>`; }
const table = (t) => `<table class="ic-table"><caption>${esc(t.title)}</caption><thead><tr>${t.cols.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${t.rows.map((r) => `<tr>${r.map((x, i) => (i ? `<td>${esc(typeof x === 'number' ? x.toLocaleString('en-US') : x)}</td>` : `<th scope="row">${esc(x)}</th>`)).join('')}</tr>`).join('')}</tbody></table>`;
export function cardHtml(c, open) {
  const w = c.why || {}, id = 'ic-' + c.id;
  return `<article class="card insight ic" aria-labelledby="${id}-h"><div class="q"><span class="qi">${ic(c.id === 'D1' ? 'zap' : c.id === 'D2' ? 'scale' : c.id === 'D4' ? 'zap' : c.id === 'D5' ? 'droplet' : 'target', 'icon--s')}</span><span>${esc(c.question)}</span>${c.badge ? `<span class="status">${esc(c.badge)}</span>` : ''}</div>` +
    `<h3 class="t-title-2" id="${id}-h">${esc(c.headline)}</h3><p class="ic-sup">${esc(c.support)}</p>${c.visual && c.visual.form === 'progress' ? progress(c.visual) : ''}` +
    `<div class="ic-act">${c.action ? `<button type="button" class="btn btn--primary btn--s" data-act="d.ins.do|${esc(c.action.id)}|${esc(JSON.stringify(c.action.params || {}))}">${esc(c.action.label)}</button>` : ''}<button type="button" class="btn btn--plain btn--s" data-act="d.ins.why|${c.id}" aria-expanded="${!!open}" aria-controls="${id}-w">Why?</button></div>` +
    `<div class="ic-why" id="${id}-w"${open ? '' : ' hidden'}>${(w.numbers || []).length ? `<ul class="ic-nums">${w.numbers.map((n) => `<li><span>${esc(n.label)}</span><b>${esc(n.value)}</b>${n.note ? `<small>${esc(n.note)}</small>` : ''}</li>`).join('')}</ul>` : ''}${w.chart && w.chart.form === 'line' ? line(w.chart) : ''}${(w.tables || []).map(table).join('')}${w.summary ? `<p class="ic-note">${esc(w.summary)}</p>` : ''}${w.note ? `<p class="ic-note">${esc(w.note)}</p>` : ''}<p class="ic-basis">${esc(c.dataNote || (c.basis && c.basis.text) || '')}</p></div></article>`;
}
export function insightsSheet(m, D) {
  const cards = D.cards || [], needs = D.needs || [], open = D.open || new Set();
  const b = cards.map((c) => cardHtml(c, open.has(c.id))).join('') + needs.map((n) => `<article class="card insight ic ic-need"><p class="t-subhead semibold">${esc(n.question || n.id)}</p><p class="ic-sup">Needs ${esc(n.needs.toLowerCase())}.</p></article>`).join('') || '<p class="dw-note">Insights show up after a few days of logging.</p>';
  return { t: 'Insights', sub: 'Plain advice first, the numbers behind Why?', b: `<div class="ic-list">${b}</div>`, detent: 'large' };
}
export const needsOf = (data, today) => eng.run(data, { today, viewer: 'me', owner: 'me', levelOf: () => 'view' }).filter((r) => r.needs && /^D[1-5]$/.test(r.id)).map((r) => ({ id: r.id, needs: r.needs, question: { D1: 'Am I on track today?', D2: 'Is my diet working?', D3: 'When will I reach my goal?', D4: 'Am I eating enough protein?', D5: 'Did I drink enough?' }[r.id] }));
