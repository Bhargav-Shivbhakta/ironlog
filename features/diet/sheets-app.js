// The app pages as sheets: the hub, recipes, ingredients, meal slots, history, progress, goals, Cook together, programme menu, backup.
// Every field has data-ap="path" (the draft is read from the screen before any action); every control is data-act="d.a.<name>|<arg>".
import { ic, esc, fmt, btn } from './html.js';
import { ALLERGENS, sum } from '../../engines/diet/index.js';
import { trendLine } from '../../engines/diet/trend.js';

const A = (D) => D.app;
export const UNITS = ['g', 'ml', 'piece', 'serving', 'scoop', 'cup', 'tbsp', 'tsp', 'oz'];
export const fld = (path, label, val, o = {}) => `<label class="field${o.full ? ' full' : ''}"><span class="field-label">${label}</span><span class="input-wrap"><input class="input" data-ap="${path}" ${o.type ? `type="${o.type}" ` : ''}${o.mode ? `inputmode="${o.mode}" ` : ''}value="${esc(val == null ? '' : val)}" ${o.ph ? `placeholder="${esc(o.ph)}" ` : ''}maxlength="${o.max || 80}" autocomplete="off">${o.unit ? `<span class="affix">${o.unit}</span>` : ''}</span></label>`;
export const row = (act, title, sub, lead, trail) => `<li><button type="button" class="row" data-act="d.${act}">${lead ? `<span class="row-lead">${ic(lead, 'icon--s')}</span>` : ''}<span class="row-text"><span class="row-title">${esc(title)}</span>${sub ? `<span class="row-sub">${esc(sub)}</span>` : ''}</span>${trail ? `<span class="row-trail">${trail}</span>` : ''}</button></li>`;
export const chip = (act, label, on) => `<button type="button" class="chip" data-act="d.${act}" aria-pressed="${!!on}">${esc(label)}</button>`;
export const note = (t) => `<p class="dw-note">${t}</p>`;
export const back = (to) => btn('sheet|' + to, 'Back', 'btn--neutral', 'chevron-left');
export const tmin = (t) => { const x = /^(\d+):(\d\d)\s*(AM|PM)?$/i.exec(t || ''); return x ? ((+x[1] % 12) + (/pm/i.test(x[3] || '') ? 12 : 0)) * 60 + +x[2] : 0; };
const kcalOf = (m, r) => Math.round(sum(m.S, r.items || []).calories / Math.max(1, r.servings || 1));

export function library() {
  const L = [['recipes', 'chef-hat', 'Recipes', 'Build and keep your own'], ['foods', 'apple', 'Ingredients', 'Foods with their numbers'], ['slots', 'clock', 'Meals of the day', 'Names and times'], ['history', 'history', 'History', 'Every day you logged'], ['progress', 'chart-line', 'Progress', 'Food and weight over time'],
    ['goals', 'target', 'Daily goals', 'Calories, protein, carbs, fat'], ['cook', 'users', 'Cook together', 'One meal, everyone’s allergies'], ['programme', 'calendar-range', 'Programme menu', 'Numbers for each phase'], ['backup', 'download', 'Save or restore', 'A copy you keep'], ['importer', 'download', 'Import a recipe', 'A link, a list, or one shared with you'], ['nutrients', 'chart-column', 'All nutrients', 'Vitamins and minerals your foods list'], ['fasting', 'clock', 'Fasting timer', 'Your eating window'], ['meds', 'heart', 'Medicines and supplements', 'Tick what you took'], ['report', 'download', 'Report for a dietitian', 'Save as PDF']];
  return { t: 'Recipes and more', b: `<ul class="list" role="list">${L.map(([k, i, t, s]) => row('sheet|' + k, t, s, i)).join('')}</ul>` };
}
export function recipes(m, D) {
  const q = (A(D).rq || '').toLowerCase(), rs = m.S.recipes.filter((r) => !q || r.name.toLowerCase().includes(q));
  const list = rs.length ? `<ul class="list" role="list">${rs.map((r) => row('a.recipe|' + r.id, r.name, `${fmt(kcalOf(m, r))} kcal a serving · ${(r.items || []).length === 1 ? '1 item' : (r.items || []).length + ' items'}${r.batch && r.batch.on ? ' · big pot' : ''}`, r.batch && r.batch.on ? 'cooking-pot' : 'chef-hat')).join('')}</ul>` : note('No recipes yet. Make your first one.');
  return { t: 'Recipes', sub: m.S.recipes.length + ' saved', b: fld('rq', 'Find a recipe', A(D).rq, { full: 1 }) + `<div data-aregion="recipes">${list}</div>`, f: back('library') + btn('a.recipe|', 'New recipe', 'btn--primary', 'plus') };
}
export function recipe(m, D) {
  const r = A(D).rec, items = r.items.map((it, i) => { const f = m.S.foods.find((x) => x.id === it.foodId); return `<li><div class="row dw-static ap-row"><span class="row-text"><span class="row-title">${esc(f ? f.name : it.foodId)}</span>${fld('rec.items.' + i + '.qty', 'Amount', it.qty, { mode: 'decimal', unit: esc(it.unit) })}</span><button type="button" class="icon-btn" data-act="d.a.ri.del|${i}" aria-label="Remove ${esc(f ? f.name : 'ingredient')}">${ic('x')}</button></div></li>`; }).join('');
  const q = (A(D).fq || '').toLowerCase(), hits = q ? m.S.foods.filter((f) => f.name.toLowerCase().includes(q)).slice(0, 8) : m.S.foods.slice(0, 6);
  const big = r.batch && r.batch.on, kc = r.items.length ? Math.round(sum(m.S, r.items).calories / Math.max(1, +r.servings || 1)) : 0;
  const b = `<div class="dw-fields">${fld('rec.name', 'Name', r.name, { full: 1, ph: 'Lentil curry' })}${fld('rec.servings', 'Servings', r.servings, { mode: 'numeric', max: 3 })}</div>` +
    `<p class="list-head">Ingredients</p>${items ? `<ul class="list" role="list">${items}</ul>` : note('Add what goes in it.')}<p class="wsub">${fmt(kc)} kcal a serving</p>` +
    fld('fq', 'Add an ingredient', A(D).fq, { full: 1 }) + `<div class="chips" data-aregion="rfoods" role="group" aria-label="Ingredients">${hits.map((f) => chip('a.ri.add|' + f.id, f.name)).join('')}${btn('a.food|', 'New ingredient', 'btn--plain', 'plus')}</div>` +
    `<p class="list-head">Big pot</p><div class="chips" role="group" aria-label="Big pot">${chip('a.pot', 'Cook once, eat it over days', big)}</div>` +
    (big ? `<div class="dw-fields">${fld('rec.batch.days', 'Days it lasts', r.batch.days, { mode: 'numeric', max: 2 })}${fld('rec.batch.perDay', 'Portions a day', r.batch.perDay, { mode: 'numeric', max: 1 })}${fld('rec.batch.cookedG', 'Cooked weight', r.batch.cookedG, { mode: 'numeric', unit: 'g', max: 6 })}</div>` : '') +
    `<label class="field full"><span class="field-label">Method (optional)</span><textarea class="input" data-ap="rec.method" rows="3" maxlength="2000">${esc(r.method || '')}</textarea></label>` + btn('a.rsavelog', 'Save and log', 'btn--neutral', 'list-checks') +
    (r.id ? btn('x.share|' + r.id, 'Send this recipe', 'btn--plain', 'users') + btn('a.yield|' + r.id, 'Cooking yield', 'btn--plain', 'scale') + btn('a.rdel', 'Delete this recipe', 'btn--plain dw-plain-danger', 'trash-2') : '');
  return { t: r.id ? 'Edit recipe' : 'New recipe', b, f: btn('sheet|recipes', 'Cancel', 'btn--neutral') + btn('a.rsave', 'Save', 'btn--primary', 'check'), detent: 'large' };
}
export function foods(m, D) {
  const q = (A(D).fq || '').toLowerCase(), fs = m.S.foods.filter((f) => !q || f.name.toLowerCase().includes(q));
  const list = fs.length ? `<ul class="list" role="list">${fs.map((f) => row('a.food|' + f.id, f.name, `${fmt(f.calories)} kcal per ${f.basis} ${f.unit}${(f.allergens || []).length ? ' · contains ' + f.allergens.join(', ') : ''}`, 'apple')).join('')}</ul>` : note('Nothing found.');
  return { t: 'Ingredients', sub: m.S.foods.length + ' foods', b: fld('fq', 'Find a food', A(D).fq, { full: 1 }) + `<div data-aregion="foods">${list}</div>`, f: back('library') + btn('a.food|', 'New ingredient', 'btn--primary', 'plus') };
}
export function food(m, D) {
  const f = A(D).food, n = (k, l, u) => fld('food.' + k, l, f[k], { mode: 'decimal', unit: u, max: 7 }), prods = (D.products || []);
  const known = chip('a.fk', 'The label lists no allergens', f.known), chips = (key) => `<div class="chips" role="group" aria-label="${key === 'allergens' ? 'Contains' : 'May contain'}">${ALLERGENS.map((a) => chip('a.al|' + key + '|' + a.key, a.label, (f[key] || []).includes(a.key))).join('')}</div>`;
  const b = `<div class="dw-fields">${fld('food.name', 'Name', f.name, { full: 1 })}<label class="field"><span class="field-label">Unit</span><select class="input" data-ap="food.unit">${UNITS.map((u) => `<option${u === f.unit ? ' selected' : ''}>${u}</option>`).join('')}</select></label>${fld('food.basis', 'Numbers are per', f.basis, { mode: 'decimal', max: 6 })}` +
    `${n('calories', 'Calories', 'kcal')}${n('protein', 'Protein', 'g')}${n('carbs', 'Carbs', 'g')}${n('fat', 'Fat', 'g')}${n('fiber', 'Fibre', 'g')}${n('sugar', 'Sugar', 'g')}${n('sodium', 'Sodium', 'mg')}${n('satFat', 'Saturated fat', 'g')}${n('calcium', 'Calcium', 'mg')}${n('iron', 'Iron', 'mg')}${n('potassium', 'Potassium', 'mg')}${n('vitaminD', 'Vitamin D', 'mcg')}${n('pieceG', '1 piece or serving weighs', 'g')}${n('density', '1 ml weighs', 'g')}${fld('food.price', 'Price per amount', f.price, { mode: 'decimal', max: 7 })}</div>` +
    `<p class="list-head">Contains</p>${chips('allergens')}<p class="list-head">May contain</p>${chips('mayContain')}${known}${note('Only tick what the label says. If you tick nothing and do not say the label lists none, we treat the allergens as unknown.')}` +
    `<p class="list-head">Grocery</p>${prods.length ? `<label class="field full"><span class="field-label">Linked product</span><select class="input" data-ap="food.groceryProductId"><option value="">Not linked</option>${prods.map((p) => `<option value="${esc(p.id)}"${p.id === f.groceryProductId ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>` : note('Grocery is not connected here.')}` +
    (f.id ? btn('a.fdel', 'Delete this food', 'btn--plain dw-plain-danger', 'trash-2') : '');
  return { t: f.id ? 'Edit ingredient' : 'New ingredient', b, f: btn('a.fback', 'Cancel', 'btn--neutral') + btn('a.fsave', 'Save', 'btn--primary', 'check'), detent: 'large' };
}
const dfull = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const dlabel = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
export function history(m, D) {
  const h = A(D).hist || [], list = h.length ? `<ul class="list" role="list">${h.map((d) => `<li><div class="row dw-static"><button type="button" class="row dw-open" data-act="d.a.hgo|${d.date}"><span class="row-text"><span class="row-title">${dlabel(d.date)}</span><span class="row-sub">${fmt(d.kcal)} kcal · ${fmt(d.protein)} g protein · ${d.eaten} ${d.eaten === 1 ? 'item' : 'items'}</span></span></button><button type="button" class="icon-btn" data-act="d.a.hdel|${d.date}" aria-label="Delete ${dlabel(d.date)}">${ic('trash-2')}</button></div></li>`).join('')}</ul>` : note('Days you log will show up here.');
  const jump = `<label class="field full"><span class="field-label">Go to any date</span><input class="input" type="date" data-hdate min="2000-01-01" max="${A(D).today || ''}"></label>`;
  return { t: 'History', sub: 'Below: the last 90 days', b: jump + list, f: back('library') };
}
const dshort = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const one = (n) => String(Math.round(n * 10) / 10);
const key = (style, label) => `<li><i class="ap-key ap-key--${style}" aria-hidden="true"></i>${label}</li>`;
const legend = (items) => `<ul class="ap-legend" role="list">${items.join('')}</ul>`;
// weight by date: what was weighed, the trend through it, the goal (DIET-162, DIET-164)
function weightChart(W, goalKg) {
  if (W.length < 2) return note('Weigh in a few times and your weight shows here.');
  const t0 = Date.parse(W[0].date), span = Math.max(1, Date.parse(W[W.length - 1].date) - t0), T = trendLine(W), goal = goalKg > 0 ? +goalKg : null;
  const ys = W.map((w) => w.weight).concat(goal ? [goal] : [], T ? [T.start, T.end] : []), lo = Math.min(...ys), sp = Math.max(0.5, Math.max(...ys) - lo);
  const x = (d) => (6 + 328 * (Date.parse(d) - t0) / span).toFixed(1), y = (kg) => (92 - 84 * (kg - lo) / sp).toFixed(1), last = W[W.length - 1].weight;
  const trend = !T ? 'Weigh in 3 times to see a trend.' : Math.abs(T.weekly) < 0.035 ? `Trend: holding steady (${T.used} weigh-ins).` : `Trend: ${T.weekly < 0 ? 'down' : 'up'} ${one(Math.abs(T.weekly)) === '0' ? 'under 0.1' : one(Math.abs(T.weekly))} kg a week (${T.used} weigh-ins).`;
  const svg = `<svg viewBox="0 0 340 100" width="100%" preserveAspectRatio="none" class="dw-chart" role="img" aria-label="Weight from ${one(W[0].weight)} to ${one(last)} kg${goal ? ', goal ' + one(goal) + ' kg' : ''}">` +
    (goal ? `<line class="ap-goal" x1="0" x2="340" y1="${y(goal)}" y2="${y(goal)}"/>` : '') + `<polyline class="ap-weight" points="${W.map((w) => x(w.date) + ',' + y(w.weight)).join(' ')}"/>` +
    (T ? `<line class="ap-trend" x1="${x(T.from)}" y1="${y(T.start)}" x2="${x(T.to)}" y2="${y(T.end)}"/>` : '') + '</svg>';
  return svg + `<p class="ap-axis"><span>${dshort(W[0].date)}</span><span>${dshort(W[W.length - 1].date)}</span></p>` + legend([key('weight', 'Your weight'), T ? key('trend', 'Trend') : '', goal ? key('goal', 'Goal ' + one(goal) + ' kg') : '']) +
    `<p class="wsub">Now ${one(last)} kg${goal ? ` · ${Math.abs(last - goal) < 0.05 ? 'at your goal' : one(Math.abs(last - goal)) + ' kg to your goal'}` : ''}. ${trend}</p>`;
}
// eaten (bars, Diet) against burned (line, Training: the number's own app), the last 14 days (DIET-163)
function energyChart(E) {
  if (!E || E.hidden) return '';
  if (E.empty) return `<p class="list-head">Eaten and burned</p>${note('Add your height, weight and age in Diet setup to see this.')}`;
  const R = E.days, logged = R.filter((x) => x.eaten > 0), top = Math.max(...R.map((x) => Math.max(x.used, x.eaten)), 1) * 1.1, bw = 340 / R.length, y = (v) => (100 - 100 * v / top).toFixed(1);
  const avg = (k) => Math.round(logged.reduce((s, x) => s + x[k], 0) / logged.length), gap = logged.length ? avg('used') - avg('eaten') : 0;
  const say = logged.length ? `A day, on the ${logged.length === 1 ? '1 day' : logged.length + ' days'} you logged: eaten ${fmt(avg('eaten'))} kcal, burned ${fmt(avg('used'))} kcal, ${gap === 0 ? 'even' : fmt(Math.abs(gap)) + ' kcal ' + (gap > 0 ? 'under' : 'over')}. Burned is an estimate.` : 'Nothing logged in these 14 days yet. Burned is an estimate.';
  const svg = `<svg viewBox="0 0 340 100" width="100%" preserveAspectRatio="none" class="dw-chart" role="img" aria-label="Eaten and burned, last 14 days">` +
    R.map((x, i) => (x.eaten > 0 ? `<rect class="ap-bar" x="${(i * bw + 3).toFixed(1)}" y="${y(x.eaten)}" width="${(bw - 6).toFixed(1)}" height="${(100 * x.eaten / top).toFixed(1)}" rx="1.5"/>` : '')).join('') +
    `<polyline class="ap-burned" points="${R.map((x, i) => (i * bw + bw / 2).toFixed(1) + ',' + y(x.used)).join(' ')}"/></svg>`;
  return `<p class="list-head">Eaten and burned</p>${svg}<p class="ap-axis"><span>${dshort(R[0].date)}</span><span>${dshort(R[R.length - 1].date)}</span></p>${legend([key('eaten', 'Eaten'), key('burned', 'Burned')])}<p class="wsub">${say}</p>`;
}
export function progress(m, D) {
  const P = A(D).prog || [], r = A(D).range || 30, g = m.v.goals, rows = P.slice(-r), top = Math.max(g.calories * 1.3, ...rows.map((x) => x.kcal), 1), bw = 340 / Math.max(rows.length, 1), logged = rows.filter((x) => x.eaten);
  const bars = (val, max, on) => rows.map((x, i) => `<rect x="${(i * bw).toFixed(1)}" y="${(100 - 100 * val(x) / max).toFixed(1)}" width="${Math.max(1, bw - 1.5).toFixed(1)}" height="${(100 * val(x) / max).toFixed(1)}" class="${on(x) ? 'ap-bar' : 'ap-bar ap-bar--miss'}" rx="1.5"/>`).join('');
  const line = (v, max) => `<line class="ap-line" x1="0" x2="340" y1="${(100 - 100 * v / max).toFixed(1)}" y2="${(100 - 100 * v / max).toFixed(1)}"/>`;
  const avg = logged.length ? Math.round(logged.reduce((s, x) => s + x.kcal, 0) / logged.length) : 0, pav = logged.length ? Math.round(logged.reduce((s, x) => s + x.protein, 0) / logged.length) : 0;
  const hit = logged.filter((x) => x.proteinOk).length, ptop = Math.max(g.protein * 1.3, ...rows.map((x) => x.protein), 1);
  const seg = `<div class="seg seg--block" role="radiogroup" aria-label="Range">${[7, 30, 90, 365].map((n) => `<button type="button" role="radio" aria-checked="${n === r}" data-act="d.a.range|${n}">${n === 365 ? '1 year' : n + ' days'}</button>`).join('')}</div>`;
  const chart = (cls, label, inner) => `<svg viewBox="0 0 340 100" width="100%" preserveAspectRatio="none" role="img" aria-label="${label}" class="dw-chart${cls}">${inner}</svg>`;
  return { t: 'Progress', b: seg +
    `<p class="list-head">Calories a day</p>${chart('', `Calories a day for the last ${r} days, goal ${g.calories}`, bars((x) => x.kcal, top, () => true) + line(g.calories, top))}<p class="wsub">${logged.length ? `Average ${fmt(avg)} kcal and ${fmt(pav)} g protein on the ${logged.length === 1 ? '1 day' : logged.length + ' days'} you logged. Dashed line: your goal.` : 'Nothing logged in this range yet.'}</p>` +
    `<p class="list-head">Protein</p><p class="dw-total"><span>Days at protein target</span><b>${hit} of ${logged.length}</b></p>${chart(' ap-protein', `Protein a day: at target on ${hit} of ${logged.length} logged days`, bars((x) => x.protein, ptop, (x) => x.proteinOk) + line(g.protein, ptop))}<p class="wsub">A day counts from ${fmt(g.protein * 0.9)} g, 90 % of your ${fmt(g.protein)} g goal. Grey days fell short.</p>` +
    `<p class="list-head">Weight</p>${weightChart(A(D).weights || [], m.v.targets && m.v.targets.goalWeightKg)}` + energyChart(A(D).energy), f: back('library'), detent: 'large' };
}
// the calorie schedule: a change for each weekday (Monday first), chosen from a list (no typing a minus on a phone keyboard); the week's total shows under it
const SCH = [-600, -500, -400, -300, -200, -100, 0, 100, 200, 300, 400, 500, 600], WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const signed = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + fmt(Math.abs(n));
export function schedule(g) {
  const s = [0, 1, 2, 3, 4, 5, 6].map((i) => Math.round(+((g.sch || {})[i]) || 0)), sum = s.reduce((a, b) => a + b, 0), base = +g.kcal || 0;
  const sel = (i) => `<label class="field"><span class="field-label">${WD[i]}</span><span class="input-wrap"><select class="input" data-ap="gl.sch.${i}" aria-label="${WD[i]}: change to the daily calories">${[...new Set([...SCH, s[i]])].sort((a, b) => a - b).map((v) => `<option value="${v}"${v === s[i] ? ' selected' : ''}>${v ? signed(v) + ' kcal' : 'Same'}</option>`).join('')}</select></span></label>`;
  return `<p class="list-head">Calorie schedule</p><div class="dw-fields dw-sched">${s.map((_, i) => sel(i)).join('')}</div><p class="wsub" role="status">${sum ? 'This week: ' + signed(sum) + ' kcal against ' + fmt(base) + ' a day' : s.some((x) => x) ? 'The same total over the week as ' + fmt(base) + ' a day' : 'Every day: ' + fmt(base) + ' kcal'}</p>`;
}
export function goals(m, D) {
  const g = A(D).gl, f = m.v.targets && m.v.targets.floor;
  return { t: 'Daily goals', sub: 'Your own numbers', b: `<div class="dw-fields">${fld('gl.kcal', 'Calories', g.kcal, { mode: 'numeric', unit: 'kcal', max: 5 })}${fld('gl.protein', 'Protein', g.protein, { mode: 'numeric', unit: 'g', max: 3 })}${fld('gl.carbs', 'Carbs', g.carbs, { mode: 'numeric', unit: 'g', max: 4 })}${fld('gl.fat', 'Fat', g.fat, { mode: 'numeric', unit: 'g', max: 3 })}</div>${schedule(g)}${A(D).glErr ? `<p class="su-hint su-hint--red">${esc(A(D).glErr)}</p>` : ''}${note(f ? 'The minimum Wrenna sets for you is ' + fmt(f) + ' kcal. Check with a doctor or dietitian for a lower goal.' : 'These are your numbers. The weekly check can still suggest changes.')}`, f: back('library') + btn('a.gsave', 'Save', 'btn--primary', 'check') };
}
// ---- Programme menu ----
export function programme(m, D) {
  const M = A(D).menus || { programmes: [] }, d = m.v.date, pg = A(D).pg;
  if (pg) return { t: 'New programme', b: `<div class="dw-fields">${fld('pg.name', 'Name', pg.name, { full: 1, ph: 'Spring block' })}</div><p class="list-head">Phases</p>${pg.phases.map((p, i) => `<div class="dw-fields">${fld('pg.phases.' + i + '.name', 'Phase name', p.name, { full: 1 })}${fld('pg.phases.' + i + '.from', 'From', p.from, { type: 'date', max: 10 })}${fld('pg.phases.' + i + '.to', 'To', p.to, { type: 'date', max: 10 })}${fld('pg.phases.' + i + '.kcal', 'Calories', p.kcal, { mode: 'numeric', unit: 'kcal', max: 4 })}${fld('pg.phases.' + i + '.protein', 'Protein', p.protein, { mode: 'numeric', unit: 'g', max: 3 })}</div>`).join('')}${btn('a.pp.add', 'Add a phase', 'btn--neutral', 'plus')}${A(D).pgErr ? `<p class="su-hint su-hint--red">${esc(A(D).pgErr)}</p>` : ''}`, f: btn('a.pgback', 'Cancel', 'btn--neutral') + btn('a.pgsave', 'Save', 'btn--primary', 'check'), detent: 'large' };
  const cards = M.programmes.map((p) => { const ph = p.phases.find((x) => d >= x.from && d <= x.to), on = M.using === p.id; return `<p class="list-head">${esc(p.name)}${p.link ? ' · linked to ' + esc(p.link.app) : ''}</p><ul class="list" role="list">${p.phases.map((x) => `<li><div class="row dw-static"><span class="row-text"><span class="row-title">${esc(x.name)}${ph && ph.id === x.id ? ' · now' : ''}</span><span class="row-sub">${dfull(x.from)} to ${dfull(x.to)} · ${fmt(x.kcal)} kcal · ${x.protein} g protein</span></span></div></li>`).join('')}</ul><div class="wrow2">${on ? btn('a.pback', 'Put my numbers back', 'btn--neutral', 'undo-2') : ph ? btn('a.puse|' + p.id, 'Use ' + ph.name, 'btn--primary', 'check') : `<button type="button" class="btn btn--s btn--secondary" disabled>No phase today</button>`}${btn('a.pdel|' + p.id, 'Remove', 'btn--plain dw-plain-danger', 'trash-2')}</div>`; }).join('');
  return { t: 'Programme menu', sub: 'Numbers for each phase', b: (cards || note('Attach phases to a programme and Diet follows them. A Training programme can attach its own phases here.')) + (M.using ? note('Your own numbers are saved. Put them back any time.') : ''), f: back('library') + btn('a.pgnew', 'New programme', 'btn--primary', 'plus') };
}
export function backup(m, D) {
  const I = A(D).imp, c = I && I.counts;
  return { t: 'Save or restore', b: `<p class="list-head">Save a copy</p>${note('One file with your foods, recipes, meals, days and goals. It stays on your device. Keep it somewhere private: it holds health information.')}${btn('a.save', 'Save a copy', 'btn--primary', 'download')}<p class="list-head">Restore from a copy</p><label class="field full"><span class="field-label">Choose a file</span><input class="input" type="file" accept="application/json,.json" data-ap-file aria-label="Choose a Diet file"></label>${A(D).impErr ? `<p class="su-hint su-hint--red">${esc(A(D).impErr)}</p>` : ''}${c ? note(`This file has ${c.foods} foods, ${c.recipes} recipes, ${c.meals} meals and ${c.diary} logged items. Restoring adds what is new and updates what matches. Nothing of yours is deleted.`) + btn('a.restore', 'Restore it', 'btn--primary', 'upload') : ''}`, f: back('library') };
}
