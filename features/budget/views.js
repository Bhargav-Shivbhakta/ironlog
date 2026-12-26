// The widget bodies S, M, L, Wide, Tall, ported from design/widgets/budget.html (APP.W and its helpers) onto the engine's numbers.
import { myShareOf } from '../../engines/budget/month.js';
import { summary as recurSummary } from '../../engines/budget/recurring.js';
import { currencyWords } from '../../engines/budget/core.js';
import { ic, esc, btn, ibtn, seg, chips, bar, tileNum, tileMeter, tbar, xr, money, dayName } from './html.js';

export const fx = (m) => (v, o) => money(v, o, m.sym);
const WHO = (m) => [['mine', 'Mine'], ['you', 'Shared, I paid'], ...m.others().map((o) => ['m:' + o.uid, `${o.name} paid`])];
const billNeeds = (v) => v.needs.filter((x) => x.kind === 'bill');
const settleNeed = (v) => v.needs.find((x) => x.kind === 'settle');
const needText = (m, x) => (x.kind === 'bill' ? 'Pay ' + x.name : x.kind === 'debt' ? x.name + ' payment' : x.kind === 'maturity' ? x.name + ' matures' : x.kind === 'settle' ? `settle ${fx(m)(x.amount)}` : `review ${x.count} new`);

export function monthMeter(m, v) {
  const $ = fx(m), f = v.month; if (!f.hasLimit) return `<button type="button" class="meterbtn" data-act="b.month" aria-label="${$(f.spent, { round: 1 })} spent this month. Open the month"><span class="meter-top"><b>${$(f.spent, { round: 1 })} spent</b><span>No monthly budget yet ${ic('chevron-right', 'icon--s chev')}</span></span>${bar(0)}</button>`;
  const p = f.pace, tail = `${p.text} · ${$(p.amount, { round: 1 })} ${p.under ? 'under' : 'over'}`;
  return `<button type="button" class="meterbtn" data-act="b.month" aria-label="${$(f.spent, { round: 1 })} spent of ${$(f.limit)}, ${p.text.toLowerCase()}. Open the month: categories and projected balance"><span class="meter-top"><b>${$(f.spent, { round: 1 })} of ${$(f.limit)}</b><span>${tail} ${ic('chevron-right', 'icon--s chev')}</span></span>${bar(f.spent / f.limit, f.spent > f.limit)}</button>`;
}
export function needsLine(m, v) {
  const n = v.needs;
  if (!n.length) return `<button type="button" class="needs calm" data-act="b.needs">${ic('circle-check', 'icon--s')}<span class="t">Nothing needs you<small>Bills paid, shared money even</small></span>${ic('chevron-right', 'icon--s chev')}</button>`;
  return `<button type="button" class="needs" data-act="b.needs">${ic('bell', 'icon--s')}<span class="t">${n.length} thing${n.length > 1 ? 's need' : ' needs'} you<small>${esc(n.map((x) => needText(m, x)).join(' · '))}</small></span>${ic('chevron-right', 'icon--s chev')}</button>`;
}
// carried: the month sheet adds a line when an envelope category brings money (or a shortfall) from earlier months
export function catMeter(m, c, carried) { const $ = fx(m), o = c.spent > c.budget; const [open, close] = carried && c.id ? [`<button type="button" class="cm cmbtn" data-act="b.catedit|${c.scope}|${esc(c.id)}" aria-label="${esc(`${c.name}: ${$(c.spent, { round: 1 })} of ${$(c.budget)}. Change this budget`)}">`, '</button>'] : ['<div class="cm">', '</div>']; return `${open}<div class="meter-top"><b>${esc(c.name)}</b><span>${$(c.spent, { round: 1 })} of ${$(c.budget)}${close === '</button>' ? ic('chevron-right', 'icon--s chev') : ''}</span></div>${bar(c.spent / c.budget, o)}${carried && c.carry ? `<p class="wsub">${c.carry > 0 ? `Includes ${$(c.carry, { round: 1 })} carried over` : `Less ${$(-c.carry, { round: 1 })} carried over`}</p>` : ''}${close}`; }
const spark = (m, v) => { const $ = fx(m), P = v.proj, pts = P.pts, mx = Math.max(...pts), mn = Math.min(0, P.min), W = 300, H = 56, pad = 4, y = (q) => pad + (H - 2 * pad) * (1 - (q - mn) / ((mx - mn) || 1)), x = (i) => i * (W / 30);
  const d = pts.map((q, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(q).toFixed(1)).join(' ');
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Projected balance for 30 days: from ${$(pts[0], { round: 1 })} today to about ${$(P.end, { round: 1 })}, lowest ${$(P.min, { round: 1 })}"><path class="ar" d="${d} L${W} ${H} L0 ${H} Z"/><path class="ln" d="${d}" vector-effect="non-scaling-stroke"/></svg>`; };
export function projLine(m, v, short) {
  const $ = fx(m), P = v.proj;
  if (short) return `<div class="meter-top"><b>In 30 days, about ${$(P.end, { round: 1 })}</b><span>lowest ${$(P.min, { round: 1 })}</span></div>${spark(m, v)}`;
  return `<div class="meter-top"><b>In 30 days, about ${$(P.end, { round: 1 })}</b><span>now ${$(P.start, { round: 1 })}</span></div>${spark(m, v)}<p class="wsub">Lowest ${$(P.min, { round: 1 })} on ${dayName(P.minDate)}. Bills, repeats and pay included.</p>`;
}
export function panelAdd(m, v) {
  const q = m.state.q, $ = fx(m);
  return `<form data-form="b.quick" class="wrow2 nowrap"><div class="input-wrap flex1"><input class="input mini-input" id="q-amt" name="amt" inputmode="decimal" autocomplete="off" aria-label="Amount in ${currencyWords()}" placeholder="Amount" data-bind="q.amt" value="${esc(q.amt)}"><span class="affix">${esc(m.sym)}</span></div>${ibtn('more', 'ellipsis', 'More details: income, date, note, split, repeat')}<button class="btn btn--primary btn--s" type="submit">${ic('plus', 'icon--s')}Add</button></form>` +
    chips('Category', v.catNames.map((c) => [c]), q.cat, 'qcat').replace('class="chips"', 'class="chips chips--scroll"') +
    (WHO(m).length > 3 ? chips('Whose spending', WHO(m), q.who, 'qwho') : seg('Whose spending', WHO(m).map(([v, l]) => [v, esc(l)]), q.who, 'qwho', 'seg--block seg--grow')) + xr(`<div class="wrow2">${btn('more', 'More details', 'btn--plain btn--flush', null, 'More details: income, date, note, split, repeat')}</div>`);
}
export function txRow(m, r) {
  const $ = fx(m); return `<button type="button" class="wl rowbtn" data-act="b.edit|${r.scope}|${esc(r.id)}" aria-label="${esc(`${r.n}, ${$(r.amt)}, ${r.sub}`)}. Edit"><span class="t"><span>${esc(r.n)}</span><small>${esc(r.sub)}</small></span><span class="v${r.inc ? ' pos' : ''}">${r.inc ? '+' : ''}${$(r.amt)}</span>${ic('chevron-right', 'icon--s chev')}</button>`;
}
function recentList(m, v, n) {
  const f = m.state.filter, rows = v.rows.slice(0, n);
  return rows.length ? rows.map((r, i) => (i ? xr(txRow(m, r)) : txRow(m, r))).join('') : `<p class="wsub" style="padding:12px 0">Nothing ${f === 'Mine' ? 'of your own' : f === 'Shared' ? 'shared' : ''} yet.</p>`;
}
const panelRecent = (m, v, n) => chips('Show', [['All'], ['Mine'], ['Shared']], m.state.filter, 'filter') + recentList(m, v, n);
export function billRow(m, c) {
  const $ = fx(m), due = c.paid ? 'paid' : 'due ' + dayName(c.date);
  if (c.kind === 'pay') return { d: c.date, h: `<div class="wl"><span class="t">${esc(c.name)}<small>${dayName(c.date)} · into your account</small></span><span class="v pos">+${$(c.amount)}</span></div>` };
  return { d: c.date, h: `<div class="wl"><span class="t">${esc(c.name)}<small>${$(c.amount)} · ${due}${c.kind === 'debt' ? ' · debt minimum' : ''}${c.status === 'overdue' ? ' · overdue' : ''}</small></span>${c.kind === 'bill' ? btn(`bill|${c.scope}|${esc(c.id)}${c.paid ? '|un' : ''}`, c.paid ? 'Unpay' : 'Pay', c.paid ? 'btn--plain' : 'btn--secondary', null, c.paid ? `Mark ${c.name} unpaid` : `Pay ${c.name}, ${$(c.amount)}`) : ''}</div>` };
}
const comingRows = (m, v) => v.coming.map((c) => billRow(m, c)).slice(0, 12);
// the repeats sit under the bills (tap one to change or delete it, straight from here), and a bill can be added from here
function repeatRows(m, v) {
  const $ = fx(m), all = ['personal', 'shared'].flatMap((sc) => ((v.book[sc] && v.book[sc].recurring) || []).map((r) => ({ ...r, _scope: sc })));
  const name = (r) => r.note || v.cl.name(r._scope, r.categoryId), amt = (r) => $(Number(r.amount) || 0);
  const open = (r, cls, inner) => `<button type="button" class="${cls}" data-act="b.rrow|${r._scope}|${esc(r.id)}" aria-label="${esc(`${name(r)}, ${amt(r)}, ${recurSummary(r)}. Change or delete this repeat`)}">${inner}</button>`;
  if (all.length === 1) return open(all[0], 'wl rowbtn', `<span class="t"><span>${esc(name(all[0]))}</span><small>${amt(all[0])} · ${esc(recurSummary(all[0]))}</small></span>${ic('chevron-right', 'icon--s chev')}`);
  // two or more: one row that swipes sideways, so every repeat stays one tap away however small the widget is
  return all.length ? `<div class="chips chips--scroll" role="group" aria-label="Repeats">${all.map((r) => open(r, 'chip', `${esc(name(r))} · ${amt(r)}`)).join('')}</div>` : '';
}
const repeatCount = (v) => ['personal', 'shared'].reduce((n, sc) => n + ((v.book[sc] && v.book[sc].recurring) || []).length, 0);
function panelBills(m, v) {
  const rows = comingRows(m, v), rep = repeatRows(m, v);
  return (rows.length ? rows.map((x, i) => (i > 1 ? xr(x.h) : x.h)).join('') : '<p class="wsub">No bills or paydays in the next 30 days.</p>') + (rep ? xr('<p class="wsec">Repeats</p>') + rep : '') + `<div class="wrow2">${btn('addbill', 'Add a bill', 'btn--plain btn--flush')}${repeatCount(v) > 2 ? btn('allrepeats', 'See all repeats', 'btn--plain') : ''}</div>`;
}
export function sharedHead(m, v) {
  const o = v.owe, n = o.unsettled.length;
  return `<div class="wl"><span class="t"><b>${esc(o.text)}</b><small>${n ? n + ' shared, not settled' : 'Nothing to settle'}</small></span>${o.members.length ? btn('settle', 'Settle all', 'btn--primary', null, 'Settle all') : ''}</div>`;
}
export function sharedRow(m, r) {
  const $ = fx(m), mine = myShareOf(r.raw, m.me);
  return `<div class="wl"><span class="t">${esc(r.n)}<small>${r.payerId === m.me ? `You paid ${$(r.amt)} · others owe ${$(r.amt - mine)}` : `${esc(r.paid)} paid ${$(r.amt)} · you owe ${$(mine)}`}</small></span>${btn('settle1|' + esc(r.id), 'Settle', 'btn--secondary', null, 'Settle ' + r.n)}</div>`;
}
function panelShared(m, v, n) { const u = v.owe.unsettled; return sharedHead(m, v) + (u.length ? u.slice(0, n).map((r, i) => (i ? xr(sharedRow(m, r)) : sharedRow(m, r))).join('') : '<p class="wsub">New shared spending shows here until you settle it.</p>'); }
// the four panels, with two one-tap ways in: Search (every transaction) and All of Budget (every other screen)
const tabs = (m) => `<div class="tabrow">${seg('Budget panel', [['add', 'Add'], ['recent', 'Recent'], ['bills', 'Bills'], ['shared', 'Shared']], m.state.panel, 'panel', 'seg--block')}${ibtn('history', 'search', 'Search all transactions')}${ibtn('menu', 'ellipsis', 'All of Budget')}</div>`;
const panel = (m, v, n) => { const p = m.state.panel; return p === 'add' ? panelAdd(m, v) : p === 'recent' ? panelRecent(m, v, n || 3) : p === 'bills' ? panelBills(m, v) : panelShared(m, v, n || 2); };

export function widgetBody(m, size, look = 'precision') {
  const v = m.state.v; if (!v) return '';
  const $ = fx(m), f = v.month, add = btn('new', 'Add spending', 'btn--secondary'), s = size === 'W' || size === 'T' || size === 'S' || size === 'M' || size === 'L' ? size : 'L';
  if (s === 'S') {
    if (!f.hasLimit) return tileNum($(f.spent, { round: 1 }), 'spent', look) + `<p class="wsub">No budget set</p><div class="wfoot">${add}</div>`;
    const left = v.leftBudget;       // the approved mockup: budget left (limit − spent), the same number the bar under it shows
    if (look === 'daylight') return tileMeter(f.spent / f.limit, $(left, { round: 1 }), 'left') + `<div class="wfoot">${add}</div>`;
    if (look === 'almanac') return tileNum($(left, { round: 1 }), 'left of ' + $(f.limit), look) + tbar(f.spent / f.limit) + `<div class="wfoot">${add}</div>`;
    return tileNum($(left, { round: 1 }), 'left', look) + tbar(f.spent / f.limit) + `<p class="wsub">${f.pace.text}</p><div class="wfoot">${add}</div>`;
  }
  if (s === 'M') {
    const sn = settleNeed(v), nb = billNeeds(v)[0], p = f.pace, o = v.owe, short = o.bal > 0 ? `You are owed ${$(o.bal)}` : o.bal < 0 ? `You owe ${$(-o.bal)}` : 'All settled';     // one short line: with 3 people the full list wrapped and pushed the category line out
    const act = sn ? `<div class="wl"><span class="t">${esc(short)}<small>Shared this month</small></span>${btn('settle', 'Settle all', 'btn--secondary', null, 'Settle all')}</div>`
      : nb ? `<div class="wl"><span class="t">${esc(nb.name)} · ${$(nb.amount)}<small>Due ${dayName(nb.date)}</small></span>${btn(`bill|${nb.scope}|${esc(nb.id)}`, 'Pay', 'btn--secondary', null, 'Pay ' + nb.name)}</div>`
      : '<div class="wl"><span class="t">All settled<small>No bills due this week</small></span></div>';
    const head = f.hasLimit ? `<b class="wbig" style="font-size:var(--type-title-2-size);line-height:var(--type-title-2-line)">${$(v.leftBudget, { round: 1 })}</b> <span class="wsub">left of ${$(f.limit)} · ${p.text.toLowerCase()}</span>` : `<b class="wbig" style="font-size:var(--type-title-2-size);line-height:var(--type-title-2-line)">${$(f.spent, { round: 1 })}</b> <span class="wsub">spent · no budget yet</span>`;
    return `<div class="wl"><span class="t"><button type="button" class="wbtnline" data-act="b.month" aria-label="${f.hasLimit ? `${$(v.leftBudget, { round: 1 })} left of ${$(f.limit)}` : `${$(f.spent, { round: 1 })} spent`}. Open the month">${head}</button></span>${ibtn('new', 'plus', 'Add spending', 'icon-btn--filled')}</div>${bar(f.hasLimit ? f.spent / f.limit : 0, f.spent > f.limit)}${act}${f.closest[0] ? xr(catMeter(m, f.closest[0])) : ''}`;
  }
  if (s === 'L') return monthMeter(m, v) + needsLine(m, v) + tabs(m) + panel(m, v);
  if (s === 'W') return `<div class="wsplit"><div>${monthMeter(m, v)}${needsLine(m, v)}<p class="wsec">Closest to their budget</p>${f.closest.slice(0, 3).map((c, i) => (i > 1 ? xr(catMeter(m, c)) : catMeter(m, c))).join('')}${xr(`<div class="meter"><p class="wsec">Projected balance</p>${projLine(m, v, true)}</div>`)}</div><div>${tabs(m)}${panel(m, v, 4)}${m.state.panel === 'add' ? xr('<p class="wsec">Latest</p>') + v.rows.slice(0, 2).map((r) => xr(txRow(m, r))).join('') : ''}</div></div>`;
  return monthMeter(m, v) + needsLine(m, v) + '<p class="wsec">Categories</p>' + (f.closest.length ? f.closest.map((c, i) => (i > 2 ? xr(catMeter(m, c)) : catMeter(m, c))).join('') : '<p class="wsub">Set category budgets to see them here.</p>') + `<p class="wsec">Projected balance</p><div class="meter">${projLine(m, v)}</div>` + tabs(m) + panel(m, v, 4);
}
