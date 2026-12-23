// Cook together: the screen and its actions. A meal is picked (by the time of day), each person's recipes for it can be changed here,
// every recipe is checked against everyone's allergies, and the chosen one shows what each person gets and a tickable ingredient list.
import { ic, esc, fmt, btn } from './html.js';
import { timeText } from '../../core/ui/time-text.js';
import { fld, row, chip, note, back, tmin } from './sheets-app.js';
import { ALLERGENS, cookTogether, portionsFor, shoppingFor, setAllergy, recipeServingN, potPlateG, isPot } from '../../engines/diet/index.js';

export const GUEST_KEY = 'diet.guests';
export const NO_FINDING = 'No allergen found';
export const CHECK_PACKS = 'Based on the labels we have. Check the packs.';
const LV = { red: ['su-al su-al--red', 'Not for'], amber: ['su-al su-al--amber', 'Check first'], unanswered: ['su-al su-al--amber', 'Allergies not answered'], confirm: ['su-al su-al--amber', 'Ask to confirm'] };
const num = (v) => { const n = parseFloat(String(v).replace(',', '.')); return Number.isFinite(n) ? n : null; };
const SHOW = 4;

// Household members for Cook together: the list they chose to share (names and strength only). A member who keeps it private, or whose list cannot be read, is still in the meal: `confirm` means "ask them to confirm this meal".
export async function householdPeople(engine, ports = {}) {
  const ids = engine.household ? engine.household() : [], names = ports.people ? await Promise.resolve(ports.people()).catch(() => []) : [], out = [];
  for (const id of ids) { const r = await engine.allergies.of(id), name = ((names || []).find((x) => x.id === id) || {}).name || 'Household member';
    out.push(r.hidden || !r.answered ? { id, name, household: true, confirm: true, allergies: null } : { id, name, household: true, allergies: { answered: true, none: !!r.none, items: r.items } }); }
  return out;
}

// ---- what the screen is about ----
const uidOf = (m, p) => (p.me ? m.me : p.household ? p.id : null);
export function mealsOf(m, C, uid) { if (uid === m.me) return m.S.meals.filter((x) => x.profileId === m.me); const t = C.theirs[uid]; return t ? t.meals : []; }
export function recipesOf(m, C) { const all = [...m.S.recipes]; for (const t of Object.values(C.theirs)) for (const r of (t && t.recipes) || []) if (!all.some((x) => x.id === r.id)) all.push(r); return all; }
export function slotsOf(m, C) {
  const all = C.people.map((p) => uidOf(m, p)).filter(Boolean).flatMap((u) => mealsOf(m, C, u)).sort((a, b) => tmin(a.time) - tmin(b.time)), out = [];
  for (const x of all) if (!out.some((s) => s.toLowerCase() === x.slot.toLowerCase())) out.push(x.slot);
  return out;
}
export function defaultSlot(slots, hour) { const want = hour < 10 ? 'breakfast' : hour < 15 ? 'lunch' : hour < 18 ? 'snack' : 'dinner'; return slots.find((s) => s.toLowerCase() === want) || slots[0] || ''; }
const sameSlot = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
const inSlot = (m, C, uid) => mealsOf(m, C, uid).filter((x) => sameSlot(x.slot, C.slot));
// the state the pure modules see: everyone's recipes, and a profile for each household member so a big pot is split between them
function stateFor(m, C) { const profiles = { ...m.S.profiles }; for (const p of C.people) if (p.household && !profiles[p.id]) profiles[p.id] = { goals: {} }; return { ...m.S, recipes: recipesOf(m, C), profiles }; }
const wishes = (C) => C.people.map((p) => ({ ...p, kcal: num(p.kcal) || 0 }));

export function compute(m, C) {
  const S = stateFor(m, C), ps = wishes(C);
  const ids = C.slot ? new Set(C.people.map((p) => uidOf(m, p)).filter(Boolean).flatMap((u) => inSlot(m, C, u).flatMap((x) => x.recipeIds || []))) : null;
  C.res = cookTogether(S, ps, ids ? S.recipes.filter((r) => ids.has(r.id)) : S.recipes, { pots: true });
  const listed = [...C.res.ok, ...C.res.maybe, ...C.res.blocked];
  if (!listed.some((x) => x.recipeId === C.sel)) C.sel = C.slot && listed.length ? listed[0].recipeId : null;
  const r = C.sel && S.recipes.find((x) => x.id === C.sel); if (!r) { C.portions = C.shop = null; return; }
  C.portions = portionsFor(S, r, ps);
  C.shop = isPot(r) ? { servings: null, lines: r.items.map((i) => { const f = m.S.foods.find((x) => x.id === i.foodId); return { foodId: i.foodId, name: f ? f.name : i.foodId, qty: i.qty, unit: i.unit }; }) } : shoppingFor(S, r, C.portions);
}

// each person's plate of the chosen recipe: servings, kcal, protein, and grams for a big pot
function plateLine(m, S, r, p, portion) {
  const nums = (n, k) => `${fmt(n.calories * k)} kcal · ${fmt(n.protein * k)} g protein`;
  if (!isPot(r)) return `${portion.servings} ${portion.servings === 1 ? 'serving' : 'servings'} · ${nums(recipeServingN(S, r), portion.servings)}`;
  const uid = uidOf(m, p); if (!uid) return 'Guests are not part of the pot split';
  const g = potPlateG(S, r, uid), n = recipeServingN(S, r, uid);
  return `${g > 0 ? fmt(g) + ' g from the pot' : 'Add the cooked weight to see grams'} · ${nums(n, 1)}`;
}
const ruleOf = (m, C, p) => { const uid = uidOf(m, p); if (!uid) return ''; const list = C.slot ? inSlot(m, C, uid) : mealsOf(m, C, uid).filter((x) => (x.recipeIds || []).includes(C.sel)); return list.map((x) => x.rule).filter(Boolean).join(' '); };

function mealSection(m, C) {
  const R = recipesOf(m, C), name = (id) => (R.find((x) => x.id === id) || {}).name;
  return C.people.filter((p) => p.me || p.household).map((p) => {
    const uid = uidOf(m, p), who = p.me ? 'You' : p.name, can = p.me || C.editable[uid];
    if (!p.me && !C.theirs[uid]) return note(esc(who) + ' does not share their meals with you.');
    const meals = inSlot(m, C, uid);
    if (!meals.length) return can ? btn('a.cm|' + esc(uid), 'Create ' + C.slot.toLowerCase() + (p.me ? '' : ' for ' + p.name), 'btn--neutral', 'plus') : note(`No ${esc(C.slot.toLowerCase())} planned for ${esc(who)}.`);
    return meals.map((x) => {
      const ids = (x.recipeIds || []).filter(name), more = R.filter((r) => !ids.includes(r.id)), open = (C.more || {})[x.id];
      const taken = ids.map((id) => (can ? `<button type="button" class="chip" data-act="d.a.co|${esc(uid)}|${esc(x.id)}|${esc(id)}" aria-pressed="true" aria-label="Take ${esc(name(id))} out of this meal">${esc(name(id))} ${ic('x', 'icon--s')}</button>` : `<span class="chip">${esc(name(id))}</span>`)).join('');
      const add = can ? (open ? more : more.slice(0, SHOW)).map((r) => `<button type="button" class="chip" data-act="d.a.ci|${esc(uid)}|${esc(x.id)}|${esc(r.id)}" aria-pressed="false" aria-label="Add ${esc(r.name)} to this meal">${ic('plus', 'icon--s')} ${esc(r.name)}</button>`).join('') + (more.length > SHOW && !open ? chip('a.cmore|' + x.id, (more.length - SHOW) + ' more') : '') : '';
      return `<p class="wsub"><b>${esc(who)}</b> · ${esc(x.name)} · ${esc(timeText(x.time) || x.time)}</p>${taken || add ? `<div class="chips" role="group" aria-label="Recipes in ${esc(x.name)} of ${esc(who)}">${taken}${add}</div>` : note('No recipes yet. Make one under Recipes.')}`;
    }).join('');
  }).join('');
}

function detail(m, C, D) {
  const sel = [...C.res.ok, ...C.res.maybe, ...C.res.blocked].find((x) => x.recipeId === C.sel); if (!sel || !C.portions) return '';
  const S = stateFor(m, C), r = S.recipes.find((x) => x.id === C.sel), found = sel.per.filter((x) => x.level !== 'none'), t = C.ticks || {};
  const conf = C.people.filter((p) => p.confirm).map((p) => `<button type="button" class="chip" data-act="d.a.cc|${esc(p.id)}" aria-pressed="${!!(C.confirmed || {})[C.sel + '|' + p.id]}">${esc(p.name)} confirmed this meal</button>`).join('');
  const plates = C.people.map((p, i) => { const rule = ruleOf(m, C, p); return `<li><div class="row dw-static"><span class="row-text"><span class="row-title">${esc(p.name)}</span><span class="row-sub">${esc(plateLine(m, S, r, p, C.portions[i]))}</span>${rule ? `<span class="row-sub">${ic('info', 'icon--s')} ${esc(rule)}</span>` : ''}</span></div></li>`; }).join('');
  const ticked = C.shop.lines.filter((l) => t[C.sel + '|' + l.foodId]).length;
  const lines = C.shop.lines.map((l) => { const on = !!t[C.sel + '|' + l.foodId]; return `<li><button type="button" class="row" data-act="d.a.ct|${esc(l.foodId)}" aria-pressed="${on}"><span class="row-lead">${ic(on ? 'square-check-big' : 'square')}</span><span class="row-text"><span class="row-title">${esc(l.name)}</span></span><span class="row-trail">${Math.round(l.qty * 100) / 100} ${esc(l.unit)}</span></button></li>`; }).join('');
  return `<p class="list-head">${esc(sel.name)}</p>${found.map((x) => `<div class="${(LV[x.level] || LV.amber)[0]}"><span><b>${esc(x.name)}.</b> ${esc(x.lines.join(' ') || (LV[x.level] || LV.amber)[1])}</span></div>`).join('')}${found.length ? '' : note(NO_FINDING + '. ' + CHECK_PACKS)}${conf ? `<div class="chips" role="group" aria-label="Confirmations">${conf}</div>` : ''}<ul class="list" role="list">${plates}</ul>` +
    `<p class="list-head">${C.shop.servings == null ? 'For the whole pot' : 'Shopping for ' + C.shop.servings + ' servings'} · ${ticked} of ${C.shop.lines.length} ticked</p><ul class="list" role="list">${lines}</ul>${r.method ? note(esc(r.method)) : ''}${D.ports && D.ports.grocery ? btn('a.cshop', 'Add to grocery list', 'btn--primary', 'shopping-cart') : ''}`;
}

export function cook(m, D) {
  const C = D.app.cook, P = C.people, res = C.res, slots = slotsOf(m, C);
  const tabs = slots.length ? `<div class="chips" role="group" aria-label="Which meal">${slots.map((s) => chip('a.cslot|' + s, s, sameSlot(s, C.slot))).join('')}${chip('a.cslot|', 'All recipes', !C.slot)}</div>` : '';
  const ppl = `<ul class="list" role="list">${P.map((p, i) => `<li><div class="row dw-static ap-row"><span class="row-text"><span class="row-title">${esc(p.name)}</span><span class="row-sub">${p.confirm ? 'Keeps their list private. Ask them to confirm each meal.' : p.allergies && p.allergies.items.length ? esc(p.allergies.items.map((x) => (ALLERGENS.find((a) => a.key === x.key) || {}).label || x.key).join(', ')) : p.allergies && p.allergies.none ? 'No allergies' : 'Allergies not answered'}</span></span>${fld('cook.people.' + i + '.kcal', 'Wants', p.kcal || '', { mode: 'numeric', unit: 'kcal', max: 4 })}${p.me || p.household ? '' : `<button type="button" class="icon-btn" data-act="d.a.cp.del|${i}" aria-label="Remove ${esc(p.name)}">${ic('x')}</button>`}</div></li>`).join('')}</ul>`;
  const g = C.guest, add = g ? `<div class="dw-fields">${fld('cook.guest.name', 'Name', g.name, { full: 1 })}</div><div class="chips" role="group" aria-label="Allergies of ${esc(g.name || 'this person')}">${ALLERGENS.map((a) => chip('a.cg|' + a.key, a.label, g.keys.includes(a.key))).join('')}</div><div class="wrow2">${btn('a.cg.no', g.none ? 'No allergies ✓' : 'No allergies', 'btn--neutral')}${btn('a.cg.save', 'Add person', 'btn--primary', 'plus')}</div>` : btn('a.cg.new', 'Add a person', 'btn--neutral', 'user-plus');
  const grp = (list, lv) => list.length ? `<p class="list-head">${lv === 'ok' ? NO_FINDING : lv === 'maybe' ? 'Check first' : 'Not for everyone'}</p>${lv === 'ok' ? note(CHECK_PACKS) : ''}<ul class="list" role="list">${list.map((c) => row('a.cr|' + c.recipeId, c.name, lv === 'ok' ? 'Checked for ' + P.length + (P.length === 1 ? ' person' : ' people') : c.per.filter((x) => x.level !== 'none').map((x) => x.name + ': ' + (LV[x.level] || ['', x.level])[1].toLowerCase()).join(' · '), lv === 'ok' ? 'check' : 'circle-alert')).join('')}</ul>` : '';
  const none = res && !(res.ok.length + res.maybe.length + res.blocked.length) ? note(C.slot ? 'No recipes in this meal yet. Add one above.' : 'You have no recipes yet.') : '';
  return { t: 'Cook together', sub: (C.slot ? C.slot + ' · ' : '') + P.length + (P.length === 1 ? ' person' : ' people'),
    b: tabs + (C.slot ? mealSection(m, C) : '') + `<p class="list-head">Who is eating</p>${ppl}${add}` + (res ? grp(res.ok, 'ok') + grp(res.maybe, 'maybe') + grp(res.blocked, 'no') + none : '') + (res ? detail(m, C, D) : ''),
    f: back('library') + btn('a.cgo', 'Check recipes', 'btn--primary', 'search'), detent: 'large' };
}

// ---- actions ----
export function cookActions(c) {
  const { m, D, engine, collect, toast } = c, C = () => D.app.cook;
  const redraw = () => { compute(m, C()); c.redraw(); };
  const saveGuests = async (P) => { if (c.kv) await c.kv.set(GUEST_KEY, P.filter((p) => !p.me && !p.household).map(({ id, name, allergies }) => ({ id, name, allergies }))); };
  async function loadMeals() { const X = C(); X.theirs = {}; X.editable = {}; for (const p of X.people) if (p.household) { X.theirs[p.id] = await engine.meals.of(p.id); X.editable[p.id] = await engine.meals.canEdit(p.id); } }
  async function prep() {
    const g = c.kv ? (await c.kv.get(GUEST_KEY).catch(() => null)) || [] : [], old = D.app.cook;
    D.app.cook = { people: [{ id: 'me', name: 'You', me: true, allergies: m.allergies }, ...(await householdPeople(engine, c.ports)), ...g], guest: null, sel: null, ticks: (old && old.ticks) || {}, confirmed: {} };
    await loadMeals();
    C().slot = defaultSlot(slotsOf(m, C()), c.ports.hour ? c.ports.hour() : new Date().getHours()); compute(m, C());
  }
  const after = async () => { await c.reload(); await loadMeals(); redraw(); };
  // one change to one person's meal, with its Undo
  async function change(spec, msg) {
    const r = await engine.meals.save(spec);
    if (!r.ok) return c.say({ msg: r.why === 'permission' ? 'You need their Diet edit right to change their meals.' : 'Could not change the meal. Try again.' });
    await after(); toast(msg, async () => { await r.undo(); await loadMeals(); setTimeout(redraw, 0); });
  }
  const mealBy = (uid, id) => mealsOf(m, C(), uid).find((x) => x.id === id);
  const A = {
    'a.cslot': async (s) => { collect(); C().slot = s; C().sel = null; redraw(); },
    'a.co': async (a) => { collect(); const [uid, mid, rid] = a.split('|'), x = mealBy(uid, mid); if (x) await change({ person: uid, id: mid, recipeIds: (x.recipeIds || []).filter((i) => i !== rid) }, 'Taken out of ' + x.name.toLowerCase()); },
    'a.ci': async (a) => { collect(); const [uid, mid, rid] = a.split('|'), x = mealBy(uid, mid); if (x) await change({ person: uid, id: mid, recipeIds: [...(x.recipeIds || []), rid] }, 'Added to ' + x.name.toLowerCase()); },
    'a.cm': async (uid) => { collect(); const slot = C().slot, p = C().people.find((x) => uidOf(m, x) === uid), at = C().people.map((x) => uidOf(m, x)).filter(Boolean).flatMap((u) => inSlot(m, C(), u))[0]; await change({ person: uid, slot, name: slot, time: at ? at.time : '12:00 PM', recipeIds: [] }, slot + ' created' + (p && !p.me ? ' for ' + p.name : '')); },
    'a.cmore': async (id) => { collect(); C().more = { ...(C().more || {}), [id]: true }; c.redraw(); },
    'a.ct': async (foodId) => { collect(); const k = C().sel + '|' + foodId; C().ticks[k] = !C().ticks[k]; c.redraw(); },
    'a.cg.new': async () => { collect(); C().guest = { name: '', keys: [], none: false }; c.redraw(); },
    'a.cg': async (key) => { collect(); const g = C().guest, i = g.keys.indexOf(key); if (i < 0) g.keys.push(key); else g.keys.splice(i, 1); g.none = false; c.redraw(); },
    'a.cg.no': async () => { collect(); const g = C().guest; g.none = !g.none; if (g.none) g.keys = []; c.redraw(); },
    'a.cg.save': async () => {
      collect(); const X = C(), g = X.guest; if (!(g.name || '').trim()) return c.say({ msg: 'Add their name.' }); if (!g.keys.length && !g.none) return c.say({ msg: 'Tick what they are allergic to, or No allergies.' });
      let al = { answered: true, none: g.none, items: [] }; for (const k of g.keys) al = setAllergy(al, k, 'allergy');
      X.people.push({ id: 'g' + Date.now().toString(36) + X.people.length, name: g.name.trim().slice(0, 40), allergies: al }); X.guest = null; await saveGuests(X.people); redraw();
    },
    'a.cc': async (id) => { collect(); const X = C(), k = X.sel + '|' + id; X.confirmed[k] = !X.confirmed[k]; c.redraw(); },
    'a.cp.del': async (i) => { collect(); const X = C(); X.people.splice(+i, 1); await saveGuests(X.people); redraw(); },
    'a.cgo': async () => { collect(); redraw(); },
    'a.cr': async (id) => { collect(); C().sel = id; redraw(); },
    'a.cshop': async () => { const ids = await c.ports.grocery.addLines(C().shop.lines.map((l) => ({ name: l.name }))); toast(ids.length ? 'Added ' + ids.length + ' to your list' : 'Already on your list', ids.length ? () => c.ports.grocery.removeLines(ids) : null); },
  };
  return { A, prep };
}
