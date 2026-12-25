// The fasting timer, medicine log, full nutrient view, recipe import, dietitian report, and "send to your partner". Loaded the first time one is needed.
// Each view returns {t, sub, b, f} like the other sheets; actions are data-act="d.x.<name>|<arg>". Fasting, medicines and keto live in the owner-only
// `goals/prefs` record, so a partner can never read them. Every change has one Undo.
import { ic, esc, fmt, btn, list, amt } from './html.js';
import { dayShort } from './widget-views.js';
import { fasting, meds, recipeImport, nutrientTotals, nutrientGaps, netCarbs, cleanRing, cleanKeto, buildReport, ALLERGENS } from '../../engines/diet/index.js';
import { addDays } from '../../engines/time/civil.js';

const note = (t) => `<p class="dw-note">${t}</p>`;
const clock = (ms) => new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const day = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const seg = (label, items) => `<div class="seg seg--block" role="radiogroup" aria-label="${label}">${items.map(([act, text, on]) => `<button type="button" role="radio" aria-checked="${!!on}" data-act="d.${act}">${text}</button>`).join('')}</div>`;
const field = (name, label, val, o = {}) => `<label class="field full"><span class="field-label">${label}</span><input class="input" data-mo="${name}" ${o.type ? `type="${o.type}" ` : ''}value="${esc(val || '')}" ${o.ph ? `placeholder="${esc(o.ph)}" ` : ''}maxlength="${o.max || 60}" autocomplete="off"></label>`;

// ---------- views ----------
function fast(m, D) {
  const f = D.fast, s = fasting.status(f, Date.now());
  const hours = `<p class="list-head">Hours without food</p>${seg('Hours without food', fasting.PLANS.map((h) => ['x.fh|' + h, h + ' h', f.hours === h]))}`;
  const now = s.on ? `<div class="mo-big" role="status"><b>${fasting.hm(s.elapsed)}</b><span>${s.stale ? 'Running for over a day. Stop it when you are ready.' : s.done ? 'Your ' + s.hours + ' hours are done.' : fasting.hm(s.left) + ' to go. You can eat from ' + clock(s.endsAt) + '.'}</span></div><progress class="mo-bar" max="1" value="${s.part.toFixed(3)}" aria-label="Fast progress"></progress>`
    : `<div class="mo-big"><b>Not fasting</b><span>Start when you finish your last meal.</span></div>`;
  const past = f.history.slice(-7).reverse();
  return { t: 'Fasting timer', sub: f.hours + ' hours', b: now + hours + (past.length ? `<p class="list-head">Last fasts</p><ul class="list" role="list">${past.map((h) => `<li><div class="row dw-static"><span class="row-text"><span class="row-title">${fasting.hm(h.end - h.start)}</span><span class="row-sub">${new Date(h.start).toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' })}, ${clock(h.start)} to ${clock(h.end)}</span></span></div></li>`).join('')}</ul>` : ''),
    f: s.on ? btn('x.fstop', 'End the fast', 'btn--primary', 'check') : btn('x.fstart', 'Start fasting', 'btn--primary', 'clock') };
}
function medsView(m, D) {
  const today = D.today, rows = meds.dayMeds(D.meds, today);
  const items = rows.length ? `<ul class="list dw-ticks" role="list">${rows.map((x) => `<li><div class="row dw-static"><button type="button" class="tick" data-act="d.x.mtake|${esc(x.id)}" aria-pressed="${x.taken}" aria-label="${x.taken ? 'Untick ' : 'Taken: '}${esc(x.name)}"><span>${ic('check')}</span></button><span class="row-text"><span class="row-title">${esc(x.name)}</span><span class="row-sub">${esc([x.dose, x.time].filter(Boolean).join(' · ') || 'Any time')}</span></span><button type="button" class="icon-btn" data-act="d.x.mrm|${esc(x.id)}" aria-label="Remove ${esc(x.name)}">${ic('trash-2', 'icon--s')}</button></div></li>`).join('')}</ul>` : note('Nothing added yet.');
  const n = D.med || {};
  return { t: 'Medicines and supplements', sub: rows.length ? `Today · ${rows.filter((x) => x.taken).length} of ${rows.length} taken` : 'Your own list', b: items + `<p class="list-head">Add one</p><div class="dw-fields">${field('med.name', 'Name', n.name, { ph: 'Vitamin D' })}${field('med.dose', 'Amount (optional)', n.dose, { max: 40, ph: '1 tablet' })}${field('med.time', 'Time (optional)', n.time, { type: 'time', max: 5 })}</div>${btn('x.madd', 'Add', 'btn--primary', 'plus')}${note('Only you can see this. It is a record, not advice.')}` };
}
const eatenItems = (m, D) => {
  if (D.nrange !== 7) return m.v.rows.filter((r) => r.status === 'eaten').flatMap((r) => m.itemsOfEntry(r.id));
  const from = addDays(m.v.date, -6); return (m.S.diary || []).filter((e) => e.profileId === m.me && e.date >= from && e.date <= m.v.date && (e.status || 'eaten') === 'eaten').flatMap((e) => m.itemsOfEntry(e.id));
};
// the gaps over the last 7 logged days (engines/diet/micros.js nutrientGaps): what to get more of, and the person's own foods that have the most of it
export function gapsOf(m) {
  const from = addDays(m.v.date, -6), es = (m.S.diary || []).filter((e) => e.profileId === m.me && e.date >= from && e.date <= m.v.date && (e.status || 'eaten') === 'eaten');
  return nutrientGaps(nutrientTotals(es.flatMap((e) => m.itemsOfEntry(e.id))), new Set(es.map((e) => e.date)).size, m.S.foods || []);
}
function nutrients(m, D) {
  const week = D.nrange === 7, days = week ? Math.max(1, new Set((m.S.diary || []).filter((e) => e.profileId === m.me && e.date >= addDays(m.v.date, -6) && e.date <= m.v.date && (e.status || 'eaten') === 'eaten').map((e) => e.date)).size) : 1;
  const all = nutrientTotals(eatenItems(m, D)), rows = all.filter((n) => n.listed), none = all.filter((n) => !n.listed);
  const row = (n) => { const a = Math.round(n.amount / days * 10) / 10, pct = n.pct == null ? null : Math.round(n.pct / days); return `<li><div class="row dw-static mo-nut"><span class="row-text"><span class="row-title">${n.label}</span><span class="row-sub">${n.listed} of ${n.of} ${n.of === 1 ? 'food lists' : 'foods list'} it</span></span><span class="row-trail"><b>${a.toLocaleString('en-US')} ${n.unit}</b>${pct == null ? '' : `<small>${pct}% of daily value</small>`}</span></div></li>`; };
  const gaps = gapsOf(m), gapList = gaps.length ? `<p class="list-head">Low over the last 7 days</p><ul class="list" role="list">${gaps.map((g) => `<li><div class="row dw-static mo-nut"><span class="row-text"><span class="row-title">${esc(g.label)}</span><span class="row-sub">${g.foods.length ? 'Your foods with the most: ' + esc(list(g.foods.map((f) => f.name))) : 'None of your foods lists it'}</span></span><span class="row-trail"><b>${g.pct}%</b><small>of daily value</small></span></div></li>`).join('')}</ul>` : '';
  return { t: 'All nutrients', sub: week ? 'Average of the logged days, last 7' : dayShort(m.v.date, m.v.off), b: gapList + seg('Range', [['x.nr|1', 'This day', !week], ['x.nr|7', '7 days', week]]) +
    (rows.length ? `<ul class="list" role="list">${rows.map(row).join('')}</ul>` : note('Log some food to see its nutrients.')) +
    (none.length && rows.length ? note('Not listed by any food here: ' + list(none.map((n) => n.label.toLowerCase())) + '.') : '') + note('A nutrient a food does not list counts as unknown, so real totals can be higher. Daily values are the US label amounts, not a target for you.') };
}
function importer(m, D) {
  const I = D.imp || (D.imp = { text: '' }), R = I.res;          // a redraw right after a save (the importer is still the open page) draws it empty
  if (!R) return { t: 'Import a recipe', sub: 'You check it before it is saved', b: `<label class="field full"><span class="field-label">Paste a recipe link, or the ingredients, one per line</span><textarea class="input" data-mo="imp.text" rows="8" maxlength="12000" placeholder="200 g red lentils&#10;2 onions&#10;1 tbsp olive oil">${esc(I.text || '')}</textarea></label>${I.err ? `<div class="su-al su-al--amber" role="alert">${ic('triangle-alert')}<span><b>${esc(I.err)}</b></span></div>` : ''}${note('A link shared from Diet opens straight away. Other web pages need the server: copy the ingredient list instead if that is off.')}`, f: btn('x.iread', I.busy ? 'Reading…' : 'Read it', 'btn--primary', 'search') };
  const rows = R.shared ? R.items.map((x) => `<li><div class="row dw-static"><span class="row-text"><span class="row-title">${esc(x.food.name)}</span><span class="row-sub">${amt(x.food, x.qty)}${(x.food.mayContain || []).length ? ' · may contain ' + esc(x.food.mayContain.join(', ')) : ''}</span></span></div></li>`)
    : R.lines.map((l, i) => `<li><div class="row dw-static ap-row"><span class="row-text"><span class="row-title">${esc(l.name)}</span><span class="row-sub">${l.foodId ? 'Your ingredient: ' + esc(l.food) : 'Not in your ingredients, left out'}</span></span>${l.foodId ? `<label class="field"><span class="field-label">Amount in ${esc(l.foodUnit)}</span><input class="input" data-mo="row.${i}" inputmode="decimal" value="${l.amount == null ? '' : l.amount}" maxlength="7"></label>` : btn('x.inew|' + i, 'Add ingredient', 'btn--neutral', 'plus', 'Add ' + l.name + ' to your ingredients')}</div></li>`);
  const left = R.shared ? 0 : R.lines.filter((l) => !l.foodId).length;
  return { t: 'Check the recipe', sub: R.shared ? 'Shared with you' : `${R.lines.length - left} of ${R.lines.length} ingredients matched`, b: `<div class="dw-fields">${field('imp.name', 'Name', I.name, { max: 80, ph: 'Lentil soup' })}${field('imp.servings', 'Servings', I.servings, { max: 3 })}</div><ul class="list" role="list">${rows.join('')}</ul>${note(R.shared ? 'Numbers come from the sender. Check them, and check the packs for allergens.' : 'Lines without a match or an amount are not saved.')}`, f: btn('x.iback', 'Back', 'btn--neutral', 'chevron-left') + btn('x.isave', 'Save recipe', 'btn--primary', 'check') };
}
const allergyText = (r) => (r.allergies.length ? r.allergies.map((a) => ((ALLERGENS.find((x) => x.key === a.key) || {}).label || a.key) + ' (' + a.strength + ')').join(', ') : 'None recorded');
export function reportHTML(r) {
  const tr = (c, t = 'td') => `<tr>${c.map((x) => `<${t}>${esc(String(x))}</${t}>`).join('')}</tr>`, table = (cap, head, rows) => (rows.length ? `<table class="mo-table"><caption>${cap}</caption><thead>${tr(head, 'th')}</thead><tbody>${rows.map((x) => tr(x)).join('')}</tbody></table>` : '');
  const a = r.average, t = r.targets;
  return `<h1>Food log report</h1><p>${day(r.from)} to ${day(r.to)} · ${r.logged} of ${r.days} days logged. Averages are over logged days only. Numbers come from food labels, the person's own entries and estimates.</p>` +
    table('Daily average', ['', 'kcal', 'Protein g', 'Carbs g', 'Fat g', 'Fibre g'], [['Logged', a.kcal, a.protein, a.carbs, a.fat, a.fiber], ...(t ? [['Own target', t.kcal, t.protein, t.carbs, t.fat, '']] : [])]) +
    table('Weight', ['Date', 'kg'], r.weights.map((w) => [day(w.date), w.weight])) +
    `<p><b>Allergies and intolerances:</b> ${esc(allergyText(r))}</p>` +
    table('Medicines and supplements', ['Name', 'Amount', 'Days ticked'], r.medicines.map((x) => [x.name, x.dose, x.days])) +
    table('Other nutrients, daily average (only what the foods list)', ['Nutrient', 'Amount', 'Foods listing it'], r.nutrients.map((n) => [n.label, n.amount + ' ' + n.unit, n.listed + ' of ' + n.of])) +
    table('Day by day', ['Date', 'kcal', 'Protein g', 'Carbs g', 'Fat g'], r.rows.map((x) => [day(x.date), x.kcal, x.protein, x.carbs, x.fat]));
}
function report(m, D) {
  return { t: 'Report for a dietitian', sub: 'A PDF you choose to hand over', b: seg('Period', [7, 30, 90].map((n) => ['x.rd|' + n, n + ' days', D.rep.days === n])) + note('Includes food totals, weight, allergies and medicines. In the print window, choose Save as PDF.') + `<div class="mo-report">${D.rep.data ? reportHTML(D.rep.data) : ''}</div>`, f: btn('x.print', 'Save as PDF', 'btn--primary', 'download') };
}
export const moreViews = { fasting: fast, meds: medsView, nutrients, importer, report };

// ---------- loading and actions ----------
export function moreActions(c) {
  const { m, D, engine, services, ports } = c;
  const pref = async () => (await engine.prefs.get()) || {};
  const put = async (patch) => engine.prefs.set(patch);
  // write one field of prefs, with an Undo that puts the old value back
  const change = async (key, next, msg) => { const before = (await pref())[key] || null; await put({ [key]: next }); await c.reload(); await prep(c.name()); c.redraw();
    if (msg) c.say({ msg, action: { label: 'Undo', run: async () => { await put({ [key]: before }); await c.reload(); await prep(c.name()); c.redraw(); } } }); };
  async function reportData() { D.rep.data = buildReport({ S: (await engine.diary.state()).S, me: m.me, today: c.today(), days: D.rep.days, targets: m.v.targets, weights: await engine.diary.weighIns(120), allergies: m.allergies, meds: (await pref()).meds }); }
  async function prep(n) {
    D.today = c.today();
    if (n === 'fasting') D.fast = fasting.cleanFasting((await pref()).fasting);
    if (n === 'meds') D.meds = meds.cleanMeds((await pref()).meds);
    if (n === 'nutrients') D.nrange = D.nrange || 1;
    if (n === 'importer' && !D.imp) D.imp = { text: '' };
    if (n === 'report') { D.rep = D.rep || { days: 30 }; await reportData(); }
    if (n === 'meal') D.partner = await partner();
  }
  async function partner() {
    const id = engine.household ? engine.household().find((x) => x !== m.me) : null; if (!id) return null;
    const names = ports.people ? await Promise.resolve(ports.people()).catch(() => []) : [];
    return { id, name: ((names || []).find((x) => x.id === id) || {}).name || 'your partner', edit: await engine.meals.canEdit(id).catch(() => false) };
  }
  const collect = () => { const r = c.root(); if (!r) return; for (const el of r.querySelectorAll('[data-mo]')) { const [a, b] = el.dataset.mo.split('.'); if (a === 'med') D.med = { ...(D.med || {}), [b]: el.value }; else if (a === 'imp') D.imp[b] = el.value; else if (a === 'row') D.imp.res.lines[+b].amount = el.value === '' ? null : Math.max(0, parseFloat(el.value.replace(',', '.')) || 0); } };
  async function share(title, text) {
    try { if (navigator.share) { await navigator.share({ title, text }); return; } await navigator.clipboard.writeText(text); c.say({ msg: 'Copied. Paste it into a message.' }); }
    catch (e) { if (!e || e.name !== 'AbortError') c.say({ msg: 'Could not share here.' }); }
  }
  const linkOf = (r) => location.origin + location.pathname + '#diet-recipes?' + recipeImport.LINK_MARK + recipeImport.packRecipe(r, m.S.foods);
  const meal = (id) => m.S.meals.find((x) => x.id === id);
  // recipes handed over together from Grocery wait on this device (sessionStorage) and open one after another
  const nextHanded = () => { try { const q = JSON.parse(sessionStorage.getItem('diet.handed') || '[]'), x = q.shift(); sessionStorage.setItem('diet.handed', JSON.stringify(q)); return x ? recipeImport.unpackPaste(recipeImport.PASTE_MARK + x) : null; } catch { return null; } };
  async function read(text) {
    D.imp.err = ''; const shared = recipeImport.unpackRecipe(text);
    if (shared) Object.assign(D.imp, { res: { shared: true, items: shared.items }, name: shared.name, servings: shared.servings, method: shared.method });
    else if (/^\s*https?:\/\/\S+\s*$/.test(text)) { D.imp.busy = true; c.redraw(); const r = await services.recipeFromLink({ url: text.trim() }); D.imp.busy = false;
      if (!r.ok) D.imp.err = r.code === 'not_configured' ? 'Reading web pages is not switched on. Copy the ingredient list and paste it here.' : r.code === 'not_found' ? 'No recipe found on that page. Copy the ingredient list and paste it here.' : r.say;
      else Object.assign(D.imp, { res: { lines: recipeImport.matchLines(m.S.foods, r.lines) }, name: r.name, servings: r.servings, method: text.trim() }); }
    else { const lines = recipeImport.parseText(text); if (!lines.length) D.imp.err = 'Paste at least one ingredient, one per line.'; else Object.assign(D.imp, { res: { lines: recipeImport.matchLines(m.S.foods, lines) }, name: D.imp.name || '', servings: D.imp.servings || 1, method: '' }); }
    c.redraw();
  }
  const A = {
    'x.fh': async (h) => change('fasting', fasting.setHours(D.fast, +h)),
    'x.fstart': async () => change('fasting', fasting.start(D.fast, Date.now()), 'Fast started'),
    'x.fstop': async () => change('fasting', fasting.stop(D.fast, Date.now()), 'Fast ended'),
    'x.madd': async () => { collect(); const r = meds.addMed(D.meds, D.med, 'md' + Date.now().toString(36)); if (!r.ok) return c.say({ msg: 'Add its name.' }); D.med = null; await change('meds', r.meds, 'Added'); },
    'x.mtake': async (id) => { const next = meds.toggleTaken(D.meds, id, c.today()); await change('meds', next, next.log.some((l) => l.id === id && l.date === c.today()) ? 'Ticked' : 'Unticked'); },
    'x.mrm': async (id) => change('meds', meds.removeMed(D.meds, id), 'Removed'),
    'x.ring': async (mode) => { const next = cleanRing({ ...(await pref()).ring, mode }); D.ring = next; await change('ring', next); },
    'x.centre': async (centre) => { const next = cleanRing({ ...(await pref()).ring, centre }); D.ring = next; await change('ring', next); },
    'x.nr': async (n) => { D.nrange = +n; c.redraw(); },
    'x.keto': async (on, el) => { const k = cleanKeto((await pref()).keto); await change('keto', { ...k, on: !!(el && el.checked) }); D.keto = cleanKeto({ ...k, on: !!(el && el.checked) }); c.redraw(); },
    'x.kl': async (d) => { const k = cleanKeto((await pref()).keto), next = cleanKeto({ ...k, limit: k.limit + 5 * +d }); D.keto = next; await change('keto', next); },
    'x.iread': async () => { collect(); await read(D.imp.text || ''); },
    'x.iback': async () => { D.imp = { text: D.imp.text }; c.redraw(); },
    'x.inew': async (i) => { collect(); const l = D.imp.res.lines[+i]; D.app.food = { name: l.name, unit: ['ml', 'l', 'cup', 'tbsp', 'tsp'].includes(l.unit) ? 'ml' : l.unit === 'piece' ? 'piece' : 'g', basis: l.unit === 'piece' ? 1 : 100, allergens: [], mayContain: [], known: false }; D.app.foodFrom = 'importer'; await c.show('food'); },
    'x.isave': async () => {
      collect(); const I = D.imp, R = I.res, L = engine.library, made = [], items = [];
      if (!(I.name || '').trim()) return c.say({ msg: 'Give the recipe a name.' });
      if (R.shared) for (const x of R.items) { const own = m.S.foods.find((f) => f.name.toLowerCase() === x.food.name.toLowerCase() && f.unit === x.food.unit && f.basis === x.food.basis); let id = own && own.id; if (!id) { const r = await L.foods.save(x.food); if (!r.ok) continue; id = r.id; made.push(id); } items.push({ foodId: id, qty: x.qty, unit: x.food.unit }); }
      else for (const l of R.lines) if (l.foodId && l.amount > 0) items.push({ foodId: l.foodId, qty: l.amount, unit: l.foodUnit });
      if (made.length) await c.reload();
      const out = await L.recipes.save({ name: I.name, servings: +I.servings || 1, items, method: I.method || '' });
      if (!out.ok) return c.say({ msg: 'No ingredient has a match and an amount yet.' });
      D.imp = null; await c.reload();
      const nx = nextHanded(); if (nx) { D.imp = { text: nx.text, name: nx.name, servings: nx.servings }; await c.show('importer'); await read(nx.text); } else await c.show('recipes');      // the next recipe handed over from Grocery
      c.say({ msg: nx ? 'Recipe saved. Next: ' + nx.name : 'Recipe saved', action: { label: 'Undo', run: async () => { await (await L.recipes.remove(out.id)); await c.reload(); for (const id of made) await L.foods.remove(id); await c.reload(); } } });
    },
    'x.rd': async (n) => { D.rep.days = +n; await reportData(); c.redraw(); },
    'x.print': async () => printReport(D.rep.data),
    // ---- partner
    'x.share': async (id) => { const r = m.S.recipes.find((x) => x.id === id); if (r) await share(r.name, 'Cook this too: ' + r.name + '\n' + linkOf(r)); },
    'x.poke': async () => share('Diet', 'Time to eat. Have you logged your meals today?'),
    'x.too': async (mealId) => {
      const mine = meal(mealId), p = D.partner; if (!mine || !p) return;
      const rs = (mine.recipeIds || []).map((id) => m.S.recipes.find((r) => r.id === id)).filter(Boolean);
      if (!p.edit) return rs.length ? share(mine.name, 'Cook this too: ' + rs[0].name + '\n' + linkOf(rs[0])) : share(mine.name, 'Cook this too: ' + mine.name);
      const theirs = await engine.meals.of(p.id), slot = theirs && theirs.meals.find((x) => x.slot.toLowerCase() === mine.slot.toLowerCase());
      const r = await engine.meals.save(slot ? { person: p.id, id: slot.id, recipeIds: [...new Set([...(mine.recipeIds || []), ...(slot.recipeIds || [])])] } : { person: p.id, slot: mine.slot, name: mine.name, time: mine.time, recipeIds: mine.recipeIds });
      if (!r.ok) return c.say({ msg: 'Could not add it to their meals.' });
      c.say({ msg: 'Added to ' + p.name + '’s ' + mine.slot.toLowerCase(), action: { label: 'Undo', run: r.undo } });
    },
  };
  const input = () => collect();
  return { A, prep, input };
}
// the browser's own print window makes the PDF, so every script and name prints correctly and nothing leaves the device
export function printReport(data) {
  if (!data) return; document.querySelector('.d-print')?.remove();
  const el = document.createElement('div'); el.className = 'd-print'; el.innerHTML = reportHTML(data); document.body.append(el); document.documentElement.classList.add('d-printing');
  const done = () => { el.remove(); document.documentElement.classList.remove('d-printing'); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done); window.print();
}
