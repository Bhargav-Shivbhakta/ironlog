// The laptop screens of Diet (701 px and up), after design/laptop-pages-b.html: Day, Meals, Recipes, a recipe, Cook together, Progress and the empty day.
// Each returns {b (the screen), r (the header's right side)}. They draw the same data as the sheets and use the same data-act controls.
import { ic, esc, fmt, btn, tk, amt } from './html.js';
import { timeText } from '../../core/ui/time-text.js';
import { dayShort, dayLong } from './widget-views.js';
import { sum, recipeServingN, potPlateG, isPot, ALLERGENS, netCarbs, trendLine } from '../../engines/diet/index.js';
import { addDays, weekday } from '../../engines/time/civil.js';
import { compute } from './cook-app.js';
import * as sheetCook from './cook-app.js';

const at = (d, o) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' });
const short = (d) => at(d, { day: 'numeric', month: 'short' });
const nav = (label, act, aria, jump) => `<span class="dk-nav"><button type="button" class="icon-btn" data-act="d.${act}|-1" aria-label="Previous ${aria}">${ic('chevron-left', 'icon--s')}</button>${jump ? `<button type="button" class="dk-label" data-act="d.sheet|${jump}">${label}</button>` : `<span class="dk-label">${label}</span>`}<button type="button" class="icon-btn" data-act="d.${act}|1" aria-label="Next ${aria}">${ic('chevron-right', 'icon--s')}</button></span>`;
const pri = (act, label, icn) => btn(act, label, 'btn--primary', icn), sec = (act, label, icn) => btn(act, label, 'btn--neutral', icn), pl = (act, label, icn) => btn(act, label, 'btn--plain', icn);
const bar = (p, label) => `<span class="dk-bar" role="img" aria-label="${label}"><i style="width:${Math.max(0, Math.min(100, p * 100)).toFixed(0)}%"></i></span>`;
const ring = (p, size, label) => { const r = 44, c = 2 * Math.PI * r; return `<svg class="dk-ring" width="${size}" height="${size}" viewBox="0 0 100 100" role="img" aria-label="${label}"><circle cx="50" cy="50" r="${r}" class="tr"/><circle cx="50" cy="50" r="${r}" class="vl" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - Math.max(0, Math.min(1, p || 0)))).toFixed(1)}" transform="rotate(-90 50 50)"/></svg>`; };
const head = (t, extra) => `<div class="dk-st"><h4>${t}</h4>${extra || ''}</div>`;
const group = (rows, cls = '') => `<ul class="dk-gl ${cls}" role="list">${rows.join('')}</ul>`;
const gr = (t, s, trail, lead = '') => `<li class="dk-gr">${lead}<span class="dk-tx"><b>${t}</b>${s ? `<span>${s}</span>` : ''}</span>${trail || ''}</li>`;
const go = (act, icn, t, s) => `<li><button type="button" class="dk-gr" data-act="d.${act}">${ic(icn, 'icon--s')}<span class="dk-tx"><b>${t}</b>${s ? `<span>${s}</span>` : ''}</span>${ic('chevron-right', 'icon--s')}</button></li>`;
const chip = (t, cls = '', icn = '') => `<span class="dk-chip ${cls}">${icn ? ic(icn, 'icon--s') : ''}${t}</span>`;
const algName = (k) => (ALLERGENS.find((a) => a.key === k) || {}).label || k;
const algOf = (m, items) => [...new Set((items || []).flatMap((i) => (m.food(i.foodId) || {}).allergens || []))].map(algName);
const macrosOf = (m, id) => m.nOfItems(m.itemsOfEntry(id));

// ---------- Day ----------
export function dayScreen(m, D) {
  const v = m.v, g = v.goals, t = v.t, left = v.left;
  const r = nav(`${v.off === 0 ? 'Today, ' : ''}${at(v.date, { weekday: 'short', day: 'numeric', month: 'short' })}`, 'day', 'day', 'week') +
    `<button type="button" class="icon-btn" data-act="d.menu" aria-haspopup="menu" aria-label="More Diet actions">${ic('ellipsis')}</button>` + pri('sheet|log', 'Log food', 'plus');
  if (!v.hasTargets && !v.count) return { r, b: emptyScreen('Set up Diet', 'Set a target and plan your meals.', sec('sheet|log', 'Log food', 'plus') + pri('setup', 'Set up Diet', 'target'), []) };
  if (!v.count) return { r, b: emptyScreen('Nothing logged ' + (v.off === 0 ? 'today' : 'on this day'), 'Log what you eat, or let Diet plan the day from your recipes and pantry.', sec('wplan', 'Plan my day') + pri('sheet|log', 'Log food', 'plus'),
    [go('wcopy', 'copy-plus', 'Copy the day before'), go('x.open|scan', 'scan-barcode', 'Scan a barcode'), go('x.open|label', 'camera', 'Photo of a label', D.svc && D.svc.photo ? '' : 'Turn on in Diet settings')]) };
  const next = v.next, mac = [['Protein', t.protein, g.protein], ['Carbs', t.carbs, g.carbs], ['Fat', t.fat, g.fat], ['Fibre', t.fiber, v.ref.fiber]].concat(v.keto ? [['Net carbs', netCarbs(t), v.keto.limit]] : []);
  const meal = (x) => {
    const n = macrosOf(m, x.id), who = x.extra ? x.name : x.slot, state = x.status === 'eaten' ? `<span class="dk-ok">${ic('check', 'icon--s')}Eaten</span>` : x.status === 'skipped' ? '<span class="dk-muted">Skipped</span>' : '';
    const more = `<button type="button" class="icon-btn" data-act="d.sheet|meal|${x.id}" aria-label="Change ${esc(who)}">${ic('ellipsis', 'icon--s')}</button>`;
    const acts = x.status !== 'planned' ? state + btn('unrow|' + x.id, 'Undo', 'btn--plain', '') + more
      : next && next.id === x.id ? btn('eat|' + x.id, 'Ate it', 'btn--primary', '', 'Ate ' + who.toLowerCase()) + btn('sheet|meal|' + x.id, 'Swap', 'btn--neutral', '', 'Swap ' + who.toLowerCase()) + btn('skip|' + x.id, 'Skip', 'btn--neutral', '', 'Skip ' + who.toLowerCase())
        : btn('eat|' + x.id, 'Ate it', 'btn--neutral', '', 'Ate ' + who.toLowerCase()) + more;
    return `<li class="dk-meal"><time>${esc(x.time || '')}</time><button type="button" class="dk-mtx" data-act="d.sheet|meal|${x.id}" aria-label="${esc(who)}: details"><b>${esc(x.extra ? 'Extra' : x.slot)}</b><span class="nm">${esc(x.extra ? x.name : x.detail || x.name)}</span><span>${fmt(x.kcal)} kcal, ${fmt(n.protein)} g protein${x.status === 'planned' ? ', planned' : ''}</span></button><span class="dk-acts">${acts}</span></li>`;
  };
  const e = D.energy && !D.energy.hidden ? D.energy : null;
  const energy = !e ? '' : `<section class="dk-cd">${head('Energy', '<span class="m">Eaten and burned</span>')}${e.empty ? `<p class="dk-p">${esc(e.label)}. Add your height, weight and age in Diet setup.</p>${sec('setup', 'Set up Diet', 'target')}`
    : `<div class="dk-pair"><p class="dk-mn">${fmt(e.eaten)}<span>Eaten</span></p><p class="dk-mn">${fmt(e.used)}<span>Burned</span></p></div><p class="dk-p">${e.rows.slice(0, 3).map((x) => esc(x.label) + ' ' + fmt(x.kcal)).join(', ')}.</p>${pl('sheet|day', 'Why?')}`}</section>`;
  const train = v.trainProposal && !v.trainNote ? `<section class="dk-cd dk-acc" aria-label="Training day"><p class="dk-p"><b>Training day</b><br>${esc(v.trainProposal)}</p><div class="dk-row">${pri('train.use', 'Use it')}${sec('train.no', 'Not today')}</div></section>` : '';
  const notes = [v.trainNote, v.fasterLine].filter(Boolean).map((x) => `<p class="dk-cd dk-p" role="status">${esc(x)}</p>`).join('') + (v.openProposal ? `<section class="dk-cd dk-acc"><p class="dk-p">Weekly check: a change to your target is waiting.</p>${pri('sheet|weekly', 'Look')}</section>` : '');
  const habits = `<div>${head('Habits', pl('sheet|habits', v.habits.length ? 'Edit' : 'Add one'))}${v.habits.length ? group(v.habits.map((h) => gr(esc(h.name), `${h.streak} ${h.streak === 1 ? 'day' : 'days'} in a row`, '', tk('habit|' + h.id, h.on, (h.on ? 'Untick ' : 'Tick ') + h.name)))) : ''}</div>`;
  const low = (v.lows || []).filter((x) => !x.listed).slice(0, 3);
  const pantry = `<div>${head('Running low', pl('sheet|pantry', 'Pantry'))}${low.length ? group(low.map((x) => gr(esc(x.name), x.status === 'finished' ? 'None left' : 'Low', btn('x.addlow|' + x.pid, 'Add to list', 'btn--neutral', 'shopping-basket', 'Add ' + x.name + ' to my list')))) : '<p class="dk-p">Nothing is running low.</p>'}</div>`;
  const b = `<div class="dk-cols"><div class="dk-col">
    <div class="dk-hero"><button type="button" class="dw-tap" data-act="d.sheet|day" aria-label="Show the whole day">${ring(t.calories / g.calories, 132, fmt(t.calories) + ' of ' + fmt(g.calories) + ' kcal eaten')}</button><div class="dk-grow"><p class="dk-hn">${fmt(Math.abs(left))}<small>${left < 0 ? 'kcal over' : 'kcal left'}</small></p><p class="dk-sub">${fmt(t.calories)} eaten of ${fmt(g.calories)}.${next ? ` ${esc(next.slot)} is next${next.time ? ', at ' + esc(timeText(next.time) || next.time) : ''}.` : ''}</p>
      <div class="dk-mac">${mac.map(([l, a, b2]) => `<div><b>${l}</b><span>${fmt(a)}<small> of ${fmt(b2)} g</small></span>${bar(a / b2, l + ' ' + fmt(a) + ' of ' + fmt(b2) + ' g')}</div>`).join('')}</div></div></div>
    ${head('Meals', pl('wcopy', 'Copy yesterday', 'copy-plus'))}<ul class="dk-cd dk-meals" role="list">${v.rows.map(meal).join('')}</ul>
    <div class="dk-row">${v.hasWhey ? sec('whey', esc(v.pinName), 'pin') : ''}${pl('sheet|log', 'Log food', 'plus')}${D.svc && D.svc.photo ? pl('x.open|photo', 'Photo of a meal', 'camera') : ''}${pl('x.open|scan', 'Scan a barcode', 'scan-barcode')}${v.planned.length ? pl('logall', `Log ${v.planned.length} planned`, 'list-checks') : ''}</div>
  </div><aside class="dk-side" aria-label="Today at a glance">${notes}${energy}${train}${v.lines || ''}${habits}${pantry}</aside></div>`;
  return { r, b };
}
export function emptyScreen(title, text, buttons, rows) {
  return `<div class="dk-empty"><span class="dk-tile">${ic('apple')}</span><h4>${title}</h4><p>${text}</p><div class="dk-row">${buttons}</div>${rows.length ? group(rows) : ''}</div>`;
}

// ---------- Meals: the week by slot ----------
export function mealsScreen(m, D) {
  const mine = m.S.meals.filter((x) => x.profileId === m.me).sort((a, b) => minutes(a.time) - minutes(b.time)), v = m.v;
  const mon = addDays(v.date, -((weekday(v.date) + 6) % 7)), dates = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(mon, i)), now = D.today;
  const r = nav(`${mon <= now && now <= dates[6] ? 'This week, ' : ''}${at(mon, { day: 'numeric' })} to ${short(dates[6])}`, 'wk', 'week', 'week') + sec('buyall', 'Add to Grocery', 'shopping-basket') + pri('sheet|plan', 'Plan my week', 'cooking-pot');
  let kc = 0, pr = 0, cost = 0, days = new Set();
  const cell = (meal, d) => {
    const e = (m.S.diary || []).find((x) => x.date === d && x.profileId === m.me && x.mealId === meal.id);
    const items = e ? (e.consumption || []).map((c) => ({ ...c, f: m.food(c.foodId) })).filter((x) => x.f) : [];
    const planned = !e && d >= now ? m.recipesForMeal(meal)[0] : null;
    const list = items.length ? items.map((i) => ({ foodId: i.foodId, qty: i.qty, unit: i.f.unit })) : planned ? planned.items : [];
    const n = list.length && !(e && e.status === 'skipped') ? sum(m.S, list) : null;
    if (n) { kc += n.calories; pr += n.protein; days.add(d); for (const i of list) { const f = m.food(i.foodId); if (f && f.price > 0 && f.basis > 0) cost += (f.price * i.qty) / f.basis; } }
    const text = e && e.status === 'skipped' ? 'Skipped' : items.length ? items[0].f.name + (items.length > 1 ? ' +' + (items.length - 1) : '') : planned ? planned.name : d < now ? 'Not logged' : 'Not planned';
    return `<td${d === now ? ' class="now"' : ''}><button type="button" data-act="d.slot.open|${meal.id}" aria-label="${esc(meal.slot)}, ${dayLong(d)}: ${esc(text)}">${esc(text)}<small>${n ? fmt(n.calories) + ' kcal' : ''}</small></button></td>`;
  };
  if (!mine.length) return { r, b: emptyScreen('No meals yet', 'Add the meals of your day, then plan the week.', pri('sheet|slots', 'Meal slots', 'plus'), []) };
  const table = `<div class="dk-week"><table aria-label="Meal plan"><thead><tr><td></td>${dates.map((d) => `<th scope="col"${d === now ? ' class="now"' : ''}>${at(d, { weekday: 'short' })} ${at(d, { day: 'numeric' })}${d === now ? ', today' : ''}</th>`).join('')}</tr></thead><tbody>${mine.map((meal) => `<tr><th scope="row">${esc(meal.slot)}</th>${dates.map((d) => cell(meal, d)).join('')}</tr>`).join('')}</tbody></table></div>`;
  const n = days.size || 1, figs = `<div class="dk-figs">${cost > 0 ? `<p class="dk-mn">$${cost.toFixed(2)}<small>for the week</small><span>About $${(cost / n).toFixed(2)} a day, from your prices</span></p>` : ''}<p class="dk-mn">${fmt(kc / n)}<small>kcal a day</small><span>Aim ${fmt(v.goals.calories)}</span></p><p class="dk-mn">${fmt(pr / n)}<small>g protein</small><span>Aim ${fmt(v.goals.protein)} g</span></p></div>`;
  return { r, b: figs + table + `<div class="dk-row">${sec('sheet|slots', 'Meal slots', 'settings')}${sec('sheet|weekly', 'Weekly check', 'clipboard-check')}<span class="dk-muted dk-right">Click a meal to change its time and recipes.</span></div>` };
}
const minutes = (s) => { const x = /(\d+):(\d+)\s*([AP]M)?/i.exec(s || ''); if (!x) return 9999; let h = +x[1]; if (x[3]) h = (h % 12) + (/p/i.test(x[3]) ? 12 : 0); return h * 60 + +x[2]; };

// ---------- Recipes ----------
const per = (m, r) => { const t = sum(m.S, r.items.map((i) => ({ ...i, qty: +i.qty || 0 }))), k = Math.max(1, +r.servings || 1); return { kcal: t.calories / k, protein: t.protein / k, carbs: t.carbs / k, fat: t.fat / k }; };
const plates = (r) => (r.batch && r.batch.on ? Math.max(1, (+r.batch.days || 1) * (+r.batch.perDay || 1)) : Math.max(1, +r.servings || 1));
export function recipesScreen(m, D) {
  const q = (D.app.rq || '').toLowerCase(), f = D.rfilter || 'all';
  const rs = m.S.recipes.filter((x) => (!q || x.name.toLowerCase().includes(q)) && (f !== 'pots' || (x.batch && x.batch.on)) && (f !== 'protein' || per(m, x).protein >= 25));
  const r = `<label class="dk-search">${ic('search', 'icon--s')}<input data-ap="rq" value="${esc(D.app.rq || '')}" placeholder="Search recipes" aria-label="Search recipes" autocomplete="off"></label>` + pri('a.recipe|', 'New recipe', 'plus');
  const tab = (k, t) => `<button type="button" class="dk-chip${f === k ? ' on' : ''}" aria-pressed="${f === k}" data-act="d.x.rf|${k}">${t}</button>`;
  const cards = rs.map((x) => { const n = per(m, x), pot = x.batch && x.batch.on, g = pot && x.batch.cookedG > 0 ? Math.round(x.batch.cookedG / plates(x)) : 0;
    return `<li><button type="button" class="dk-rcp" data-act="d.x.rv|${x.id}"><span class="im">${ic(pot ? 'cooking-pot' : 'chef-hat')}</span><span class="bd"><b>${esc(x.name)}</b><span>${pot ? 'Big pot, ' + plates(x) + ' plates' : plates(x) + (plates(x) === 1 ? ' serving' : ' servings')}</span><span>${g ? g + ' g cooked a plate, ' : ''}${fmt(n.kcal)} kcal, ${fmt(n.protein)} g protein</span><span class="tgs">${algOf(m, x.items).map((a) => chip(esc(a))).join('')}</span></span></button></li>`; }).join('');
  return { r, b: `<div class="dk-row">${tab('all', 'All')}${tab('pots', 'Big pots')}${tab('protein', 'High protein')}<button type="button" class="dk-chip" data-act="d.sheet|foods">Ingredients</button><button type="button" class="dk-chip" data-act="d.sheet|importer">Import</button><span class="dk-muted dk-right">${m.S.recipes.length} recipes, ${m.S.foods.length} ingredients</span></div>` +
    `<div data-aregion="recipes">${rs.length ? `<ul class="dk-rc" role="list">${cards}</ul>` : `<p class="dk-p">${m.S.recipes.length ? 'Nothing found.' : 'No recipes yet. Make your first one.'}</p>`}</div>` };
}
export function recipeScreen(m, D) {
  const x = m.S.recipes.find((y) => y.id === D.rview.id); if (!x) return recipesScreen(m, D);
  const n = per(m, x), pot = x.batch && x.batch.on, g = pot && x.batch.cookedG > 0 ? Math.round(x.batch.cookedG / plates(x)) : 0, al = algOf(m, x.items);
  let cost = 0, priced = true; for (const i of x.items) { const f = m.food(i.foodId); if (f && f.price > 0 && f.basis > 0) cost += (f.price * i.qty) / f.basis; else priced = false; }
  const r = sec('x.redit|' + x.id, 'Edit', 'pencil') + sec('x.rshop|' + x.id, 'Add to Grocery', 'shopping-basket') + pri('x.rlog|' + x.id, 'Log a plate', 'plus');
  const rows = x.items.map((i) => { const f = m.food(i.foodId), st = f && D.rview.pantry && D.rview.pantry[f.id]; const where = st ? (st.onHand > 0 ? 'In the pantry' : 'Not in the pantry') : ''; const a = f ? (f.allergens || []).map(algName) : [];
    return gr(esc(f ? f.name : i.foodId), a.length ? 'Contains ' + esc(a.join(', ').toLowerCase()) : where, `${a.length ? chip(esc(a.join(', ')), 'wn', 'circle-alert') : ''}<span class="dk-v">${f ? amt(f, +i.qty) : esc(i.qty + ' ' + i.unit)}</span>`); });
  const meals = [...new Set(m.S.meals.filter((y) => y.profileId === m.me && (y.recipeIds || []).includes(x.id)).map((y) => y.slot))];
  const house = (D.rview.house || []).length ? `<section class="dk-cd">${head('Plates for the household')}${group(D.rview.house.map((p) => { const v2 = recipeServingN(m.S, x, p.uid), gg = isPot(x) ? potPlateG(m.S, x, p.uid) : 0; return gr(esc(p.name), fmt(v2.calories) + ' kcal', `<span class="dk-v">${gg > 0 ? fmt(gg) + ' g' : ''}</span>`, `<span class="dk-av" aria-hidden="true">${esc(p.name.slice(0, 1))}</span>`); }))}</section>` : '';
  const b = `<div class="dk-cols dk-360"><div class="dk-col"><div><h4 class="dk-h2" tabindex="-1">${esc(x.name)}</h4><p class="dk-sub">${pot ? `Big pot.${x.batch.cookedG > 0 ? ' Makes ' + fmt(x.batch.cookedG) + ' g cooked,' : ''} about ${plates(x)} plates.` : plates(x) + (plates(x) === 1 ? ' serving.' : ' servings.')}</p></div>
    <div class="dk-figs">${g ? `<p class="dk-hn">${g}<small>g a plate</small><span>Weigh the cooked food</span></p>` : ''}<p class="dk-mn">${fmt(n.kcal)}<span>kcal a ${pot ? 'plate' : 'serving'}</span></p><p class="dk-mn">${fmt(n.protein)} g<span>Protein</span></p>${priced && cost > 0 ? `<p class="dk-mn">$${(cost / plates(x)).toFixed(2)}<span>A ${pot ? 'plate' : 'serving'}</span></p>` : ''}</div>
    ${head('Ingredients', `<span class="m">For the whole ${pot ? 'pot' : 'recipe'}</span>`)}${group(rows)}</div>
    <aside class="dk-side" aria-label="About this recipe">${house}${group([gr('Meal slot', '', `<span class="dk-v">${meals.length ? esc(meals.join(', ')) : 'None'}</span>`), gr('Allergens', al.length ? '' : 'Check the packs', `<span class="dk-v">${al.length ? esc(al.join(', ')) : 'None listed'}</span>`), gr('Method', x.method ? esc(x.method) : 'Not written', '')])}${group([go('x.share|' + x.id, 'users', 'Send this recipe'), go('a.yield|' + x.id, 'scale', 'Cooking yield')])}</aside></div>`;
  return { r, b, back: true };
}

// ---------- Cook together ----------
// the pot: who gets how much, a guest's share and what is left over
export function potShares(m, C, rec) {
  const pot = isPot(rec), made = pot ? +rec.batch.cookedG || 0 : +rec.servings || 0;
  const shares = C.people.map((p, i) => ({ name: p.name, guest: !(p.me || p.household), n: pot ? Math.round(p.me || p.household ? potPlateG(m.S, rec, p.me ? m.me : p.id) : made / plates(rec)) : +((C.portions[i] || {}).servings) || 0 }));
  const used = shares.reduce((s, x) => s + x.n, 0);
  return { shares, used, left: Math.max(0, Math.round((made - used) * 10) / 10), made: Math.max(made, used), unit: pot ? ' g' : '' };
}
// the household plates that can be logged: my own, and another person's when they gave me Diet edit
export const platePeople = (C) => C.people.map((p, i) => ({ person: p.me ? null : p.id, name: p.name, servings: (C.portions[i] || {}).servings || 1, ok: !!(p.me || (p.household && C.editable[p.id])) })).filter((x) => x.ok);
function potCard(m, D, C, P, rec) {
  const S = potShares(m, C, rec), cls = (i) => (S.shares[i].guest ? 'gs' : 'p' + (i % 3)), n = platePeople(C).length;
  const bar = S.used ? `<div class="dk-split" role="img" aria-label="${esc(S.shares.map((x) => x.name + ' ' + x.n + S.unit).concat(S.left ? [S.left + S.unit + ' left over'] : []).join(', '))}">${S.shares.map((x, i) => `<i style="flex:${x.n}" class="${cls(i)}"></i>`).join('')}${S.left ? `<i style="flex:${S.left}" class="left"></i>` : ''}</div>
    <p class="dk-legend dk-wrap">${S.shares.map((x, i) => `<span><i class="eat ${cls(i)}"></i>${esc(x.name)}, ${fmt(x.n)}${S.unit}${x.guest ? ', guest' : ''}</span>`).join('')}${S.left ? `<span><i class="eat left"></i>${fmt(S.left)}${S.unit} left over</span>` : ''}</p>` : '';
  const label = n < 2 ? 'Log my plate' : n === 2 ? 'Log both plates' : 'Log all plates';
  return `<section class="dk-cd">${head('The pot', S.made ? `<span class="m">${fmt(S.made)}${S.unit ? S.unit : S.made === 1 ? ' serving' : ' servings'}</span>` : '')}${bar}<div class="dk-row">${pri('x.cstart', 'Start cooking', 'chef-hat')}${sec('x.plates', label, 'check')}${D.ports && D.ports.grocery ? sec('a.cshop', 'Add to Grocery', 'shopping-basket') : ''}</div></section>`;
}
// while cooking: the method step by step and the ingredients, nothing else
export const stepsOf = (method) => String(method || '').split(/\n+|(?<=[.!?])\s+(?=[A-Z0-9])/).map((x) => x.replace(/^\s*\d+[.)]\s*/, '').trim()).filter(Boolean).slice(0, 40);
function cookingScreen(m, C, rec, ing) {
  const done = C.steps || {}, list = stepsOf(rec.method);
  const steps = list.length ? group(list.map((t, i) => `<li><button type="button" class="dk-gr" data-act="d.x.cstep|${i}" aria-pressed="${!!done[i]}">${ic(done[i] ? 'square-check-big' : 'square', 'icon--s')}<span class="dk-tx"><b>${esc(t)}</b></span></button></li>`)) : '<p class="dk-p">No method written for this recipe.</p>';
  return { r: pri('x.cstop', 'Done cooking', 'check'), b: `<div class="dk-row"><span class="dk-tile">${ic('cooking-pot')}</span><h4 class="dk-h2" tabindex="-1">${esc(rec.name)}</h4></div><div class="dk-cols dk-320"><div class="dk-col">${head('Method')}${steps}</div><aside class="dk-side" aria-label="Ingredients">${ing}</aside></div>` };
}
export function cookScreen(m, D) {
  const C = D.app.cook, P = C.people, all = C.res ? [...C.res.ok, ...C.res.maybe, ...C.res.blocked] : [], sel = all.find((x) => x.recipeId === C.sel);
  const whole = sheetCook.cook(m, D).b;                 // the meal chips, each person's recipes, guests and the checks are the same controls as on the phone
  const r = `<span class="dk-label">${C.slot ? esc(C.slot) + ', ' : ''}${at(D.today, { weekday: 'short', day: 'numeric', month: 'short' })}</span>` + sec(C.guest ? 'a.cgo' : 'a.cg.new', C.guest ? 'Check recipes' : 'Add a person', C.guest ? 'search' : 'user-plus');
  const all2 = `<details class="dk-more" data-dk-more${D.cookMore !== false || !sel ? ' open' : ''}><summary data-act="d.x.cmore">Meal, recipes, guests and allergy answers</summary><div class="dk-form">${whole}${sec('a.cgo', 'Check recipes', 'search')}</div></details>`;
  if (!sel || !C.portions) return { r, b: all2 };
  const rec = m.S.recipes.find((x) => x.id === C.sel) || { name: sel.name, items: [] };
  const found = sel.per.filter((x) => x.level !== 'none' && x.level !== 'confirm'), t = C.ticks || {}, lines = (C.shop && C.shop.lines) || [];
  const cards = P.map((p, i) => { const po = C.portions[i] || {}, n = recipeServingN(m.S, rec, p.me ? m.me : p.id), k = po.servings != null && !(isPot(rec)) ? po.servings : 1;
    return `<section class="dk-cd"><div class="dk-row"><span class="dk-av" aria-hidden="true">${esc(p.name.slice(0, 1))}</span><h4>${esc(p.name)}</h4></div><p class="dk-mn">${isPot(rec) ? (p.me || p.household ? fmt(potPlateG(m.S, rec, p.me ? m.me : p.id)) + ' g' : 'Guest') : k + (k === 1 ? ' serving' : ' servings')}<span>${fmt(n.calories * k)} kcal, ${fmt(n.protein * k)} g protein</span></p><div class="dk-row">${isPot(rec) ? '' : sec('x.ck|' + i + '|-1', 'Less', 'minus') + sec('x.ck|' + i + '|1', 'More', 'plus')}${p.me || p.household ? '' : pl('a.cp.del|' + i, 'Remove ' + esc(p.name))}</div></section>`; }).join('');
  const pot = potCard(m, D, C, P, rec);
  const conf = P.filter((p) => p.confirm), warn = found.map((x) => `<section class="dk-cd dk-acc"><p class="dk-p"><b>${esc(x.name)}.</b> ${esc(x.lines.join(' ') || 'Check first')}</p></section>`).join('') +
    conf.map((p) => `<section class="dk-cd dk-acc"><p class="dk-p"><b>${esc(p.name)} keeps allergies private.</b> Ask them to confirm this meal before you cook.</p><button type="button" class="btn btn--neutral btn--s" data-act="d.a.cc|${esc(p.id)}" aria-pressed="${!!(C.confirmed || {})[C.sel + '|' + p.id]}">${esc(p.name)} confirmed this meal</button></section>`).join('') +
    (found.length || conf.length ? '' : `<p class="dk-p">${sheetCook.NO_FINDING}. ${sheetCook.CHECK_PACKS}</p>`);
  const ticked = lines.filter((l) => t[C.sel + '|' + l.foodId]).length;
  const ing = `<div>${head('Ingredients', `<span class="m">${ticked} of ${lines.length}</span>`)}${group(lines.map((l) => { const on = !!t[C.sel + '|' + l.foodId]; return `<li><button type="button" class="dk-gr" data-act="d.a.ct|${esc(l.foodId)}" aria-pressed="${on}">${ic(on ? 'square-check-big' : 'square', 'icon--s')}<span class="dk-tx"><b>${esc(l.name)}, ${esc(amt(l, Math.round(l.qty * 100) / 100))}</b></span></button></li>`; }))}</div>`;
  if (C.cooking === rec.id) return cookingScreen(m, C, rec, ing);
  const dish = `<div class="dk-row"><span class="dk-tile">${ic('cooking-pot')}</span><div><h4 class="dk-h2">${esc(sel.name)}</h4><p class="dk-sub">${esc(C.slot || 'All recipes')}, ${P.length} ${P.length === 1 ? 'person' : 'people'}</p></div><span class="dk-row dk-right">${all.filter((x) => x.recipeId !== C.sel).slice(0, 3).map((x) => `<button type="button" class="dk-chip" data-act="d.a.cr|${x.recipeId}">${esc(x.name)}</button>`).join('')}${pl('sheet|recipes', 'Add a recipe', 'plus')}</span></div>`;
  return { r, b: dish + `<div class="dk-cols dk-320"><div class="dk-col"><div class="dk-people">${cards}</div>${pot}</div><aside class="dk-side" aria-label="Checks and ingredients">${warn}${ing}</aside></div>` + all2 };
}

// ---------- Progress ----------
function weightSvg(W, goal) {
  if (W.length < 2) return '<p class="dk-p">Weigh in a few times and your weight shows here.</p>';
  const T = trendLine(W), t0 = Date.parse(W[0].date), span = Math.max(1, Date.parse(W[W.length - 1].date) - t0), ys = W.map((w) => w.weight).concat(goal ? [goal] : []);
  const lo = Math.floor(Math.min(...ys)) - 0.5, hi = Math.ceil(Math.max(...ys)) + 0.5, x = (d) => (8 + 724 * (Date.parse(d) - t0) / span).toFixed(1), y = (k) => (190 - 180 * (k - lo) / (hi - lo)).toFixed(1);
  const grid = [0.25, 0.5, 0.75].map((f) => { const k = Math.round((lo + (hi - lo) * f) * 2) / 2; return `<line class="grid" x1="0" x2="740" y1="${y(k)}" y2="${y(k)}"/><text x="0" y="${(+y(k) - 4).toFixed(1)}">${k} kg</text>`; }).join('');
  return `<svg class="dk-chart" viewBox="0 0 740 200" role="img" aria-label="Weight from ${W[0].weight} to ${W[W.length - 1].weight} kg${goal ? ', goal ' + goal + ' kg' : ''}">${grid}${goal ? `<line class="goal" x1="0" x2="740" y1="${y(goal)}" y2="${y(goal)}"/><text x="740" y="${(+y(goal) - 4).toFixed(1)}" text-anchor="end">Goal ${goal} kg</text>` : ''}${W.map((w) => `<circle cx="${x(w.date)}" cy="${y(w.weight)}" r="3"/>`).join('')}${T ? `<line class="trend" x1="${x(T.from)}" y1="${y(T.start)}" x2="${x(T.to)}" y2="${y(T.end)}"/>` : `<polyline class="trend" points="${W.map((w) => x(w.date) + ',' + y(w.weight)).join(' ')}"/>`}</svg><p class="dk-axis"><span>${short(W[0].date)}</span><span>${short(W[W.length - 1].date)}</span></p>`;
}
function eatenSvg(E) {
  if (!E || E.hidden || E.empty) return '';
  const R = E.days, top = Math.max(1, ...R.map((x) => Math.max(x.used, x.eaten))) * 1.1, bw = 740 / R.length, y = (v) => (130 - 130 * v / top).toFixed(1), logged = R.filter((x) => x.eaten > 0);
  const gap = logged.length ? Math.round(logged.reduce((s, x) => s + x.used - x.eaten, 0) / logged.length) : 0;
  return head('Eaten and burned', `<span class="m">Last ${R.length} days${logged.length ? ', average gap ' + fmt(Math.abs(gap)) + ' kcal ' + (gap >= 0 ? 'under' : 'over') : ', nothing logged yet'}</span>`) +
    `<svg class="dk-chart" viewBox="0 0 740 130" role="img" aria-label="Eaten as bars, burned as a line">${R.map((x, i) => (x.eaten > 0 ? `<rect x="${(i * bw + 9).toFixed(1)}" y="${y(x.eaten)}" width="${(bw - 18).toFixed(1)}" height="${(130 * x.eaten / top).toFixed(1)}" rx="4"/>` : '')).join('')}<polyline class="burn" points="${R.map((x, i) => (i * bw + bw / 2).toFixed(1) + ',' + y(x.used)).join(' ')}"/></svg><p class="dk-axis"><span>${short(R[0].date)}</span><span>${short(R[R.length - 1].date)}</span></p><p class="dk-legend"><span><i class="eat"></i>Eaten</span><span><i class="burnk"></i>Burned is an estimate</span></p>`;
}
export function progressScreen(m, D) {
  const range = D.app.range || 30, from = addDays(D.today, -range), W = (D.app.weights || []).filter((w) => w.date >= from), goal = m.v.targets && m.v.targets.goalWeightKg > 0 ? +m.v.targets.goalWeightKg : null;
  const rows = (D.app.prog || []).slice(-range).filter((x) => x.eaten), hit = rows.filter((x) => x.proteinOk).length, T = W.length > 1 ? trendLine(W) : null, last = W.length ? (T ? T.end : W[W.length - 1].weight) : null;
  const r = `<span class="dk-seg" role="radiogroup" aria-label="Range">${[7, 30, 90, 365].map((n) => `<button type="button" role="radio" aria-checked="${n === range}" data-act="d.a.range|${n}">${n === 365 ? '1 year' : n + ' days'}</button>`).join('')}</span>` + sec('sheet|goals', 'Goals', 'target');
  const trend = !T ? '' : Math.abs(T.weekly) < 0.035 ? ' Trend: holding steady.' : ` Trend: ${T.weekly < 0 ? 'down' : 'up'} ${Math.abs(T.weekly) < 0.05 ? 'under 0.1' : Math.round(Math.abs(T.weekly) * 10) / 10} kg a week.`;
  const change = W.length > 1 ? Math.round((W[W.length - 1].weight - W[0].weight) * 10) / 10 : 0;
  const cards = (D.cards || []).slice(0, 3).map((c) => gr(esc(c.headline), esc(c.support), pl('sheet|insights', 'Why?')));
  const b = `<div class="dk-cols dk-360"><div class="dk-col">${last == null ? '<p class="dk-p">No weigh-ins in this range.</p>' : `<div><p class="dk-hn">${(Math.round(last * 10) / 10)}<small>kg${T ? ', trend' : ''}</small></p><p class="dk-sub">${W.length > 1 ? (change === 0 ? 'No change' : (change < 0 ? 'Down ' : 'Up ') + Math.abs(change) + ' kg') + ' in this range.' : 'One weigh-in so far.'}${trend}</p></div>`}${weightSvg(W, goal)}${W.length > 1 ? '<p class="dk-legend"><span><i class="burnk trendk"></i>Your weight and trend</span></p>' : ''}${eatenSvg(D.app.energy)}</div>
    <aside class="dk-side" aria-label="Protein, advice and history"><section class="dk-cd">${head('Days at protein target')}<div class="dk-row">${ring(rows.length ? hit / rows.length : 0, 72, hit + ' of ' + rows.length + ' logged days')}<p class="dk-mn">${hit}<small>of ${rows.length}</small><span>At least 90% of ${fmt(m.v.goals.protein)} g</span></p></div></section>
    ${cards.length ? `<div>${head('Advice')}${group(cards)}</div>` : ''}${group([go('sheet|history', 'history', 'History', 'Any past day, delete a day'), go('sheet|backup', 'download', 'Save and restore'), go('sheet|nutrients', 'chart-column', 'All nutrients'), go('sheet|report', 'download', 'Report for a dietitian')])}</aside></div>`;
  return { r, b };
}

export const DESK = { dayp: dayScreen, mealsp: mealsScreen, recipes: recipesScreen, rview: recipeScreen, cook: cookScreen, progress: progressScreen };
export const dayTitle = (m) => dayShort(m.v.date, m.v.off);

// controls only the laptop screens have; everything else reuses the sheets' actions
export function deskActions(c) {
  const { m, D, ports } = c;
  const rec = (id) => m.S.recipes.find((x) => x.id === id);
  return {
    'x.rf': async (k) => { D.rfilter = k; c.redraw(); },
    'x.rv': async (id) => c.show('rview', id),
    'x.redit': async (id) => c.act['a.recipe'](id),
    'x.rlog': async (id) => c.done(await m.act.logSaved(id)),
    'x.rshop': async (id) => {
      if (!ports.grocery) return c.say({ msg: 'Grocery is not connected here.' });
      const t = await ports.grocery.addLines(rec(id).items.map((i) => ({ name: (m.food(i.foodId) || {}).name || i.foodId })));
      c.say(t.length ? { msg: 'Added ' + t.length + ' to your list', action: { label: 'Undo', run: async () => { await ports.grocery.removeLines(t); await c.refresh(); } } } : { msg: 'Already on your list' }); await c.refresh();
    },
    'x.addlow': async (pid) => { const a = await m.addToList([pid]); await c.refresh(); c.say({ msg: a.length ? 'Added to your list' : 'Already on your list', action: a.length ? { label: 'Undo', run: async () => { await m.removeFromList([pid]); await c.refresh(); } } : null }); },
    'x.open': async (mode) => { await c.show('log'); await c.act['l.new'](mode); },
    'x.cstart': async () => { const C = D.app.cook; C.cooking = C.sel; C.steps = {}; try { D.wake = await navigator.wakeLock.request('screen'); } catch { /* not offered here */ } c.redraw(); },
    'x.cstop': async () => { D.app.cook.cooking = null; if (D.wake) D.wake.release().catch(() => {}); D.wake = null; c.redraw(); },
    'x.cstep': async (i) => { const C = D.app.cook; C.steps[i] = !C.steps[i]; c.redraw(); },
    'x.plates': async () => {
      const C = D.app.cook, who = platePeople(C), res = await c.engine.diary.logTogether(D.today, { recipeId: C.sel, slot: C.slot || '', plates: who });
      const names = (ids) => who.filter((x) => ids.includes(x.person || m.me)).map((x) => (x.person ? x.name : 'your')).join(' and ');
      await c.refresh();
      if (!res.ok) return c.say({ msg: res.already && res.already.length ? 'Already logged.' : 'Could not log the plates.' });
      c.say({ msg: (res.logged.length === 1 ? 'Plate logged' : res.logged.length + ' plates logged') + (res.already.length ? ', ' + names(res.already) + ' already logged' : ''), action: { label: 'Undo', run: async () => { await res.undo(); await c.refresh(); } } });
    },
    'x.cmore': async () => { D.cookMore = D.cookMore === false; },
    'x.ck': async (a) => {
      const [i, d] = a.split('|'), C = D.app.cook, p = C.people[+i], r = rec(C.sel); if (!p || !r) return;
      const one = sum(m.S, r.items).calories / Math.max(1, +r.servings || 1), now = (C.portions[+i] && C.portions[+i].servings) || 1;
      p.kcal = Math.max(1, Math.round(one * Math.max(0.5, now + 0.5 * +d))); compute(m, C); c.redraw();
    },
  };
}
