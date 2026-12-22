// Progress: Body (weight trend, body details), Training (totals, medals, consistency, strength, volume, recovery, session length, cardio),
// Food (the Energy card, 7-day averages, the way to Diet). Every number comes from the engines; nothing is stored here.
import { addDays } from '../../engines/time/civil.js';
import * as C from './chart.js';
import { volumeHTML } from './insights.js';
import { ic, esc, seg, button, tiles, section, empty, table, select, field, niceDate, dayMonth, plural, num } from './pages-lib.js';

const SEGS = [['body', 'Body'], ['training', 'Training'], ['food', 'Food']];
const MEDAL_ICON = { workouts: 'dumbbell', sets: 'layers', strength: 'trophy', cardioSessions: 'footprints', cardioMinutes: 'timer', streak: 'flame' };
export const ACTIVITY = [['sitting', 'Mostly sitting'], ['feet', 'On your feet sometimes'], ['active', 'On your feet most of the day'], ['veryActive', 'Physical work all day']];
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

async function dietOf(ctx) { try { return ctx.deps.dietEngine ? await ctx.deps.dietEngine() : null; } catch { return null; } }
const setupRec = (ctx) => ctx.m.store.get({ kind: 'goals', id: 'setup' }).catch(() => null);

export async function bodyValues(ctx) {
  const [su, own] = await Promise.all([setupRec(ctx), ctx.engine.getBodyStats ? ctx.engine.getBodyStats() : {}]);
  const year = (su && su.birthYear) || own.birthYear || (own.birthdate ? +own.birthdate.slice(0, 4) : null);
  const map = { desk: 'sitting', onfeet: 'feet' };
  return { heightCm: (su && su.heightCm) || own.heightCm || '', birthYear: year || '', sex: (su && su.sex) || own.sex || '', activity: (su && su.activity) || map[own.activityLevel] || own.activityLevel || 'feet' };
}
// the 7 days up to today, averaged over the days that have food logged (as the old Progress tab did)
export function foodAverages(days) {
  const got = days.filter((d) => d && (d.calories > 0 || d.protein > 0));
  return got.length ? { days: got.length, kcal: Math.round(got.reduce((s, d) => s + d.calories, 0) / got.length), protein: Math.round(got.reduce((s, d) => s + d.protein, 0) / got.length) } : { days: 0 };
}

export async function load(ctx) {
  const seg0 = ctx.S.seg || (ctx.S.seg = 'body'), e = ctx.engine, today = ctx.today;
  if (seg0 === 'body') { const [an, body] = await Promise.all([e.analytics(), bodyValues(ctx)]); if (!ctx.S.form) ctx.S.form = { ...body }; return { an, body }; }
  if (seg0 === 'food') {
    const diet = await dietOf(ctx); let energy = null, avg = { days: 0 };
    if (diet) {
      energy = await diet.energy.forDate(today).catch(() => null);
      avg = foodAverages(await Promise.all(Array.from({ length: 7 }, (_, i) => diet.diary.totals(addDays(today, -i)).catch(() => null))));
    }
    return { energy, avg, diet: !!diet };
  }
  const [an, pr, rec, hist, units] = await Promise.all([e.analytics(), e.progress(), e.recovery({ today }), e.history.load(), e.units.all()]);
  const names = {}; for (const d of hist.lift) for (const x of d.data.exercises || []) if ((x.sets || []).length) { const day = d.data.day; (names[day] = names[day] || new Map()).set(x.name, x.id); }
  const days = DAYS.filter((d) => names[d]);
  if (!days.includes(ctx.S.sday)) ctx.S.sday = days.includes(ctx.m.state.day) ? ctx.m.state.day : days[0];
  const list = ctx.S.sday ? [...names[ctx.S.sday].keys()].sort() : [];
  if (!list.includes(ctx.S.sex)) ctx.S.sex = list[0];
  const points = ctx.S.sex ? await e.strength(ctx.S.sex) : [];
  return { an, pr, rec, days, list, points, unit: (ctx.S.sex && units[names[ctx.S.sday].get(ctx.S.sex)]) || 'kg' };
}

// a table behind a button; hidden until asked for
const asTable = (id, html) => `<div class="tr-more"><button type="button" class="btn btn--neutral btn--s" aria-expanded="false" data-act="tp.tv|${id}"><span>Show as table</span></button><div hidden data-tv="${id}">${html}</div></div>`;
// ---- Body ----
function body(ctx, D) {
  const w = D.an.weightTrend, f = ctx.S.form, last = w[w.length - 1];
  const trend = w.length > 1 ? `<div class="chart">${C.spark(w.slice(-30).map((p) => ({ label: dayMonth(p.x, ctx.today), v: p.y })), { label: 'Weight over your last check-ins', end: dayMonth(last.x, ctx.today) })}</div>` +
    asTable('tw', table('Weight', ['Date', 'kg'], w.slice(-30).reverse().map((p) => [niceDate(p.x, ctx.today), num(p.y)]))) : empty(w.length ? 'One weigh-in so far: ' + num(w[0].y) + ' kg.' : 'No weigh-ins yet.');
  const sexes = [['female', 'Female'], ['male', 'Male']];
  return section('Weight trend', trend, last ? num(last.y) + ' kg' : '') +
    section('Body details', `<div class="tr-grid2">${field('tr-h', 'Height (cm)', f.heightCm, 'inputmode="numeric" data-tpi="heightCm"')}${field('tr-y', 'Year of birth', f.birthYear, 'inputmode="numeric" data-tpi="birthYear"')}</div>` +
      `<div class="fld"><span class="l">Sex</span>${seg('sex', sexes, f.sex, 'Sex')}</div>${select('tr-a', 'Daily activity', 'activity', ACTIVITY, f.activity)}${button('body.save', 'Save body details', 'btn--primary', 'check')}`);
}
// ---- Training ----
function medals(ctx, pr) {
  return section('Medals', `<ul class="tr-medals">${pr.shelf.items.map((c) => `<li class="tr-medal${c.tier ? ' is-' + c.tier : ''}">${ic(MEDAL_ICON[c.key] || 'trophy')}<b>${esc(c.name)}</b><span class="tier">${esc(c.tierLabel)}${c.isNew ? ' · new' : ''}</span><small>${esc(c.statLine)}</small><i class="track" aria-hidden="true"><i style="width:${c.pct}%"></i></i></li>`).join('')}</ul>`, pr.shelf.countText.replace('medaled', 'earned'));
}
export function heatSVG(cells, today) {
  const size = 18, gap = 4, weeks = Math.ceil(cells.length / 7), W = weeks * (size + gap) - gap;
  const rects = cells.map((c, i) => `<rect x="${Math.floor(i / 7) * (size + gap)}" y="${(i % 7) * (size + gap)}" width="${size}" height="${size}" rx="4" class="hm hm${c.level}"><title>${esc(niceDate(c.ds, today) + ': ' + (c.level ? plural(c.level, 'kind') + ' logged' : 'nothing logged'))}</title></rect>`).join('');
  return `<svg class="tr-heat" viewBox="0 0 ${W} ${7 * (size + gap) - gap}" style="max-width:${W * 1.4}px" role="img" aria-label="Days with something logged in the last ${weeks} weeks">${rects}</svg>`;
}
function consistency(ctx, pr) {
  const h = pr.heatmap;
  return section('Consistency', heatSVG(h.cells, ctx.today) + `<p class="tr-legend" aria-hidden="true">Less <i class="hm0"></i><i class="hm1"></i><i class="hm2"></i><i class="hm3"></i> More</p>` +
    tiles([[h.activeDays, 'active days'], [h.current, 'day streak'], [h.longest, 'longest']]), '13 weeks');
}
function strength(ctx, D) {
  if (!D.days.length) return section('Strength', empty('Log a workout to see your top set climb.'));
  const pts = D.points, last = pts[pts.length - 1];
  return section('Strength', `<div class="tr-grid2">${select('tr-sd', 'Day', 'sday', D.days.map((d) => [d, d]), ctx.S.sday)}${select('tr-sx', 'Exercise', 'sexn', D.list.map((n) => [n, n]), ctx.S.sex)}</div>` +
    (pts.length > 1 ? `<div class="chart">${C.spark(pts.slice(-20).map((p) => ({ label: dayMonth(p.x, ctx.today), v: p.y })), { label: ctx.S.sex + ': top set over time', unit: D.unit, end: dayMonth(last.x, ctx.today) })}</div>` +
      asTable('ts', table('Top set', ['Date', D.unit], pts.slice(-20).reverse().map((p) => [niceDate(p.x, ctx.today), num(p.y)]))) : empty(last ? 'One session so far: ' + num(last.y) + ' ' + D.unit + '.' : 'No weighed sets yet.')), 'Top set');
}
function recovery(ctx, D) {
  const r = D.rec, groups = Object.entries(r.vol).sort((a, b) => b[1] - a[1]);
  const flags = r.backToBack.map((b) => `<li class="row">${ic('triangle-alert', 'icon--s')}<span class="row-text"><span class="row-title">${esc(b.groups.join(', '))}</span><span class="row-sub">Two days running: ${esc(niceDate(b.from, ctx.today))} and ${esc(niceDate(b.to, ctx.today))}</span></span></li>`).join('');
  const rows = groups.map(([g, kg]) => `<li class="row"><span class="row-text"><span class="row-title">${esc(g)}</span><span class="row-sub">${plural((r.days[g] || []).length, 'day')}</span></span><span class="tr-v">${num(Math.round(kg))} kg</span></li>`).join('');
  return section('Muscle recovery', groups.length ? `<ul class="list">${rows}</ul>${flags ? `<ul class="list">${flags}</ul>` : ''}` : empty('Nothing lifted in the last 7 days.'), '7 days');
}
function sessions(ctx, s) {
  const w = s.weeks.slice(-6);
  return section('Session length', s.empty ? empty('No timed sessions yet.') : `<div class="chart">${C.bars(w.map((x) => ({ label: dayMonth(x.week), v: x.avgMin })), { label: 'Average minutes per session by week', fmt: (v) => String(Math.round(v)) })}</div>`, s.empty ? '' : s.chip.replace(' · ', ', '));
}
function cardio(ctx, c) {
  if (!c.sessions) return section('Cardio', empty('No cardio logged yet.'));
  const n = c.weekly.labels.length, from = Math.max(0, n - 6), of = (a) => a.slice(from).map((v, i) => ({ label: dayMonth(c.weekly.labels[from + i]), v }));
  return section('Cardio', tiles([[num(c.sessions), 'sessions'], [num(c.minutes), 'minutes'], [num(c.activeKcal), 'active kcal'], [c.topMachine, 'most used']]) +
    `<p class="tr-sub">Minutes each week</p><div class="chart">${C.bars(of(c.weekly.minutes), { label: 'Cardio minutes by week', fmt: (v) => String(Math.round(v)) })}</div>` +
    `<p class="tr-sub">Active kcal each week</p><div class="chart">${C.bars(of(c.weekly.kcal), { label: 'Cardio active calories by week', fmt: (v) => String(Math.round(v)) })}</div>`);
}
function training(ctx, D) {
  const t = D.an.totals, vol = D.rec.tonnage.length ? volumeHTML({ tr: D.rec }, ctx.S.vol || 0).replace(/data-act="t\./g, 'data-act="tp.') : empty('Nothing lifted yet.');
  return section('Totals', tiles([[num(t.days), 'check-ins'], [num(t.workouts), 'workouts'], [num(t.sets), 'sets']])) + medals(ctx, D.pr) + consistency(ctx, D.pr) + strength(ctx, D) +
    section('Volume', vol) + recovery(ctx, D) + sessions(ctx, D.pr.sessions) + cardio(ctx, D.an.cardio);
}
// ---- Food ----
export function energyCard(e) {
  if (!e || e.hidden) return '';
  if (e.empty) return section('Energy today', empty(e.label + ' in Diet to see your energy.') + button('diet', 'Set up Diet', 'btn--neutral', 'apple'));
  const b = e.bars, pct = (x) => (x * 100).toFixed(1) + '%', part = (w, cls) => `<span class="${cls}" style="width:${pct(w)}"></span>`;
  const head = e.kind === 'even' ? 'Even' : num(e.big), unit = e.kind === 'deficit' ? 'kcal under today' : e.kind === 'surplus' ? 'kcal over today' : 'today';
  const row = (r, i) => `<li class="row"><i class="sw k${i}" aria-hidden="true"></i><span class="row-text"><span class="row-title">${esc(r.label)}</span><span class="row-sub" data-info="${i}" hidden>${esc(r.info)}</span></span><span class="tr-v ${i === 3 ? 'is-diet' : 'is-trn'}">${num(r.kcal)}</span><button type="button" class="icon-btn" data-act="tp.info|${i}" aria-expanded="false" aria-label="What is ${esc(r.label)}">${ic('info', 'icon--s')}</button></li>`;
  return section('Energy today', `<p class="tr-big"><b>${head}</b><span>${unit}</span></p><p class="tr-status">${esc(e.statusLabel)}${e.remaining != null && e.vsGoal !== 'none' ? ' · ' + num(e.remaining) + ' kcal left of your target' : ''}</p>` +
    `<div class="tr-bars" role="img" aria-label="Energy used ${num(e.used)}, food eaten ${num(e.eaten)}"><div><span>Energy used</span><span class="t">${part(b.used.atRest, 'k0')}${part(b.used.moving, 'k1')}${part(b.used.workouts, 'k2')}</span></div>` +
    `<div><span>Food eaten</span><span class="t">${part(b.eaten, 'k3')}${e.gap > 0 ? `<span class="gap" style="width:${pct(b.gap)}"></span>` : ''}</span></div></div><ul class="list">${e.rows.map(row).join('')}</ul><p class="tr-sub">${esc(e.sum)}. ${esc(e.note)}</p>`);
}
function food(ctx, D) {
  if (!D.diet) return section('Food', empty('Diet is not available.'));
  const a = D.avg;
  return energyCard(D.energy) + section('Last 7 days', a.days ? tiles([[num(a.kcal) + ' kcal', 'calories a day'], [num(a.protein) + ' g', 'protein a day']]) : empty('No meals logged in the last 7 days.'), a.days ? plural(a.days, 'day') + ' logged' : '') +
    button('diet', 'Log food in Diet', 'btn--primary', 'apple');
}

export function render(ctx, D) {
  if (!D) return '';
  const s = ctx.S.seg;
  return seg('seg', SEGS, s, 'Progress sections') + `<div class="tr-cols">${s === 'body' ? body(ctx, D) : s === 'food' ? food(ctx, D) : training(ctx, D)}</div>`;
}

export const acts = {
  seg: async (ctx, v) => { ctx.S.seg = v; ctx.S.form = null; ctx.body.scrollTop = 0; await ctx.reload(); },
  sex: (ctx, v) => { ctx.S.form.sex = v; ctx.redraw(); },
  volview: (ctx, v) => { ctx.S.vol = +v; ctx.redraw(); },
  tv: (ctx, id, el) => { const t = ctx.body.querySelector(`[data-tv="${id}"]`), o = el.getAttribute('aria-expanded') === 'true'; el.setAttribute('aria-expanded', String(!o)); t.hidden = o; el.firstElementChild.textContent = o ? 'Show as table' : 'Hide table'; },
  info: (ctx, i, el) => { const p = ctx.body.querySelector(`[data-info="${i}"]`); p.hidden = !p.hidden; el.setAttribute('aria-expanded', String(!p.hidden)); },
  'body.save': async (ctx) => {
    const f = ctx.S.form, h = parseFloat(f.heightCm) || null, y = parseInt(f.birthYear, 10) || null, now = +ctx.today.slice(0, 4);
    if (h != null && (h < 90 || h > 250)) return ctx.say('Height should be 90 to 250 cm', null, 'error');
    if (y != null && (y < now - 110 || y > now - 5)) return ctx.say('Check the year of birth', null, 'error');
    const st = ctx.m.store, before = await ctx.engine.getBodyStats(), su = await setupRec(ctx);
    const map = { sitting: 'desk', feet: 'onfeet', active: 'active', veryActive: 'active' };
    await ctx.engine.saveBodyStats({ heightCm: h, birthYear: y, birthdate: null, sex: f.sex || null, activityLevel: map[f.activity] });
    // Diet's setup is the source of the Energy card: keep it in step when it exists
    const patch = su ? Object.fromEntries(Object.entries({ heightCm: h, birthYear: y, sex: f.sex || null, activity: f.activity }).filter(([, v]) => v)) : null;
    if (patch) await st.update({ kind: 'goals', id: 'setup' }, patch);
    await ctx.changed();
    ctx.say('Body details saved', async () => { await ctx.engine.saveBodyStats(before); if (su) await st.update({ kind: 'goals', id: 'setup' }, { heightCm: su.heightCm ?? null, birthYear: su.birthYear ?? null, sex: su.sex ?? null, activity: su.activity ?? null }); ctx.S.form = null; });
  },
};
export function input(ctx, k, el) { ctx.S.form[k] = el.value; }
export function change(ctx, k, el) {
  if (k === 'activity') ctx.S.form.activity = el.value;
  if (k === 'sday') { ctx.S.sday = el.value; ctx.S.sex = null; ctx.reload(); }
  if (k === 'sexn') { ctx.S.sex = el.value; ctx.reload(); }
}
