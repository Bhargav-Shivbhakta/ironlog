// The Budget laptop pages (design/laptop-pages-a.html), shown when the app's own page is open on a wide screen; the phone keeps the widget.
// Pages read the whole book (D.book). Every change is one of the widget's own b.* actions, so both layouts write the same records the same way;
// the few b.lp* actions here only move about (month, whose, which row is open, the menu) or save what a page's own field holds.
import { pageKit } from './subs.js';
import { ic, page, seg, nav, b, ib, moreBtn, menu, bar, empty, sw } from '../pages-a.js';
import { esc, money, niceDate, monthYear } from './html.js';
import { panelAdd, needsLine } from './views.js';
import { hasCat, inCat } from '../../engines/budget/core.js';
import { L, scoped, myShareOf, monthSpend, monthIncome, categorySpend, computeForecast, upcomingEvents, accountIncluded, catLookup } from '../../engines/budget/month.js';
import { debtRows, payoffPlan, accountStats, investmentStats, accountsMaturingSoon, interestPreview } from '../../engines/budget/wealth.js';
import { settledList } from '../../engines/budget/shared.js';
import { status, statusLabel } from '../../engines/budget/bills.js';
import { recurNext, summary as recurSummary } from '../../engines/budget/recurring.js';
import { incomeDates } from '../../engines/budget/dates.js';
import { computeTaxReturn, TAX_TABLES, readTaxForm } from '../../engines/budget/tax.js';
import { createBudgetInsights, dataFromBook } from '../../engines/budget/insights.js';
import { cashMonth, monthKeys } from '../../engines/budget/cashcal.js';
import { spendKey, addDays, ymAdd, pad2 } from '../../engines/budget/dates.js';

export const TABS = [['today', 'Today'], '|', ['overview', 'Overview'], ['tx', 'Transactions'], ['bills', 'Bills'], ['subs', 'Subscriptions'], '|', ['accounts', 'Accounts'], ['invest', 'Investments'], ['income', 'Income'], ['debt', 'Debt'], '|', ['shared', 'Shared'], ['forecast', 'Forecast'], ['cash', 'Month ahead'], ['tax', 'Tax'],      // short names: the row fits one line at 1440 with the gear
  ['settings', ic('settings', 'icon--s') + '<span class="sr-only">Settings</span>']];      // the Settings tab: a gear, so the row still fits
// CEO 2026-12-23 (design/budget-door-mockup.html): six tabs on top; a tab that holds more than one page shows them as a second row. Every page of TABS
// stays reachable at its own address (#budget-<page>), so no control or link is lost (TABS above is the full list).
export const GROUPS = [['today', 'Today', ['today']], ['spending', 'Spending', ['overview', 'tx', 'subs']], ['bills', 'Bills', ['bills', 'cash']], ['money', 'Money', ['accounts', 'invest', 'income', 'debt']], ['shared', 'Shared', ['shared']], ['plan', 'Plan', ['forecast', 'tax']]];
const NAMES = Object.fromEntries(TABS.filter(Array.isArray));
export const groupOf = (t) => GROUPS.find((g) => g[2].includes(t)) || null;
export function topTabs(tab) { const g = groupOf(tab); return [...GROUPS.map((x) => [x === g ? tab : x[2][0], x[1]]), TABS[TABS.length - 1]]; }
export function subTabs(tab) { const g = groupOf(tab); if (!g || g[2].length < 2) return ''; return `<nav class="tabs tabs2" aria-label="${esc(g[1])} pages">${g[2].map((k) => `<a href="#budget-${k}" data-app-tab="${k}"${k === tab ? ' aria-current="page"' : ''}>${esc(NAMES[k])}</a>`).join('')}</nav>`; }
export const initPage = () => ({ tab: 'today', month: 0, scope: 'both', sel: '', menu: false, q: '', fs: '', fc: '', who: '', fdays: 30, afford: { what: '', amt: '' } });
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const n = (v) => Number(v) || 0;
const ICONS = [[/eat|restaur|dining|coffee/i, 'utensils'], [/grocer|market/i, 'shopping-basket'], [/home|repair|rent|house/i, 'wrench'], [/bill|util|electric|power/i, 'zap'], [/gift/i, 'gift'], [/transport|car|travel|fuel/i, 'package'], [/health|pharm|medic/i, 'heart'], [/income|pay|salary/i, 'wallet']];
export const catIcon = (name) => (ICONS.find(([re]) => re.test(name || '')) || [0, 'tag'])[1];

export function budgetPage(ctx) {
  const { m, D, P, app } = ctx, book = D.book, set = D.set || {}, today = m.today(), v = m.state.v, cl = catLookup(book);
  const $ = (x, o) => money(x, o), cents = (x) => money(x);
  const nameOf = (u) => (u === m.me ? 'You' : m.nameOf(u));
  const ym = (() => { const tk = spendKey(today), [y, mo] = ymAdd(+tk.slice(0, 4), +tk.slice(5, 7) - 1, P.month); return `${y}-${pad2(mo + 1)}`; })(), cur = P.month === 0;
  const monthName = MONTHS[+ym.slice(5) - 1] + (ym.slice(0, 4) === today.slice(0, 4) ? '' : ' ' + ym.slice(0, 4));
  const scopes = P.scope === 'both' ? ['personal', 'shared'] : [P.scope];
  const txns = scopes.flatMap((sc) => L(book, sc, 'transactions').filter((t) => spendKey(t.date) === ym).map((t) => ({ ...t, _scope: sc })));
  const part = (t) => (t._scope === 'shared' && P.scope === 'both' ? myShareOf(t, m.me) : n(t.amount));
  const spent = txns.filter((t) => t.type === 'expense').reduce((s, t) => s + part(t), 0);
  const cats = scopes.flatMap((sc) => L(book, sc, 'categories').map((c) => ({ ...c, _scope: sc })));
  // a category that is in both books is one row in "Both"
  const catRows = Object.values(cats.reduce((o, c) => { const k = c.name.toLowerCase(), r = o[k] || (o[k] = { id: c.id, scope: c._scope, name: c.name, budget: 0, spent: 0 });
    r.budget += n(c.budget); r.spent += txns.filter((t) => t._scope === c._scope && t.type === 'expense' && hasCat(t, c.id)).reduce((s, t) => s + part(t) * (n(t.amount) ? inCat(t, c.id) / n(t.amount) : 0), 0); return o; }, {})).filter((r) => r.budget || r.spent).sort((a, z) => z.spent - a.spent);
  const limit = P.scope === 'both' && cur ? (v.month.hasLimit ? v.month.limit : 0) : catRows.reduce((s, r) => s + r.budget, 0);
  const days = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5), 0)).getUTCDate(), left = cur ? days - +today.slice(8) : 0;

  const dayHead = (d) => (d === today ? 'Today' : d === addDays(today, -1) ? 'Yesterday' : niceDate(d, today));
  const sorted = (l) => l.slice().sort((a, z) => z.date.localeCompare(a.date) || n(z.createdAt) - n(a.createdAt));
  const who = (t) => (t.type === 'income' ? 'Income' : t._scope === 'shared' ? (t.who === m.me ? 'You paid' : nameOf(t.who) + ' paid') : 'Just mine');
  const catName = (t) => cl.name(t._scope, t.categoryId) || 'Other';
  const txName = (t) => t.note || catName(t);

  // ---------- shared pieces ----------
  const reviewBox = v.reviewCount ? `<div class="box"><span class="ci a">${ic('inbox')}</span><div class="tx"><b>${v.reviewCount} new from the bank</b><span>Waiting for a category</span></div>${b('b.review', 'Review')}</div>` : '';
  const hh = (t, act, label) => `<div class="blkh"><h2 class="hh">${t}</h2>${act ? b(act, label, 'ghost sm', /^Add/.test(label) ? 'plus' : '') : ''}</div>`;
  const rowBtn = (act, icn, t, sub, extra = '', cls = '') => `<div class="rw ${cls}"><button type="button" class="open" data-act="${esc(act)}">${icn ? `<span class="ci">${ic(icn)}</span>` : ''}<span class="tx"><b>${esc(t)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</span></button>${extra}</div>`;
  const amt = (x) => `<span class="amt">${x}</span>`;

  // ---------- Today ----------
  function todayPage() {
    const coming = v.coming.filter((c) => !c.paid).slice(0, 4);
    const owe = v.owe.members.length ? `<div class="box"><span class="av" aria-hidden="true">${esc(m.nameOf(v.owe.members[0].member).charAt(0))}</span><div class="tx"><b>${esc(v.owe.text)}</b><span>${v.owe.unsettled.length} shared, not settled</span></div>${b('b.lptab|shared', 'Settle up')}</div>` : '';
    const groups = sorted(txns).slice(0, 8).reduce((o, t) => { (o[t.date] = o[t.date] || []).push(t); return o; }, {});
    // the phone page (CEO 2026-12-23): the widget's quick add and Needs you sit on Today, as the door had them; the laptop has Add expense in the header
    const phone = cur ? `<div class="b-phone">${needsLine(m, v)}<div class="b-qadd">${panelAdd(m, v)}</div></div>` : '';
    return `<div class="cols"><div class="col">${phone}<div class="hero"><div class="big">${cents(spent)}${limit ? `<small>of ${$(limit, { round: 1 })}</small>` : ''}</div>${limit ? bar(spent / limit, spent > limit) : ''}<div class="row2"><span>${limit ? (spent > limit ? $(spent - limit, { round: 1 }) + ' over' : $(limit - spent, { round: 1 }) + ' left') : 'No budget set'}</span><span>${cur ? left + ' days to go' : esc(monthName)}</span></div></div>
      <h2 class="hh">Categories</h2>${catRows.map((r, ci) => `<button type="button" class="cat${ci > 2 ? ' b-old' : ''}" data-act="b.lprow|categories|${r.scope}|${esc(r.id)}">${ic(catIcon(r.name))}<span>${esc(r.name)}</span>${bar(r.budget ? r.spent / r.budget : 0, r.budget && r.spent > r.budget)}<span>${cents(r.spent)}</span></button>`).join('') || '<p class="sub">No spending yet.</p>'}<div class="b-more">${b('b.lptab|overview', 'All categories', '', 'chevron-right')}</div>
      ${cur && coming.length ? `<div class="blk"><h2 class="hh">Coming up</h2>${coming.map((c) => rowBtn('b.lptab|bills', 'calendar-days', c.name, `${niceDate(c.date, today)}${c.scope === 'shared' ? ', shared' : ''}`, amt(cents(c.amount)))).join('')}</div>` : ''}</div>
      <div class="col">${owe}${reviewBox}${Object.entries(groups).map(([d, l], gi) => `<div class="blk${gi > 1 ? ' b-old' : ''}"><h2 class="hh">${esc(dayHead(d))}</h2>${l.map((t) => rowBtn(`b.lpopen|${t._scope}|${t.id}`, catIcon(catName(t)), txName(t), `${catName(t)}, ${who(t)}`, amt((t.type === 'income' ? '+ ' : '') + cents(n(t.amount))))).join('')}</div>`).join('')}<div class="b-more">${b('b.lptab|tx', 'All transactions', '', 'chevron-right')}</div></div></div>`;
  }
  // ---------- Overview ----------
  function overviewPage() {
    const s = v.snap, inc = monthIncome(txns, ym), sp = spent;
    const goals = set.goals || [], food = app.foodState();
    const cards = createBudgetInsights().run(dataFromBook(book, today, { me: m.me, goals }), { today, viewer: m.me, owner: m.me }), c = cards.find((x) => !x.needs);
    return `<div class="cols"><div class="col"><h2 class="hh">Left to spend</h2><div class="big">${cents(v.left)}</div>
      <div class="kv" style="margin:18px 0 0">${v.useSnap ? `<div><b>${cents(s.bank)}</b><span>In accounts you count</span></div><div><b>+ ${cents(s.inSum)}</b><span>Still coming this month</span></div><div><b>− ${cents(s.outSum)}</b><span>Bills and repeats to pay</span></div>` : `<div style="grid-column:1/-1"><b>${cents(v.leftBudget)}</b><span>Left of your budget. Add an account to see money left.</span></div>`}</div>
      <div class="blk">${hh(esc(monthName), 'b.reviews', 'Month review')}<div class="kv"><div><b>${cents(inc)}</b><span>Income</span></div><div><b>${cents(sp)}</b><span>Spent${P.scope === 'both' ? ', your part' : ''}</span></div><div><b class="${inc >= sp ? 'pos' : ''}">${cents(inc - sp)}</b><span>Saved</span></div></div></div>
      <div class="blk">${hh('Categories', 'b.sec|categories', 'Edit categories')}<div class="scroll"><table><thead><tr><th>Category</th><th class="n">Budget</th><th class="n">Spent</th><th class="n">Left</th><th style="width:22%;padding-inline-start:20px">Used</th></tr></thead><tbody>${catRows.map((r) => `<tr><td><button type="button" class="open" data-act="b.lprow|categories|${r.scope}|${esc(r.id)}">${ic(catIcon(r.name))}${esc(r.name)}</button></td><td class="n">${r.budget ? $(r.budget, { round: 1 }) : ''}</td><td class="n">${cents(r.spent)}</td><td class="n">${r.budget ? cents(r.budget - r.spent) : ''}</td><td style="padding-inline-start:20px">${bar(r.budget ? r.spent / r.budget : 0, r.budget && r.spent > r.budget)}</td></tr>`).join('')}</tbody></table></div></div></div>
      <div class="stack"><div>${hh('Goals', 'b.lpgnew', 'Add a goal')}${goals.map((g) => `<div class="rw"><button type="button" class="open" data-act="b.lpgoal|${esc(g.id)}"><span class="tx"><b>${esc(g.name)}</b><span>${$(n(g.saved))} of ${$(n(g.target))}${g.due ? ', by ' + esc(monthYear(g.due)) : ''}</span>${bar(n(g.saved) / n(g.target || 1))}</span></button>${b('b.lpgadd|' + g.id, 'Add money', 'sm')}</div>`).join('') || '<p class="sub">No goals yet.</p>'}</div>
      <div>${hh('Food limit', 'b.sec|food', 'Change')}<div class="rw t"><div class="tx"><b>${food.limit ? `${cents(food.spent)} of ${$(food.limit)}` : 'No food limit set'}</b><span>Shared with Diet and Grocery</span></div></div></div>
      <div>${hh('Insights', 'b.reviews', 'Year review')}${c ? `<div class="card"><b>${esc(c.headline)}</b><span class="sub">${esc(c.support || '')}</span><div>${b('b.sec|charts', 'Why?', 'ghost sm')}</div></div>` : `<div>${b('b.sec|charts', 'Open insights', 'sm')}</div>`}</div></div></div>`;
  }
  // ---------- Transactions, with the open one beside ----------
  function txPage() {
    const q = P.q.trim().toLowerCase(), list = sorted(txns).filter((t) => (!q || `${txName(t)} ${catName(t)}`.toLowerCase().includes(q)) && (!P.fc || catName(t) === P.fc) && (!P.who || (t.who || m.me) === P.who));
    const sel = list.find((t) => `${t._scope}|${t.id}` === P.sel), narrow = !!sel, cols = narrow ? 4 : 5;
    const names = [...new Set(txns.map(catName))].sort();
    const split = (t) => (t._scope !== 'shared' ? 'Just mine' : t.splitPct ? Object.values(t.splitPct).map((x) => Math.round(x)).join(' / ') : t.shares ? `${Object.keys(t.shares).length} people` : 'Shared');
    let day = '';
    const rows = list.map((t) => { const head = t.date !== day ? `<tr class="grp"><td colspan="${cols}">${esc(dayHead(day = t.date))}</td></tr>` : ''; return `${head}<tr class="${sel && sel.id === t.id ? 'sel' : ''}"><td><button type="button" class="open" data-act="b.lpopen|${t._scope}|${esc(t.id)}">${ic(catIcon(catName(t)))}<span>${esc(txName(t))}</span></button></td><td class="lite">${esc(catName(t))}</td><td class="lite">${esc(t._scope === 'shared' ? nameOf(t.who) : 'Me')}</td>${narrow ? '' : `<td class="lite">${esc(split(t))}</td>`}<td class="n">${t.type === 'income' ? '+ ' : ''}${cents(n(t.amount))}</td></tr>`; }).join('');
    const filters = `<div class="filters"><input class="input" type="search" data-bind="lp.q" value="${esc(P.q)}" placeholder="Search" aria-label="Search transactions">` +
      `<select class="input select" data-bind="lp.fc" aria-label="Category"><option value="">Any category</option>${names.map((x) => `<option${x === P.fc ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>` +
      `<select class="input select" data-bind="lp.who" aria-label="Who paid"><option value="">Anyone</option>${m.people().map((p) => `<option value="${esc(p.uid)}"${p.uid === P.who ? ' selected' : ''}>${esc(p.me ? 'Me' : p.name)}</option>`).join('')}</select>` +
      `${b('b.history', 'All history', 'sm', 'history')}<span class="sp"></span>${b('b.import', 'Import', 'sm', 'upload')}${b('b.export', 'Export', 'sm', 'download')}</div>`;
    const table = list.length ? `<div class="scroll"><table><thead><tr><th>What</th><th>Category</th><th>Paid by</th>${narrow ? '' : '<th>Split</th>'}<th class="n">Amount</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="sub">Nothing here for this month.</p>';
    if (!sel) return reviewBox + filters + table;
    const o = sel._scope === 'shared' && sel.who !== m.me ? `You owe ${nameOf(sel.who)}` : 'Owed to you';
    const oam = sel._scope === 'shared' ? (sel.who !== m.me ? myShareOf(sel, m.me) : n(sel.amount) - myShareOf(sel, m.me)) : 0;
    const dl = [['Category', catName(sel)], ['Date', niceDate(sel.date, today)], ...(sel._scope === 'shared' ? [['Paid by', nameOf(sel.who)], ['Split', split(sel)], [o, sel.settled ? 'Settled' : cents(oam)]] : []), ['Repeat', sel.recurId ? 'Repeats' : 'Never'], ['Note', sel.note || 'None']];
    return `<div class="cols"><div class="col">${filters}${table}</div><aside class="insp" aria-label="Transaction"><div class="top"><span class="ci a">${ic(catIcon(catName(sel)))}</span><div class="tx"><h2>${esc(txName(sel))}</h2><span class="sub">${esc(niceDate(sel.date, today))}, ${sel._scope === 'shared' ? 'shared' : 'mine'}</span></div>${ib('b.lpclose', 'x', 'Close')}</div>
      <div class="big3">${cents(n(sel.amount))}</div><dl class="dl">${dl.map(([k, x]) => `<dt>${esc(k)}</dt><dd>${esc(x)}</dd>`).join('')}</dl>
      <div class="acts">${b(`b.edit|${sel._scope}|${sel.id}`, sel.receipt ? 'Receipt' : 'Add a receipt', '', 'camera')}${sel._scope === 'shared' ? b(`b.edit|${sel._scope}|${sel.id}`, 'Change the split', '', 'users') : ''}${b(`b.again|${sel._scope}|${sel.id}`, 'Add again today', '', 'repeat')}</div>
      <div class="foot">${b(`b.del|${sel._scope}|${sel.id}`, 'Delete', 'dng', 'trash-2')}<span class="sp"></span>${b(`b.edit|${sel._scope}|${sel.id}`, 'Edit', 'pri', 'pencil')}</div></aside></div>`;
  }
  // ---------- Bills ----------
  // Bills › Month ahead (rating 2026-12-25): this month and the next three as a calendar of bills, pay and repeats, with the balance projected
  // to the end of each day; a day opens its list. Nothing here changes data.
  function cashPage() {
    const short = (v) => { const a = Math.abs(v), s = v < 0 ? '−' : ''; return a >= 1000 ? s + m.sym + (Math.round(a / 100) / 10).toLocaleString('en-US') + 'k' : s + m.sym + Math.round(a).toLocaleString('en-US'); };
    const keys = monthKeys(today, 4), k = keys[Math.max(0, Math.min(3, P.cm || 0))], g = cashMonth(book, k, today, { catName: (sc, id) => cl.name(sc, id) || 'Repeat' });
    const sel = g.cells.find((c) => c.date === P.cday) || null, title = new Date(k + '-15T12:00:00Z').toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    const cell = (c) => `<button type="button" class="cc-d${c.past ? ' past' : ''}${c.events.length ? ' ev' : ''}${c.low ? ' low' : ''}${c.date === today ? ' today' : ''}${sel === c ? ' on' : ''}" data-act="b.lpcday|${c.date}" aria-pressed="${sel === c}" aria-label="${esc(niceDate(c.date, today))}${c.past ? '' : ': ' + (c.events.length ? c.events.length + ' due, ' : '') + 'about ' + cents(c.balance) + ' left'}"><b>${c.n}</b>${c.in ? `<span class="in">+${cents(c.in)}</span>` : ''}${c.out ? `<span class="out">−${cents(c.out)}</span>` : ''}${c.past ? '' : `<small><span class="full">${cents(c.balance)}</span><span class="short" aria-hidden="true">${short(c.balance)}</span></small>`}</button>`;
    const list = sel ? `<div class="blk"><h2 class="hh">${esc(niceDate(sel.date, today))}</h2>${sel.events.length ? sel.events.map((e) => rowBtn(e.kind === 'in' ? 'b.lptab|income' : 'b.lptab|bills', e.kind === 'in' ? 'wallet' : 'calendar-days', e.title, e.sub, amt((e.kind === 'in' ? '+ ' : '− ') + cents(e.amount)))).join('') : '<p class="lite">Nothing due.</p>'}${sel.balance != null ? `<p class="lite">About ${cents(sel.balance)} in the accounts at the end of the day.</p>` : ''}</div>` : '';
    return `<div class="cols"><div class="col"><div class="cc-nav">${ib('b.lpcm|-1', 'chevron-left', 'Earlier month', (P.cm || 0) <= 0 ? ' disabled' : '')}<b>${esc(title)}</b>${ib('b.lpcm|1', 'chevron-right', 'Later month', (P.cm || 0) >= 3 ? ' disabled' : '')}</div>` +
      `<div class="cc" role="group" aria-label="${esc(title)}"><div class="cc-h">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x) => `<span>${x}</span>`).join('')}</div><div class="cc-g">${'<span></span>'.repeat(g.pad)}${g.cells.map(cell).join('')}</div></div></div>` +
      `<div class="col"><div class="hero"><div class="big">${g.end == null ? '—' : cents(g.end)}<small>at the end of the month</small></div>${g.lowest ? `<div class="row2"><span>Lowest: ${cents(g.lowest.balance)}, ${esc(niceDate(g.lowest.date, today))}</span></div>` : ''}</div>${list}<p class="lite">From your account balances, bills, pay and repeats. Spending you have not planned is not in it.</p></div></div>`;
  }
  function billsPage() {
    const bills = scoped(book, 'bills').filter((x) => scopes.includes(x._scope)), recur = scoped(book, 'recurring').filter((x) => scopes.includes(x._scope)), found = app.repeatsList();
    const still = v.coming.filter((c) => c.kind === 'bill' && !c.paid).reduce((s, c) => s + n(c.amount), 0), paid = bills.filter((x) => status(x, today) === 'paid').reduce((s, x) => s + n(x.amount), 0);
    return `<div class="cols"><div class="col">${hh('Bills', 'b.lpadd|bills', 'Add a bill')}${bills.map((x) => { const st = status(x, today), done = st === 'paid'; return rowBtn(`b.lprow|bills|${x._scope}|${x.id}`, 'calendar-days', x.name, `${statusLabel(st, x, today).replace(/\b20\d\d-\d\d-\d\d\b/, (k) => niceDate(k, today))}${x._scope === 'shared' ? ', shared' : ''}${x.auto ? ', pays itself' : ''}`, amt(cents(n(x.amount))) + (done ? b(`b.bill|${x._scope}|${x.id}|un`, 'Undo paid', 'sm') : b(`b.bill|${x._scope}|${x.id}`, 'Pay', 'out sm')), done ? 'dim' : ''); }).join('') || '<p class="sub">No recurring bills yet.</p>'}
      <div class="blk">${hh('Repeats', 'b.new', 'Add a repeat')}${recur.map((r) => rowBtn(`b.lprow|recurring|${r._scope}|${r.id}`, 'repeat', r.note || cl.name(r._scope, r.categoryId), `${recurSummary(r)}${r.paused ? '' : ', next ' + niceDate(recurNext(r), today)}${r.endDate ? ' until ' + niceDate(r.endDate, today) : ''}`, (r.paused ? '<span class="pill">Paused</span>' : '') + amt(cents(n(r.amount))) + ib(`b.pause|${r._scope}|${r.id}`, r.paused ? 'play' : 'pause', r.paused ? 'Resume' : 'Pause'), r.paused ? 'dim' : '')).join('') || '<p class="sub">Nothing repeats yet.</p>'}</div></div>
      <div class="stack"><div class="card"><h2 class="hh">Still to pay</h2><div class="kv" style="--k:2"><div><b>${cents(still)}</b><span>This month</span></div><div><b>${cents(paid)}</b><span>Paid</span></div></div></div>
      ${found.length ? `<div><h2 class="hh">Subscriptions found</h2>${found.map((x) => `<div class="rw"><div class="tx"><b>${esc(x.note)}</b><span>${cents(x.amount)}, ${esc(String(x.freq))}</span></div>${b('b.rfound|' + x.merchant, 'Add as repeat', 'sm')}${ib('b.rno|' + x.merchant, 'x', 'Not a repeat: ' + x.note)}</div>`).join('')}</div>` : ''}</div></div>`;
  }
  // ---------- Accounts ----------
  function accountsPage() {
    const accts = scoped(book, 'accounts'), s = accountStats(book), soon = accountsMaturingSoon(book, 180, today);
    const pts = Object.entries(set.netWorth || {}).filter(([, x]) => x && x.net != null).sort(([a], [z]) => a.localeCompare(z)).slice(-6);
    const lo = Math.min(...pts.map(([, x]) => x.net)), hi = Math.max(...pts.map(([, x]) => x.net)), X = (i) => (pts.length > 1 ? i / (pts.length - 1) * 640 : 0), Y = (x) => 90 - (hi > lo ? (x - lo) / (hi - lo) * 70 : 35);
    const chart = pts.length > 1 ? `<svg class="chart" viewBox="0 0 640 120" role="img" aria-label="Net worth by month, ${esc(cents(pts[0][1].net))} to ${esc(cents(pts[pts.length - 1][1].net))}" style="margin:14px 0 6px"><path d="${pts.map(([, x], i) => `${i ? 'L' : 'M'}${X(i)} ${Y(x.net)}`).join(' ')}" fill="none" stroke="var(--color-graphic)" stroke-width="2.5"/>${pts.map(([k], i) => `<text x="${X(i)}" y="116" text-anchor="${i === 0 ? 'start' : i === pts.length - 1 ? 'end' : 'middle'}">${MONTHS[+k.slice(5) - 1].slice(0, 3)}</text>`).join('')}</svg>` : '<p class="sub">Come back next month to see your line.</p>';
    const diff = pts.length > 1 ? s.netWorth - pts[pts.length - 2][1].net : 0;
    return `<div class="cols"><div class="col">${hh('Net worth', 'b.networth', 'Open')}<div class="acts"><div class="big">${cents(s.netWorth)}</div>${diff ? `<span class="pill ok">${diff > 0 ? '+ ' : '− '}${$(Math.abs(diff), { round: 1 })} since ${MONTHS[+pts[pts.length - 2][0].slice(5) - 1]}</span>` : ''}</div>${chart}
      <div class="blk">${hh('Accounts and CDs', 'b.lpadd|accounts', 'Add an account')}<div class="scroll"><table><thead><tr><th>Account</th><th>Type</th><th class="n">Rate</th><th class="n">Balance</th><th style="padding-inline-start:20px">Count in left to spend</th></tr></thead><tbody>${accts.map((a) => `<tr><td><button type="button" class="open" data-act="b.lprow|accounts|${a._scope}|${esc(a.id)}">${esc(a.name)}</button></td><td class="lite">${esc(a.type)}${a.maturity ? ', matures ' + esc(niceDate(a.maturity, today)) : ''}</td><td class="n">${n(a.apy) ? n(a.apy) + '%' : ''}</td><td class="n">${cents(n(a.balance))}</td><td style="padding-inline-start:20px">${sw('b.inc|' + a.id, accountIncluded(a, book.prefs), 'Count ' + a.name)}</td></tr>`).join('') || '<tr><td colspan="5" class="lite">No accounts yet.</td></tr>'}</tbody></table></div></div></div>
      <div class="stack">${soon.length ? `<div class="card"><h2 class="hh">Coming up</h2>${soon.map((a) => { const p = interestPreview({ balance: a.balance, apy: a.apy, compound: a.compound, term: a.term }); return `<div class="rw t"><span class="ci">${ic('certificate')}</span><div class="tx"><b>${esc(a.name)} matures ${esc(niceDate(a.maturity, today))}</b>${p.has ? `<span>Interest by then about ${cents(p.interest)}</span>` : ''}</div></div>`; }).join('')}</div>` : ''}
      <div>${hh('Bank connection', '', '')}<div class="rw"><span class="ci">${ic('link')}</span><div class="tx"><b>${(set.services || {}).bank ? 'Bank connection is on' : 'No bank connected'}</b><span>Bring transactions in by themselves</span></div>${b('b.sec|bank', (set.services || {}).bank ? 'Open' : 'Connect', 'sm')}</div></div></div></div>`;
  }
  // ---------- Investments ----------
  function investPage() {
    const s = investmentStats(book), accts = scoped(book, 'accounts'), an = (id) => (accts.find((a) => a.id === id) || {}).name || 'No account';
    const by = Object.entries(s.rows.reduce((o, h) => { o[an(h.accountId)] = (o[an(h.accountId)] || 0) + n(h.value); return o; }, {})), col = (i) => `color-mix(in srgb,var(--color-graphic) ${100 - i * 28}%,var(--color-surface))`; // token-ok: tint mixed from token colours
    return `<div class="cols"><div class="col"><div class="hero"><div class="acts"><div class="big">${cents(s.value)}</div>${s.rows.length ? `<span class="pill ${s.ret >= 0 ? 'ok' : ''}">${s.ret >= 0 ? '+ ' : '− '}${cents(Math.abs(s.ret))}${s.basis ? ', ' + Math.abs(s.ret / s.basis * 100).toFixed(1) + '%' : ''}</span>` : ''}</div><div class="row2"><span>Value today</span><span>${cents(s.basis)} put in</span></div></div>
      ${hh('Holdings', 'b.lpadd|investments', 'Add a holding')}<div class="scroll"><table><thead><tr><th>Holding</th><th>Account</th><th class="n">Put in</th><th class="n">Value</th><th class="n">Gain</th></tr></thead><tbody>${s.rows.map((h) => `<tr><td><button type="button" class="open" data-act="b.lprow|investments|${h._scope || 'personal'}|${esc(h.id)}">${esc(h.name)}</button></td><td class="lite">${esc(h.accountId ? an(h.accountId) : '')}</td><td class="n">${cents(n(h.basis))}</td><td class="n">${cents(n(h.value))}</td><td class="n ${h.ret >= 0 ? 'pos' : ''}">${h.ret >= 0 ? '+ ' : '− '}${cents(Math.abs(h.ret))} ${h.basis > 0 ? Math.abs(h.pct).toFixed(1) + '%' : ''}</td></tr>`).join('') || '<tr><td colspan="5" class="lite">No holdings yet.</td></tr>'}</tbody></table></div></div>
      <div class="col">${by.length ? `<h2 class="hh">By account</h2><div style="display:flex;height:10px;border-radius:var(--radius-xs);overflow:hidden;margin:12px 0 14px">${by.map(([, x], i) => `<i style="width:${x / (s.value || 1) * 100}%;background:${col(i)}"></i>`).join('')}</div>${by.map(([k, x], i) => `<div class="rw t"><span class="dot" style="--c:${col(i)}"></span><div class="tx"><b>${esc(k)}</b></div>${amt(cents(x))}</div>`).join('')}` : ''}</div></div>`;
  }
  // ---------- Income ----------
  function incomePage() {
    const got = monthIncome(txns, ym), coming = cur ? v.coming.filter((c) => c.kind === 'pay').reduce((s, c) => s + n(c.amount), 0) : 0, src = scoped(book, 'income').filter((x) => scopes.includes(x._scope));
    const six = [...Array(6)].map((_, i) => { const [y, mo] = ymAdd(+ym.slice(0, 4), +ym.slice(5) - 1, i - 5), k = `${y}-${pad2(mo + 1)}`; return { k, v: scopes.reduce((s, sc) => s + monthIncome(L(book, sc, 'transactions'), k), 0) }; });
    const max = Math.max(1, ...six.map((x) => x.v)), have = six.filter((x) => x.v > 0);
    return `<div class="cols"><div class="col"><div class="big">${cents(got)}${coming ? `<small>of ${$(got + coming)} expected</small>` : ''}</div>${coming ? bar(got / (got + coming)) : ''}<div class="row2"><span>Received in ${esc(monthName)}</span><span>${coming ? $(coming) + ' still coming' : ''}</span></div>
      <div class="blk">${hh('Sources', 'b.lpadd|income', 'Add income')}${src.map((x) => rowBtn(`b.lprow|income|${x._scope}|${x.id}`, 'wallet', x.name, `${x.frequency}, next ${niceDate(incomeDates(x, today, addDays(today, 400))[0] || x.nextDate, today)}`, amt(cents(n(x.amount))))).join('') || '<p class="sub">No income yet. Add your pay to plan ahead.</p>'}</div></div>
      <div class="col"><h2 class="hh">Last 6 months</h2><svg class="chart" viewBox="0 0 400 190" role="img" aria-label="Income per month: ${esc(six.map((x) => MONTHS[+x.k.slice(5) - 1] + ' ' + cents(x.v)).join(', '))}" style="margin-top:12px">${six.map((x, i) => `<rect x="${i * 68 + 6}" y="${160 - x.v / max * 140}" width="44" height="${x.v / max * 140}" rx="5" fill="var(--color-graphic)" opacity="${i === 5 ? 1 : 0.45}"/><text x="${i * 68 + 28}" y="184" text-anchor="middle">${MONTHS[+x.k.slice(5) - 1].slice(0, 3)}</text>`).join('')}</svg><div class="rw t"><div class="tx"><b>Average</b></div>${amt(cents(have.length ? have.reduce((s, x) => s + x.v, 0) / have.length : 0))}</div></div></div>`;
  }
  // ---------- Debt ----------
  function debtPage() {
    const ds = debtRows(book).rows, total = debtRows(book).total, PL = app.A.plan, ex = n(PL.extra);
    const plan = ds.length ? payoffPlan(ds, { strategy: PL.strategy, extra: ex, today }) : null, base = ds.length ? payoffPlan(ds, { strategy: 'none', extra: 0, today }) : null;
    const len = plan ? Math.max(plan.series.length, base.series.length) - 1 : 0, path = (s) => s.map((x, i) => `${i ? 'L' : 'M'}${(i / (len || 1) * 640).toFixed(1)} ${(150 - x / (total || 1) * 130).toFixed(1)}`).join(' ');
    const years = []; for (let i = 0; i <= len; i++) { const [y, mo] = ymAdd(+today.slice(0, 4), +today.slice(5, 7) - 1, i); if (mo === 0) years.push([y, i / (len || 1) * 640]); }
    const chart = plan ? `<svg class="chart" viewBox="0 0 640 176" role="img" aria-label="What you owe falls from ${esc(cents(total))}${plan.paid ? ' to nothing by ' + esc(monthYear(plan.date)) : ''}"><path d="${path(base.series)}" fill="none" stroke="var(--color-ink-3)" stroke-width="2" stroke-dasharray="5 5"/><path d="${path(plan.series)}" fill="none" stroke="var(--color-graphic)" stroke-width="2.5"/>${years.filter((_, i) => i % Math.max(1, Math.ceil(years.length / 6)) === 0).map(([y, x]) => `<text x="${x}" y="172" text-anchor="middle">${y}</text>`).join('')}</svg><div class="legend"><span style="--c:var(--color-graphic)"><i></i>With this plan</span><span style="--c:var(--color-ink-3)"><i></i>Minimums only</span></div>` : '';
    return `<div class="cols"><div class="col"><div class="big">${cents(total)}<small>owed</small></div><div class="row2" style="margin:8px 0 26px"><span>${cents(ds.reduce((s, d) => s + n(d.min), 0))} a month at the minimum</span><span>${ds.length} debt${ds.length === 1 ? '' : 's'}</span></div>
      ${hh('Debts', 'b.lpadd|debt', 'Add a debt')}<div class="scroll"><table><thead><tr><th>Debt</th><th class="n">Rate</th><th class="n">Smallest payment</th><th class="n">Due day</th><th class="n">Owed</th></tr></thead><tbody>${ds.map((d) => `<tr><td><button type="button" class="open" data-act="b.lprow|debt|${d._scope || 'personal'}|${esc(d.id)}">${esc(d.name)}</button></td><td class="n">${n(d.apr)}%</td><td class="n">${cents(n(d.min))}</td><td class="n">${d.dueDay || ''}</td><td class="n">${cents(n(d.balance))}</td></tr>`).join('') || '<tr><td colspan="5" class="lite">No debts. Nice.</td></tr>'}</tbody></table></div>
      ${ds.length ? `<div class="blk">${hh('Payoff plan', '', '')}<div class="filters">${seg('Strategy', [['avalanche', 'Highest rate first'], ['snowball', 'Smallest debt first'], ['none', 'Minimums only']], PL.strategy, 'b.lpplan')}<span class="sp"></span><label class="acts"><span class="sub">Extra a month</span><input class="input" style="width:7em" inputmode="decimal" data-bind="lp.extra" value="${esc(PL.extra)}"></label></div>${chart}</div>` : ''}</div>
      <div class="col">${plan ? `<div class="card"><h2 class="hh">With this plan</h2><div class="big3">${plan.paid ? esc(monthYear(plan.date)) : 'Not in 50 years'}</div><span class="sub">${plan.paid && base.paid && base.months > plan.months ? `Free of debt ${base.months - plan.months} months early` : plan.paid ? `Free of debt in ${plan.months} months` : ''}</span><div class="kv" style="--k:2"><div><b>${$(plan.interest, { round: 1 })}</b><span>Interest in total</span></div><div><b class="pos">${$(Math.max(0, base.interest - plan.interest), { round: 1 })}</b><span>Interest saved</span></div></div>${plan.order.length ? `<h2 class="hh">Order</h2>${plan.order.map((o, i) => `<div class="rw t"><span class="pill ${i ? '' : 'a'}">${i + 1}</span><div class="tx"><b>${esc(o.name)}</b><span>Paid off in month ${o.month}</span></div></div>`).join('')}` : ''}<span class="sub">An estimate from the balances and rates you typed.</span></div>` : ''}</div></div>`;
  }
  // ---------- Shared money ----------
  function sharedPage() {
    const sh = L(book, 'shared', 'transactions'), done = settledList(sh), month = sh.filter((t) => t.type === 'expense' && spendKey(t.date) === ym), usual = Object.entries(set.splitUsual || {}), ppl = m.people();
    const line = (r) => { const t = r.raw || r, mine = t.who === m.me; return `<div class="rw"><button type="button" class="open" data-act="b.lpopen|shared|${esc(r.id)}"><span class="ci">${ic('users')}</span><span class="tx"><b>${esc(r.n)}</b><span>${esc(r.sub)}</span></span></button><span class="amt">${mine ? 'They owe ' + cents(n(t.amount) - myShareOf(t, m.me)) : 'You owe ' + cents(myShareOf(t, m.me))}</span>${b('b.settle1|' + r.id, 'Settle', 'sm')}</div>`; };
    return `<div class="cols"><div class="col"><div class="box"><span class="av" aria-hidden="true">${esc((v.owe.members[0] ? m.nameOf(v.owe.members[0].member) : m.lead()).charAt(0))}</span><div class="tx"><b>${esc(v.owe.text)}</b><span>${v.owe.unsettled.length} shared, not settled</span></div>${b('b.settleup', 'Pay links')}${v.owe.members.length ? b('b.settle', 'Settle up', 'pri') : ''}</div>
      <div class="blk">${hh('Not settled', v.owe.unsettled.length ? 'b.settle' : '', 'Settle all')}${v.owe.unsettled.map(line).join('') || '<p class="sub">All settled.</p>'}</div>
      <div class="blk">${hh('Settled', '', '')}${done.slice(-12).reverse().map((t) => `<div class="rw t"><div class="tx"><b>${esc(t.note || cl.name('shared', t.categoryId))}</b><span>${esc(niceDate(t.date, today))}, ${cents(n(t.amount))}</span></div>${b('b.unsettle|' + t.id, 'Not settled', 'sm')}</div>`).join('') || '<p class="sub">Nothing settled yet.</p>'}</div></div>
      <div class="stack"><div><h2 class="hh">${esc(monthName)}, shared</h2><div class="kv" style="--k:2;margin-top:10px"><div><b>${cents(monthSpend(sh, ym))}</b><span>Spent together</span></div><div><b>${cents(month.reduce((s, t) => s + myShareOf(t, m.me), 0))}</b><span>Your part</span></div></div></div>
      <div>${hh('Usual splits', '', '')}${usual.map(([c, u]) => `<div class="rw t"><div class="tx"><b>${esc(c)}</b></div><span class="sub">${esc(Object.entries(u).map(([id, x]) => `${nameOf(id)} ${Math.round(x)}%`).join(', '))}</span></div>`).join('')}<div class="rw t"><div class="tx"><b>${usual.length ? 'Everything else' : 'Everything'}</b></div><span class="sub">Equal</span></div></div>
      <div>${hh('Groups', 'b.groups', 'Open')}<p class="sub">Split with anyone: a trip, a shared flat.</p></div><p class="sub">People in this budget: ${esc(ppl.map((p) => p.name).join(', '))}</p></div></div>`;
  }
  // ---------- Forecast ----------
  function forecastPage() {
    const N = P.fdays, f = computeForecast(book, N, today), end = addDays(today, N);
    const ev = upcomingEvents(book, today, end, today, (s, c) => cl.name(s, c));
    let bal = f.totalBalance; const pts = [[0, bal]]; let low = { v: bal, d: today };
    for (const e of ev) { const at = Math.round((Date.parse(e.date) - Date.parse(today)) / 864e5); pts.push([at, bal]); bal += e.kind === 'in' ? e.amount : -e.amount; pts.push([at, bal]); if (bal < low.v) low = { v: bal, d: e.date }; }
    pts.push([N, bal]);
    const hi = Math.max(1, ...pts.map((p) => p[1])), lo = Math.min(0, ...pts.map((p) => p[1])), X = (d) => d / N * 640, Y = (x) => 170 - (x - lo) / (hi - lo || 1) * 140;
    const outs = ev.filter((e) => e.kind === 'out'), ins = ev.filter((e) => e.kind === 'in'), big = outs.slice().sort((a, z) => z.amount - a.amount)[0];
    const count = [...(ins[0] ? [[ins[0].title, niceDate(ins[0].date, today), '+ ' + cents(ins[0].amount)]] : []), ...(ins.length > 1 ? [['Other money coming in', ins.length - 1 + ' more', '+ ' + cents(ins.slice(1).reduce((s, e) => s + e.amount, 0))]] : []), ...(big ? [[big.title, niceDate(big.date, today), '− ' + cents(big.amount)]] : []), ...(outs.length > 1 ? [['Bills and repeats', outs.length - 1 + ' more', '− ' + cents(outs.reduce((s, e) => s + e.amount, 0) - big.amount)]] : [])];
    const A = P.afford, cost = parseFloat(String(A.amt).replace(/[^0-9.]/g, '')) || 0, after = low.v - cost;
    return `<div class="cols"><div class="col"><div class="blkh"><h2 class="hh">Money in your accounts</h2>${seg('How far', [['30', 'Next 30 days'], ['90', 'Next 90 days']], String(N), 'b.lpfc')}</div>
      <div class="kv" style="margin-top:12px"><div><b>${cents(f.totalBalance)}</b><span>Today</span></div><div><b>${cents(low.v)}</b><span>Lowest, ${esc(niceDate(low.d, today))}</span></div><div><b>${cents(bal)}</b><span>On ${esc(niceDate(end, today))}</span></div></div>
      <svg class="chart" viewBox="0 0 640 200" role="img" aria-label="Forecast: from ${esc(cents(f.totalBalance))}, lowest ${esc(cents(low.v))}, ending ${esc(cents(bal))}" style="margin-top:22px"><line x1="0" x2="640" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--color-line)"/><path d="${pts.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join(' ')}" fill="none" stroke="var(--color-graphic)" stroke-width="2.5"/>${[0, N / 3, 2 * N / 3, N].map((d, i) => `<text x="${X(d)}" y="194" text-anchor="${i === 0 ? 'start' : i === 3 ? 'end' : 'middle'}">${esc(niceDate(addDays(today, Math.round(d)), today).replace(/^\w+ /, ''))}</text>`).join('')}</svg>
      <div class="blk">${hh('What it counts', '', '')}${count.map(([t, s, x]) => `<div class="rw t"><div class="tx"><b>${esc(t)}</b><span>${esc(s)}</span></div>${amt(x)}</div>`).join('') || '<p class="sub">No bills, repeats or income in this time.</p>'}<p class="sub" style="margin-top:10px">An estimate. Everyday spending that is not a bill or a repeat is not counted.</p></div></div>
      <div class="col"><div class="card"><h2 class="hh">Can we afford it?</h2><div class="filters" style="margin:0"><input class="input" style="flex:1 1 8em" data-bind="lp.what" value="${esc(A.what)}" placeholder="What" aria-label="What it is"><input class="input" style="width:7em" inputmode="decimal" data-bind="lp.amt" value="${esc(A.amt)}" placeholder="Price" aria-label="Price"></div>
        <div class="note2" role="status" data-afford>${ic(after >= 0 ? 'circle-check' : 'triangle-alert')}<span>${cost ? affordText(after, low.d, today, cents) : 'Type a price to see your lowest point with it.'}</span></div><div class="acts">${b('b.whatif', 'What if…')}${b('b.lpclear', 'Clear', 'ghost')}</div></div></div></div>`;
  }
  // ---------- Tax ----------
  function taxPage() {
    const T = app.A.tax, f = readTaxForm({ ...T.f, filing: T.f.filing || 'Single' }, +today.slice(0, 4) - 1), saved = scoped(book, 'taxReturns').sort((a, z) => z.year - a.year), r = computeTaxReturn(f);
    const F = (k, label) => `<label><span>${label}</span><input class="input" inputmode="decimal" data-bind="lp.tax.${k}" value="${esc(T.f[k] == null ? '' : T.f[k])}" placeholder="0"></label>`;
    const group = (t, rows) => `<h2 class="formh">${t}</h2><div class="form">${rows}</div>`;
    return `<div class="cols"><div class="col">${group('Who and when', F('year', 'Tax year') + `<label><span>Filing status</span><select class="input select" data-bind="lp.tax.filing">${Object.keys(TAX_TABLES).map((k) => `<option${k === f.filing ? ' selected' : ''}>${esc(k)}</option>`).join('')}</select></label>`)}
      ${group('Income', F('wages', 'Wages (W-2)') + F('freelance', 'Freelance or self-employed') + F('interest', 'Interest') + F('dividends', 'Ordinary dividends') + F('gains', 'Long-term capital gains'))}
      ${group('Deductions and credits', F('itemized', 'Itemised deductions') + F('dependents', 'Children under 17') + F('otherCredits', 'Other credits') + F('stateRate', 'State flat tax rate, %') + F('withheld', 'Federal tax already withheld'))}
      ${saved.length ? `<h2 class="formh">Saved years</h2><div class="acts">${saved.map((s) => b('b.lptaxload|' + s.year, String(s.year), 'sm')).join('')}</div>` : ''}</div>
      <div class="col"><div class="card" data-taxresult><h2 class="hh">Your estimate</h2>${taxResult(r, f, cents, $)}<div class="acts">${b('b.lptaxsave', 'Save ' + f.year, 'pri', 'check')}${b('b.lptaxfile', 'Download summary', '', 'download')}${saved.some((s) => s.year === f.year) ? b('b.lptaxdel', 'Delete', 'dng', 'trash-2') : ''}</div></div></div></div>`;
  }
  const subsPage = () => { if (!ctx.subs) return ''; const s = ctx.subs.view(pageKit); return `<div class="col">${ctx.subs.U.view === 'list' ? '' : `<h2 class="hh">${esc(s.t)}</h2>`}${s.b}<div class="acts">${s.f}</div></div>`; };
  const settingsPage = () => '<div data-sv-tab="budget"></div>';        // Settings v2 draws Budget settings here (features/settings/page.js mountTab)
  const PAGES = { cash: cashPage, settings: settingsPage, subs: subsPage, today: todayPage, overview: overviewPage, tx: txPage, bills: billsPage, accounts: accountsPage, invest: investPage, income: incomePage, debt: debtPage, shared: sharedPage, forecast: forecastPage, tax: taxPage };
  const tab = PAGES[P.tab] ? P.tab : 'today';
  const none = !['personal', 'shared'].some((sc) => ['transactions', 'accounts', 'bills', 'income'].some((k) => L(book, sc, k).length));
  const month = !['accounts', 'invest', 'debt', 'forecast', 'cash', 'tax', 'subs', 'settings'].includes(tab) ? nav(monthName, 'month', 'b.lpm|-1', 'b.lpm|1') + seg('Whose money', [['personal', 'Mine'], ['shared', 'Shared'], ['both', 'Both']], P.scope, 'b.lps') : '';
  const tools = (none ? '' : month) + b('b.new', 'Add expense', 'pri', 'plus') + moreBtn('b.lpmore', P.menu);
  const body = none && tab === 'today' && P.tab !== 'subs' ? empty('wallet', 'Start your budget', 'Add what you spend as it happens, or bring in a file from your bank.', b('b.new', 'Add expense', 'pri', 'plus') + b('b.import', 'Import a file', '', 'upload')) : PAGES[tab]();
  const over = P.menu ? menu([
    ['', [['settings', 'Budget settings', 'b.settings']]],
    ['Look back', [['chart-column', 'Month and year reviews', 'b.reviews'], ['lightbulb', 'Insights', 'b.sec|charts'], ['search', 'History and search', 'b.history'], ['history', 'Recent changes', 'b.changes'], ['sparkles', 'Recap and ask', 'b.sec|ai']]],
    ['Plan', [['list-checks', 'Plan the budget', 'b.bplan'], ['target', 'Goals', 'b.sec|goals'], ['utensils', 'Food limit', 'b.sec|food'], ['wand-sparkles', 'What if…', 'b.whatif'], ['activity', 'Years ahead', 'b.future'], ['repeat', 'Subscriptions', 'b.lptab|subs']]],
    ['Bring in and out', [['inbox', 'New from bank or file', 'b.review'], ['upload', 'Import a file', 'b.import'], ['camera', 'Receipt photo', 'b.sec|receipts'], ['download', 'Export to a file', 'b.export']]],
    ['Share', [['users', 'Settle up', 'b.settleup'], ['users', 'Groups', 'b.groups'], ['link', 'Advisor link', 'b.advisor'], ['message-circle', 'Assistant connector', 'b.assistant']]],
    ['Set up', [['tag', 'Categories', 'b.sec|categories'], ['layout-grid', 'Everything in Budget', 'b.menu']]]]) : '';
  const showTabs = !(none && tab !== 'subs');
  return page('budget', 'Budget', { tools, tabs: showTabs ? topTabs(tab) : [], tab, body: (showTabs ? subTabs(tab) : '') + body, over });
}
const affordText = (after, lowDate, today, cents) => (after >= 0 ? `It fits. Your lowest point would be ${cents(after)}, on ${niceDate(lowDate, today)}.` : `It takes your accounts to ${cents(after)} on ${niceDate(lowDate, today)}.`);
function taxResult(r, f, cents, $) {
  const rows = [['Total tax', cents(r.totalTax)], ['Withheld', '− ' + cents(f.withheld)], ['Federal tax', cents(r.taxAfterCredits)], ['Self-employment', cents(r.seTax)], ['State tax', cents(r.stateTax)], ['Effective rate', (r.totalIncome > 0 ? r.totalTax / r.totalIncome * 100 : 0).toFixed(1) + '%']];
  return `<div class="big3">${$(Math.abs(r.balance), { round: 1 })}</div><span class="sub">${r.balance >= 0 ? 'Still to pay' : 'Coming back to you'}</span><dl class="dl">${rows.map(([k, x]) => `<dt>${k}</dt><dd>${esc(x)}</dd>`).join('')}</dl><span class="sub">A simple US federal estimate for ${f.year}. It is not tax advice.</span>`;
}
// ---------- actions and fields that only the pages have ----------
export function pageActs(ctx) {
  const { P, D, app, draw, go, appActs, show, closeMenu, done } = ctx;
  const form = (name, arg) => { app.A.from = 'widget'; return appActs()[name](arg); };
  return {
    lpcm: (d) => { P.cm = Math.max(0, Math.min(3, (P.cm || 0) + +d)); P.cday = ''; return draw(); }, lpcday: (d) => { P.cday = P.cday === d ? '' : d; return draw(); },
    lptab: (t) => go(t), lpm: (d) => { P.month = Math.min(0, P.month + +d); P.sel = ''; return draw(); }, lps: (s) => { P.scope = s; P.sel = ''; return draw(); },
    lpopen: (a) => { P.sel = a; return P.tab === 'tx' ? draw() : go('tx'); }, lpclose: () => { P.sel = ''; return draw(); },
    lpmore: () => { P.menu = !P.menu; return draw(); },
    lprow: (a) => form('row', a), lpadd: (s) => form('add', s), lpgnew: () => form('gnew'), lpgoal: (id) => form('goal', id), lpgadd: (id) => form('gadd', id),
    lpplan: (s) => { app.A.plan.strategy = s; return draw(); }, lpfc: (d) => { P.fdays = +d; return draw(); }, lpclear: () => { P.afford = { what: '', amt: '' }; return draw(); },
    lptaxsave: () => appActs().taxsave(), lptaxfile: () => appActs().taxfile(), lptaxdel: () => appActs().taxdel(), lptaxload: (y) => { const r = scoped(D.book, 'taxReturns').find((x) => String(x.year) === y); if (r) app.A.tax.f = Object.fromEntries(Object.entries(r).map(([k, x]) => [k, String(x)])); return draw(); },
  };
}
// a typed or picked field on a page; the page is drawn again with the field kept (widget.js keeps focus and the caret)
export function pageInput(ctx, t) {
  const { P, app } = ctx, k = t.dataset.bind.slice(3);
  if (k === 'q' || k === 'fc' || k === 'who') P[k] = t.value;
  else if (k.startsWith('sub.')) { ctx.subs.bind(k, t); if (ctx.subs.U.view !== 'lower') return; }
  else if (k === 'extra') app.A.plan.extra = t.value;
  else if (k === 'what' || k === 'amt') P.afford[k] = t.value;
  else if (k.startsWith('tax.')) app.A.tax.f[k.slice(4)] = t.value;
  ctx.draw();
}
