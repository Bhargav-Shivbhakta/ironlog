// Laptop · List (design/grocery-10.html l2): the week, two store columns, the open item in a pane on the right.
import { ic, esc, money, money2 } from './html.js';
import { warnText } from './widget-views.js';
import { itemSheet, lineExtra } from './sheets-a.js';
import { weekStart } from '../../engines/grocery/cycle.js';
import { pane, head, lbtn, ul, status, empty, grouped, storeHead, lineTick, dayName, weekdayDate, qtyText } from './laptop-util.js';

export async function prepList(ctx) {
  const { m, st } = ctx, D = m.D; st.groups = await grouped(m);
  const open = D.items.find((x) => x.id === st.sel) || (st.sel === 'none' ? null : st.groups.flatMap((s) => s.sections.flatMap((c) => c.items)).find((x) => !x.done));
  st.open = open ? open.id : null; st.cheaper = {};
  if (open && open.pid) { const c = await m.g.cheaper(open.pid, open.s); if (c) st.cheaper[open.id] = { store: c.store, save: c.save }; }
  if (ctx.has('family')) { try { await ctx.api.prep('family'); } catch { /* no household: no asks */ } }
  st.sources = m.g.smart && m.g.smart.sources ? await m.g.smart.sources(D.wk) : null;
  st.skipped = null;
  if (m.g.smart && m.g.smart.build && m.meals && D.wk === D.active) { try { const r = await m.g.smart.build(await m.meals({ days: 7 }), {}); st.smart = r; st.skipped = r.skipped; } catch { /* no meals: no skipped box */ } }
}

const tag = (icn, text, app) => `<span class="d-src lr-tag"${app ? ` data-app="${app}"` : ''}>${ic(icn, 'icon--s')}${text}</span>`;
const mealsOf = (x) => { const n = (x.raw && x.raw.note) || ''; return n.startsWith('For ') ? n.slice(4).split(', ') : []; };
const tagOf = (x) => { const src = x.raw && x.raw.source, meals = mealsOf(x); return meals.length > 1 ? tag('layers', meals.length + ' meals') : src === 'staples' || src === 'schedule' ? tag('repeat', 'Staple') : src === 'skin' ? tag('sparkles', 'Skin', 'skin') : ''; };
const row = (ctx, x) => { const D = ctx.m.D, sel = x.id === ctx.st.open, w = warnText(D, x), who = x.raw && x.raw.by;
  return `<li${sel ? ' aria-current="true"' : ''}><div class="row lr${sel ? ' lr--sel' : ''}${x.done ? ' done' : ''}">${lineTick(x)}<button type="button" class="lr-open" data-act="g.lapitem|${x.id}" aria-label="${esc(x.n)}: amount and price"><span class="row-title">${esc(x.n)}</span><span class="row-sub">${esc([qtyText(x), ...mealsOf(x)].join(', '))}${x.done ? ' · bought ' + x.b : x.b ? ' · ' + x.b + ' bought' : ''}${x.alt ? ' · ' + esc(x.alt) : ''}${lineExtra(x) ? ' · ' + esc(lineExtra(x)) : ''}${w ? status(w, 'danger', 'triangle-alert') : ''}</span></button><span class="row-trail">${tagOf(x)}${who ? `<span class="avatar avatar--2" role="img" aria-label="${esc(who)}">${esc(String(who)[0])}</span>` : ''}<span class="lr-p">${money2(x.done ? (x.pp != null ? x.pp : x.p) * x.b : x.p * x.q)}</span></span></div></li>`; };
const storeBlock = (ctx, s) => { const cat = ctx.m.ui.cat;
  const secs = s.sections.map((c) => ({ ...c, items: c.items.filter((x) => cat === 'All' || x.c === cat) })).filter((c) => c.items.length);
  return secs.length ? `<div class="lstore">${storeHead({ store: s.store, sections: secs })}${secs.map((c) => `<div class="d-grp"><p class="d-gh">${esc(c.section)}<span>${c.items.length}</span></p><ul class="list" role="list">${c.items.map((x) => row(ctx, x)).join('')}</ul></div>`).join('')}</div>` : ''; };

function hero(ctx) {
  const { m, st } = ctx, D = m.D, w = D.cur, s = w.stats, i = D.wk, start = weekStart(D.s.startDate, i), noPrice = D.items.filter((x) => !x.done && !x.p).length;
  const title = w.done ? 'Trip done' : i === D.active ? 'Shop ' + dayName(start) : w.label;
  const src = st.sources ? [['apple', 'diet', st.sources.meals, 'meal'], ['repeat', 'grocery', st.sources.staples, 'staple'], ['sparkles', 'skin', st.sources.skin, 'from Skin']].filter((x) => x[2] > 0)
    .map((x) => `<span class="d-src" data-app="${x[1]}">${ic(x[0], 'icon--s')}${x[2]} ${x[3] === 'from Skin' ? x[3] : x[3] + (x[2] === 1 ? '' : 's')}</span>`).join('') : '';
  const nav = (d, label, icn, off) => `<button type="button" class="icon-btn" data-act="g.wk|${d}" aria-label="${label}"${off ? ' disabled' : ''}>${ic(icn)}</button>`;
  return `<div class="lhero"><div class="lhero-l"><div class="lweek"><p class="d-hl">${esc(title)}</p>${nav(i - 1, 'Previous week', 'chevron-left', i <= 1)}${nav(i + 1, 'Next week', 'chevron-right')}</div>` +
    `<div class="d-line"><span>${esc(w.label)} · ${esc(i === D.active && !w.done ? weekdayDate(start).split(' ').slice(1).join(' ') : weekdayDate(start))}, ${s.n} item${s.n === 1 ? '' : 's'}${s.bought ? ', ' + s.bought + ' bought' : ''}, about ${money(s.planned)} of ${money(D.budget)}</span>${lbtn('g.lapwhy', 'Why?', 'btn--plain btn--s', null, ` aria-expanded="${!!st.why}"`)}</div>` +
    (st.why ? `<p class="basis">${ic('info', 'icon--s')}<span>Planned adds up each line at its last price. Spent so far: ${money2(s.spent)}.${noPrice ? ' ' + noPrice + (noPrice === 1 ? ' item has' : ' items have') + ' no price yet.' : ''}</span></p>` : '') +
    `<div class="bar lhero-bar"><span style="--v:${Math.round(Math.min(1, D.budget ? s.planned / D.budget : 0) * 100)}%"></span></div>${src ? `<div class="d-srcs">${src}</div>` : ''}</div>` +
    `<div class="d-act">${D.canFinish && D.items.length ? lbtn('g.finish', 'Finish trip', 'btn--plain', 'check') : ''}${lbtn('g.shop', 'Start shopping', 'btn--primary', 'shopping-basket')}</div></div>`;
}

const skipped = (ctx) => (ctx.st.skipped && ctx.st.skipped.length ? `<details class="d-skip"${ctx.st.skipOpen === false ? '' : ' open'}><summary>${ic('package', 'icon--s')}<span>Skipped ${ctx.st.skipped.length} you have</span>${ic('chevron-down', 'icon--s chev')}</summary>${ul(ctx.st.skipped.map((x) => `<div class="row"><span class="row-text"><span class="row-title">${esc(x.name)}</span><span class="row-sub">${esc(x.why || '')}</span></span>${lbtn('g.lapputback|' + esc(x.key), 'Put back', 'btn--plain btn--s', 'undo-2')}</div>`))}</details>` : '');

function itemPane(ctx) {
  const { m, st } = ctx, x = m.D.items.find((y) => y.id === st.open);
  if (!x) return pane('Item', head('Item'), empty(m.D.items.length ? 'Pick an item in the list to change it.' : 'Nothing on the list yet.'), 'lpane');
  const c = itemSheet(m, { id: x.id, cheaper: st.cheaper }), stores = [...new Set([...m.D.stores, x.s])];
  const move = m.g.stores && m.g.stores.assignLine ? `<label class="field"><span class="field-label">Store</span><span class="selwrap"><select class="input" data-chg="g.atstore|${x.id}" aria-label="Store for ${esc(x.n)}">${stores.map((s) => `<option${s === x.s ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select>${ic('chevron-down')}</span></label>` : '';
  return pane('Item', head(x.n, c.sub, `<button type="button" class="icon-btn" data-act="g.lapitemclose" aria-label="Close item">${ic('x')}</button>`), `${c.b}${move}<div class="inline-actions">${lbtn('g.lapgo|prices', 'Prices', 'btn--neutral btn--s', 'tag')}</div><div class="lfoot">${c.f}</div>`, 'lpane litem');
}

// what the family is asking for, and who is out shopping (the Family area's data; the pane only shows when there is something)
function asks({ X }) {
  const F = X.fam; if (!F || (!F.asks.length && !F.live)) return '';
  const rows = F.asks.slice(0, 4).map((a) => `<div class="row"><span class="row-text"><span class="row-title">${esc(a.name)}${a.qty > 1 ? ' × ' + a.qty : ''}</span><span class="row-sub">${esc(a.byName)}</span></span>${lbtn('g.approve|' + esc(a.id), 'Approve', 'btn--secondary btn--s')}</div>`);
  const live = F.live ? `<button type="button" class="row" data-act="g.lapgo|family"><span class="row-text"><span class="row-title">${esc(F.live.mine ? 'My live trip' : F.live.byName + ' is shopping')}</span><span class="row-sub">${F.live.done} of ${F.live.of} bought · live</span></span>${ic('chevron-right', 'icon--s chev')}</button>` : '';
  return pane('Asks', head('Asks', '', lbtn('g.lapgo|family', 'Family', 'btn--plain btn--s')), (rows.length ? ul(rows) : '') + (live ? ul([live]) : ''));
}

export function renderList(ctx) {
  const { m, st } = ctx, D = m.D, cats = [...new Set(D.items.map((x) => x.c))];
  if (m.ui.cat !== 'All' && !cats.includes(m.ui.cat)) m.ui.cat = 'All';
  const groups = st.groups, one = groups.length === 1;
  const blocks = groups.map((s) => storeBlock(ctx, s));
  // one store: its aisles fill both columns; more: the first store, then the others
  let a = blocks[0] || '', b = blocks.slice(1).join('');
  if (one) { const s = groups[0], half = Math.ceil(s.sections.length / 2); a = storeBlock(ctx, { store: s.store, sections: s.sections.slice(0, half) }); b = s.sections.length > half ? storeBlock(ctx, { store: s.store, sections: s.sections.slice(half) }) : ''; }
  const chips = cats.length > 1 ? `<div class="chips" role="group" aria-label="Category">${['All', ...cats].map((c) => `<button type="button" class="chip" data-act="g.cat|${esc(c)}" aria-pressed="${m.ui.cat === c}">${esc(c)}</button>`).join('')}</div>` : '';
  const coming = D.weeks.filter((x) => x.w !== D.wk).map((p) => `<button type="button" class="row" data-act="g.wk|${p.w}"><span class="row-text"><span class="row-title">${esc(p.label)} · ${esc(p.dates)}</span><span class="row-sub">${p.done ? 'Trip complete · ' + money2(p.record ? p.record.actual : p.stats.spent) : p.stats.n + ' items · about ' + money(p.stats.planned) + ' planned'}</span></span>${ic('chevron-right', 'icon--s chev')}</button>`);
  return hero(ctx) + chips + `<div class="lcols lcols--list"><div class="lcol">${D.cur.done ? '' : `<button type="button" class="fieldbtn" data-act="g.lapgo|add">${ic('plus')}<span>Add, paste or snap a list</span>${ic('camera', 'icon--s')}</button>`}${a || empty('Nothing on the list for this week.')}${coming.length ? `<div class="lstore"><p class="d-colh">Coming up</p>${ul(coming)}</div>` : ''}</div>` +
    `<div class="lcol">${b}${skipped(ctx)}</div><div class="lcol lside">${itemPane(ctx)}${asks(ctx)}</div></div>`;
}
