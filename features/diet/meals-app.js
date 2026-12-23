// Meals of the day (yours, and those of anyone you have the Diet edit right for): name, time, rule, icon, Schedule link and recipes.
// Also the cooking-yield calculator of a recipe.
import { ic, esc, btn } from './html.js';
import { timeText } from '../../core/ui/time-text.js';
import { fld, row, chip, note, back, tmin } from './sheets-app.js';
import { cookingYield } from '../../engines/diet/index.js';
import { addDays, weekday } from '../../engines/time/civil.js';

export const ICONS = [['utensils', 'Meal'], ['apple', 'Fruit'], ['bowl-spoon', 'Bowl'], ['soup', 'Soup'], ['egg', 'Breakfast'], ['cooking-pot', 'Cooked'], ['dumbbell', 'After training'], ['leaf', 'Light']];
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const to24 = (t) => { const x = tmin(t); return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0'); };
const to12 = (h) => { const [a, b] = h.split(':').map(Number); return ((a + 11) % 12 + 1) + ':' + String(b).padStart(2, '0') + (a >= 12 ? ' PM' : ' AM'); };
const has = (l, b) => l.some((x) => x.wd === b.wd && x.label === b.label);
const listFor = (m, a) => (a.who && a.theirs ? a.theirs.meals : m.S.meals.filter((x) => x.profileId === m.me));
const recipesFor = (m, a) => [...m.S.recipes, ...((a.who && a.theirs && a.theirs.recipes) || []).filter((r) => !m.S.recipes.some((x) => x.id === r.id))];

function scheduleBlock(a) {
  const s = a.slot, n = s.scheduleBlocks.length;
  if (!a.week) return note('Schedule is not connected here.') + (n ? note('Linked to ' + esc(s.scheduleBlocks.map((b) => b.wd + ' ' + b.label).join(', '))) : '');
  const all = a.week.concat(s.scheduleBlocks.filter((b) => !has(a.week, b)));
  const head = `<div class="chips">${chip('a.sch', n ? 'Schedule blocks: ' + n + ' linked' : 'Link to Schedule blocks', s.schOpen)}</div>`;
  if (!s.schOpen) return head;
  return head + (all.length ? WD.slice(1).concat(WD[0]).map((d) => { const l = all.filter((b) => b.wd === d); return l.length ? `<p class="wsub">${d}</p><div class="chips" role="group" aria-label="Blocks on ${d}">${l.map((b) => chip('a.sb|' + all.indexOf(b), b.label, has(s.scheduleBlocks, b))).join('')}</div>` : ''; }).join('') : note('No blocks in your Schedule this week.'));
}

export function slots(m, D) {
  const a = D.app, s = a.slot, p = (a.house || []).find((x) => x.id === a.who), whose = p ? p.name : '';
  if (s) {
    const icons = `<div class="chips" role="group" aria-label="Icon">${ICONS.map(([k, l]) => `<button type="button" class="chip" data-act="d.a.icon|${k}" aria-pressed="${s.icon === k}" aria-label="${l} icon">${ic(k, 'icon--s')}</button>`).join('')}</div>`;
    return { t: s.id ? 'Edit meal' : 'New meal', sub: whose ? 'For ' + whose : '', b: `<div class="dw-fields">${fld('slot.name', 'Name', s.name, { full: 1, ph: 'Supper' })}${fld('slot.time24', 'Time', s.time24, { type: 'time', max: 5 })}${fld('slot.rule', 'Rule or reminder (optional)', s.rule, { full: 1, max: 200, ph: 'No added oil' })}</div>` +
      `<p class="list-head">Icon</p>${icons}<p class="list-head">What it can be</p><div class="chips" role="group" aria-label="Recipes for this meal">${recipesFor(m, a).map((r) => chip('a.sr|' + r.id, r.name, s.recipeIds.includes(r.id))).join('')}</div><p class="list-head">Schedule</p>${scheduleBlock(a)}${s.id ? btn('a.sdel', 'Delete this meal', 'btn--plain dw-plain-danger', 'trash-2') : ''}`, f: btn('a.sback', 'Cancel', 'btn--neutral') + btn('a.ssave', 'Save', 'btn--primary', 'check'), detent: 'large' };
  }
  const list = [...listFor(m, a)].sort((x, y) => tmin(x.time) - tmin(y.time)), who = (a.house || []).filter((x) => x.canEdit);
  const pick = who.length ? `<div class="chips" role="group" aria-label="Whose meals">${chip('a.who|', 'You', !a.who)}${who.map((x) => chip('a.who|' + x.id, x.name, a.who === x.id)).join('')}</div>` : '';
  const items = list.map((x) => row('a.slot|' + x.id, x.name, `${esc(timeText(x.time) || x.time)} · ${(x.recipeIds || []).length === 1 ? '1 recipe' : (x.recipeIds || []).length + ' recipes'}${x.rule ? ' · ' + x.rule : ''}`, ICONS.some(([k]) => k === x.icon) ? x.icon : 'clock')).join('');
  return { t: 'Meals of the day', sub: (whose ? whose + ' · ' : '') + list.length + ' a day', b: pick + (items ? `<ul class="list" role="list">${items}</ul>` : note('No meals yet.')), f: back('library') + btn('a.slot|', 'New meal', 'btn--primary', 'plus') };
}

export function yieldView(m, D) {
  const Y = D.app.yl, rs = m.S.recipes;
  if (!rs.length) return { t: 'Cooking yield', b: note('Make a recipe first.'), f: back('library') };
  const res = cookingYield(Y), n = (k, l, u) => fld('yl.' + k, l, Y[k], { mode: 'decimal', unit: u, max: 6 });
  return { t: 'Cooking yield', sub: 'Raw or dry weight to cooked portions', b: `<label class="field full"><span class="field-label">Recipe</span><select class="input" data-ap="yl.id" data-yield>${rs.map((r) => `<option value="${esc(r.id)}"${r.id === Y.id ? ' selected' : ''}>${esc(r.name)}</option>`).join('')}</select></label>` +
    `<div class="dw-fields">${n('raw', 'Dry or raw weight', 'g')}${n('cooked', 'Cooked weight', 'g')}${n('portion', 'One cooked portion', 'g')}</div><div data-aregion="yield">${yieldResult(res)}</div>`, f: back('library') + btn('a.ysave', 'Save to recipe', 'btn--primary', 'check') };
}
const line = (title, sub) => `<li><div class="row dw-static"><span class="row-text"><span class="row-title">${title}</span><span class="row-sub">${sub}</span></span></div></li>`;
const yieldResult = (r) => `<ul class="list" role="list">${line(r.portions + ' portions', 'in the cooked batch')}${line(r.rawPerPortion + ' g dry or raw', 'in one cooked portion')}</ul>`;

export function mealActions(c) {
  const { m, D, engine, collect, toast } = c, L = engine.library, a = () => D.app;
  async function house() {
    const names = c.ports.people ? await Promise.resolve(c.ports.people()).catch(() => []) : [], out = [];
    for (const id of engine.household ? engine.household() : []) out.push({ id, name: ((names || []).find((x) => x.id === id) || {}).name || 'Household member', canEdit: await engine.meals.canEdit(id) });
    return out;
  }
  async function week() {
    if (!c.ports.blocks) return null; const out = [];
    for (let i = 0; i < 7; i++) { const d = addDays(c.today(), i), wd = WD[weekday(d)]; for (const b of (await c.ports.blocks(d).catch(() => [])) || []) if (b.label && !has(out, { wd, label: b.label })) out.push({ wd, label: b.label }); }
    return out;
  }
  const theirs = async () => { a().theirs = a().who ? await engine.meals.of(a().who) : null; };
  const draft = (s) => (s ? { id: s.id, name: s.name, time24: to24(s.time), rule: s.rule || '', icon: s.icon || '', recipeIds: [...(s.recipeIds || [])], scheduleBlocks: [...(s.scheduleBlocks || [])] } : { name: '', time24: '12:00', rule: '', icon: '', recipeIds: [], scheduleBlocks: [] });
  const yieldOf = (id) => { const r = m.S.recipes.find((x) => x.id === id), y = (r && r.yield) || {}; return { id: r ? r.id : '', raw: y.raw || '', cooked: y.cooked || '', portion: y.portion || '' }; };
  const after = async () => { await c.reload(); await theirs(); c.redraw(); };
  const fail = (r) => c.say({ msg: r.why === 'permission' ? 'You need their Diet edit right to change their meals.' : 'Could not save the meal. Try again.' });
  async function prep(n) {
    const A = a();
    if (n === 'slots') { A.slot = null; A.house = await house(); if (!A.house.some((x) => x.id === A.who && x.canEdit)) A.who = ''; await theirs(); A.week = await week();
      if (A.editId) { A.who = ''; A.theirs = null; const s = m.S.meals.find((x) => x.id === A.editId); A.editId = null; if (s) A.slot = draft(s); } }
    if (n === 'yield') { A.yl = yieldOf(A.yieldId || (m.S.recipes[0] || {}).id); A.yieldId = null; }
  }
  const A = {
    'a.who': async (id) => { a().who = id; await theirs(); c.redraw(); },
    'a.medit': async (id) => { a().editId = id; await c.show('slots'); },
    'a.slot': async (id) => { const s = id && listFor(m, a()).find((x) => x.id === id); a().slot = draft(s); c.redraw(); },
    'a.sr': async (id) => { collect(); const l = a().slot.recipeIds, i = l.indexOf(id); if (i < 0) l.push(id); else l.splice(i, 1); c.redraw(); },
    'a.icon': async (k) => { collect(); const s = a().slot; s.icon = s.icon === k ? 'm' : k; c.redraw(); },
    'a.sch': async () => { collect(); const s = a().slot; s.schOpen = !s.schOpen; c.redraw(); },
    'a.sb': async (i) => { collect(); const s = a().slot, all = a().week.concat(s.scheduleBlocks.filter((b) => !has(a().week, b))), b = all[+i]; if (!b) return; s.scheduleBlocks = has(s.scheduleBlocks, b) ? s.scheduleBlocks.filter((x) => !(x.wd === b.wd && x.label === b.label)) : [...s.scheduleBlocks, b]; c.redraw(); },
    'a.sback': async () => { a().slot = null; c.redraw(); },
    'a.ssave': async () => {
      collect(); const s = a().slot; if (!s.name.trim()) return c.say({ msg: 'Give the meal a name.' });
      const old = s.id && listFor(m, a()).find((x) => x.id === s.id);
      const r = await engine.meals.save({ person: a().who || undefined, id: s.id, name: s.name, slot: old && old.slot !== old.name ? old.slot : s.name, time: to12(s.time24 || '12:00'), rule: s.rule, icon: s.icon || 'm', recipeIds: s.recipeIds, scheduleBlocks: s.scheduleBlocks });
      if (!r.ok) return fail(r); a().slot = null; await after(); toast('Meal saved', async () => { await r.undo(); await theirs(); setTimeout(c.redraw, 0); });
    },
    'a.sdel': async () => { const r = await engine.meals.remove(a().slot.id, a().who || undefined); if (!r.ok) return fail(r); a().slot = null; await after(); toast('Meal deleted', async () => { await r.undo(); await theirs(); setTimeout(c.redraw, 0); }); },
    'a.yield': async (id) => { a().yieldId = id; await c.show('yield'); },
    'a.ysave': async () => {
      collect(); const Y = a().yl, r = m.S.recipes.find((x) => x.id === Y.id); if (!r) return c.say({ msg: 'Choose a recipe.' });
      const before = r.yield || { raw: 0, cooked: 0, portion: 0 }, put = async (y) => { const now = m.S.recipes.find((x) => x.id === Y.id) || r; return L.recipes.save({ ...now, yield: y }); };
      const out = await put({ raw: Y.raw, cooked: Y.cooked, portion: Y.portion }); if (!out.ok) return c.say({ msg: 'Could not save. Check the recipe has ingredients.' });
      await c.reload(); c.redraw(); toast('Cooking yield saved', async () => { await put(before); });
    },
  };
  // live result while typing; picking another recipe loads its saved weights
  function yieldInput(t) {
    if (t.hasAttribute('data-yield')) { a().yl = yieldOf(t.value); c.redraw(); return; }
    collect(); const r = c.root(), el = r && r.querySelector('[data-aregion="yield"]'); if (el) el.innerHTML = yieldResult(cookingYield(a().yl));
  }
  return { A, prep, yieldInput };
}
