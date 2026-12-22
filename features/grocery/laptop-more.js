// Laptop pages made from the areas' own views (design/grocery-10.html l3-l5, l8, l9, l11) and the app's other views. Each uses the controller's prep and
// view for the phone sheet of the same name (laptop.js ctx.api), so every control is the one already handled; only the layout is the laptop's.
import { ic, esc, fmtDate } from './html.js';
import { addDays, parseKey, weekday } from '../../engines/time/civil.js';
import { parseList } from '../../engines/grocery/shop-capture.js';
import { pane, head, lbtn, ul, empty, dayName } from './laptop-util.js';

const NOT_IN = 'This part is not ready yet.';
// a view of a phone sheet as a pane: its title, body and (under it) its main buttons
export function viewPane(ctx, name, title, cls) {
  const c = ctx.has(name) ? ctx.api.view(name) : null;
  if (!c) return pane(title, head(title), empty(NOT_IN), cls);
  return pane(title || c.t, head(title || c.t, c.sub), `<div class="lframe">${c.b}</div>${c.f ? `<div class="lfoot">${c.f}</div>` : ''}`, cls);
}

// ---- Add to the list (l4): find or type, paste, and what was read ----
export function renderAdd(ctx) {
  const { m, X } = ctx;
  return `<div class="lcols lcols--add"><div class="lcol">${viewPane(ctx, 'add', 'Add to the list')}</div><div class="lcol">${viewPane(ctx, 'cappaste', X.paste === 'recipe' ? 'From a recipe' : 'Paste a list')}</div>` +
    `<div class="lcol">${X.cap ? viewPane(ctx, 'capcheck', 'Check what we read') : pane('What we read', head('What we read'), empty(m.D.cur.done ? 'This week’s trip is done. New items go on the next one.' : 'Paste a list or add a photo. What we read shows here before anything is added.'))}</div></div>`;
}
export function addTyped(box, value) {      // the same as the phone sheet: a typed list of several items is checked first
  const items = parseList(value), many = items.length > 1 || (items[0] && items[0].qty > 1);
  box.form.dataset.form = many ? 'g.capq' : 'g.addq';
  if (many) { const r = box.closest('.g-lap').querySelector('#ga-res'); if (r) r.innerHTML = lbtn('g.capline', 'Check ' + items.length + (items.length === 1 ? ' item' : ' items'), 'btn--primary', 'list-checks'); }
  return many;
}

// ---- Meals (l3): the week, and the list it makes ----
export async function prepMeals(ctx) {
  const { m, st } = ctx, today = ctx.today();
  st.week = m.meals ? await m.meals({ from: today, days: 7 }).catch(() => []) : [];
  if (ctx.has('lunch')) await ctx.api.prep('lunch');
}
export function renderMeals(ctx) {
  const { st, X } = ctx, today = ctx.today(), swaps = (X.smart && X.smart.swaps) || [];
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const strip = days.map((d) => { const meals = [...new Set((st.week || []).filter((x) => x.date === d).map((x) => x.name))], busy = swaps.find((s) => s.date === d);
    return `<li class="wk${meals.length ? '' : ' wk--none'}${busy ? ' wk--busy' : ''}"><p class="wk-d">${dayName(d).slice(0, 3)} ${parseKey(d).d}</p>${meals.length ? meals.map((n) => `<p class="wk-m">${esc(n)}</p>`).join('') : '<p class="wk-t">Nothing planned</p>'}${busy ? '<p class="wk-n">Busy evening</p>' : ''}</li>`; }).join('');
  return `${pane('This week', head('This week', 'Meals from Diet'), `<ul class="wkstrip" role="list">${strip}</ul>`)}<div class="lcols lcols--two"><div class="lcol">${viewPane(ctx, 'smart', 'The list it makes')}</div><div class="lcol">${viewPane(ctx, 'lunch', 'Lunchbox')}</div></div>`;
}

// ---- Staples (l5): cycles, the editor, the calendar ----
export async function prepStaples(ctx) {
  const { m, st } = ctx;
  const today = ctx.today(); st.calFrom = addDays(today, -((weekday(today) + 6) % 7));      // back to Monday
  st.cal = m.g.cycles && m.g.cycles.calendar ? await m.g.cycles.calendar(st.calFrom, 35) : [];
}
function calendar(ctx) {
  const { st } = ctx, today = ctx.today(), cells = [], names = new Map();
  for (const e of st.cal || []) names.set(e.date, [...(names.get(e.date) || []), e.name]);
  for (let i = 0; i < 35; i++) { const k = addDays(st.calFrom, i), n = names.get(k) || [];
    cells.push(`<li class="cal-d${k === today ? ' cal-today' : ''}"${n.length ? ` title="${esc(n.join(', '))}"` : ''}><span class="cal-n">${parseKey(k).d}</span><span class="cal-m">${n.length ? '<i class="cm" aria-hidden="true"></i>' : ''}<span class="sr-only">${esc(n.join(', '))}</span></span></li>`); }
  const next = (st.cal || []).filter((e) => e.date >= today).slice(0, 6);
  return pane('Calendar', head('Calendar', 'The days a cycle is due'), `<ul class="cal" role="list">${['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((x) => `<li class="cal-h" aria-hidden="true">${x}</li>`).join('')}${cells.join('')}</ul>` +
    (next.length ? ul(next.map((e) => `<div class="row"><span class="row-text"><span class="row-title">${esc(e.name)}</span><span class="row-sub">${esc(fmtDate(e.date))}</span></span></div>`)) : empty('No cycle is due in these five weeks.')), 'lpane');
}
export function renderStaples(ctx) {
  const editor = ctx.st.part === 'cycle' && ctx.X.cy ? viewPane(ctx, 'cycle', ctx.X.cy.id ? 'Change cycle' : 'New cycle') : pane('Cycle', head('Cycle'), empty('Pick a cycle to change it, or make a new one.'));
  return `<div class="lcols lcols--add"><div class="lcol">${viewPane(ctx, 'staples', 'Staples')}</div><div class="lcol">${editor}</div><div class="lcol">${calendar(ctx)}</div></div>`;
}

// ---- Family (l8) ----
export function renderFamily(ctx) { return `<div class="lcols lcols--two"><div class="lcol">${viewPane(ctx, 'family', 'Family')}</div><div class="lcol">${viewPane(ctx, 'onway', 'On my way')}</div></div>`; }

// ---- Send to my store (l9) ----
export function renderSend(ctx) {
  const c = ctx.has('send') ? ctx.api.view('send') : null;
  if (!c) return pane('Send to my store', head('Send to my store'), empty(NOT_IN));
  return pane('Send to my store', head('Send to my store', c.sub), `<div class="lframe lframe--send">${c.b}</div>${c.f ? `<div class="lfoot lfoot--narrow">${c.f}</div>` : ''}`);
}

// ---- Automations (l11): one line per rule ----
const MODE = { do: 'Do it', ask: 'Ask me', off: 'Off', on: 'On' };
export function renderAutomations(ctx) {
  const A = ctx.X.auto; if (!A) return empty('Automations did not load.');
  const rules = A.rules.map((r) => `<li class="la-r"><span class="row-lead" aria-hidden="true">${ic('refresh-cw')}</span><span class="la-n">${esc(r.title)}${r.locked ? `<span class="row-sub">${esc(r.locked)}</span>` : r.ready === false ? '<span class="row-sub">Not connected yet.</span>' : ''}</span><span class="seg seg--block la-t" role="radiogroup" aria-label="${esc(r.title)}">${r.modes.map((v) => `<button type="button" role="radio" aria-checked="${r.mode === v}" data-act="g.automode|${esc(r.id)}|${v}">${MODE[v]}</button>`).join('')}</span></li>`).join('');
  const waiting = A.proposals.map((p) => `<div class="row row--col"><span class="row-text"><span class="row-title">${esc(p.text)}</span></span><span class="inline-actions">${lbtn('g.autoyes|' + p.id, 'Do it', 'btn--secondary btn--s', 'check')}${lbtn('g.autono|' + p.id, 'Not now', 'btn--plain btn--s')}</span></div>`);
  const log = A.recent.map((e) => `<div class="row"><span class="row-text"><span class="row-title">${esc(e.text)}</span><span class="row-sub">${e.undone ? 'Undone · ' : ''}${esc(fmtDate(new Date(e.at).toLocaleDateString('en-CA')))}</span></span>${e.undone ? '' : lbtn('g.autoback|' + e.runId, 'Undo', 'btn--plain btn--s', 'undo-2')}</div>`);
  return `<div class="lcols lcols--side"><div class="lcol">${pane('Automations', head('Automations'), `<ul class="list la" role="list">${rules}</ul>`)}</div><div class="lcol lside">${pane('Waiting for you', head('Waiting for you'), waiting.length ? ul(waiting) : empty('Nothing is waiting.'), 'lpane')}${pane('Recent', head('Recent'), log.length ? ul(log) : empty('Nothing has run yet.'), 'lpane')}</div></div>`;
}

// ---- the other views: their blocks flow into columns ----
export function renderFramed(ctx, name) {
  const c = ctx.has(name) ? ctx.api.view(name) : null;
  if (!c) return empty(NOT_IN);
  return `<div class="lpagehead"><h2 class="ph-t">${esc(c.t)}${c.sub ? `<span class="ph-s">${esc(c.sub)}</span>` : ''}</h2></div><div class="lframe lframe--cols lframe--${name}">${c.b}</div>${c.f ? `<div class="lfoot lfoot--narrow">${c.f}</div>` : ''}`;
}
