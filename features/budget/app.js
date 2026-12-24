// The Budget app screens as sheets: hub, list sections, the add/edit form, and the custom screens (overview, goals, food limit, repeats found,
// tax, insights and charts, shared money, receipt, bank, recap and "Can we afford it?"). Specs are in app-sections.js. Nothing is a fixed person or plan.
import { ic, esc, btn, seg, chips, money, dayName, shortDate, field, niceDate, monthYear } from './html.js';
import { SECTIONS, ORDER, TITLES } from './app-sections.js';
import { CATEGORY_COLORS, OV_SECTIONS, CURRENCIES, guessCurrency } from '../../engines/budget/core.js';
import { debtRows, payoffPlan, accountStats } from '../../engines/budget/wealth.js';
import { scoped, L, accountIncluded, categoryChart, trend } from '../../engines/budget/month.js';
import { settledList } from '../../engines/budget/shared.js';
import { findRepeats } from '../../engines/budget/subs.js';
import { goalStatus, reachDate } from '../../engines/budget/goals.js';
import { allowance, defaultFoodCats, foodSpent, limitFromPerDay } from '../../engines/budget/food.js';
import { myShareOf } from '../../engines/budget/month.js';
import { readTaxForm, computeTaxReturn, tablesFor, TAX_TABLES } from '../../engines/budget/tax.js';
import { createBudgetInsights, dataFromBook } from '../../engines/budget/insights.js';
import { newSeries } from '../../engines/budget/recurring.js';
import { buildBill } from '../../engines/budget/bills.js';
import { CONSENT_TEXT, providerFor } from '../../engines/budget/services/bank.js';
import { templateRecap } from '../../engines/budget/services/ai.js';
import { spendKey as monthKey, addDays } from '../../engines/budget/dates.js';          // the budget month (Month starts on)
import { dateKey } from '../../engines/time/civil.js';

const n = (v) => Number(v) || 0, X = (m) => (v, o) => money(v, o, m.sym);
const GOAL = { title: 'Goal', noun: 'goal', fields: [{ k: 'name', label: 'What for', type: 'text', ph: 'Holiday' }, { k: 'target', label: 'Target', type: 'money' }, { k: 'due', label: 'By when', type: 'date' }, { k: 'saved', label: 'Saved so far', type: 'money' }] };
const CONTRIB = { title: 'Add money', noun: null, fields: [{ k: 'amount', label: 'Amount', type: 'money' }, { k: 'date', label: 'Date', type: 'date' }] };
const TAXF = [['year', 'Tax year', 'int'], ['wages', 'Wages', 'money'], ['freelance', 'Self-employed income', 'money'], ['interest', 'Interest', 'money'], ['dividends', 'Dividends', 'money'], ['gains', 'Long-term gains', 'money'], ['itemized', 'Itemised deductions', 'money'], ['dependents', 'Children under 17', 'int'], ['otherCredits', 'Other credits', 'money'], ['stateRate', 'State tax rate %', 'int'], ['withheld', 'Tax already paid (withheld)', 'money']];
const row = (act, ico, t, sub, v) => `<button type="button" class="wl rowbtn" data-act="b.${act}">${ico ? ic(ico, 'icon--s') : ''}<span class="t"><span>${esc(t)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${v ? `<span class="v">${esc(v)}</span>` : ''}${ic('chevron-right', 'icon--s chev')}</button>`;
const inp = (k, label, val, type, sym, ph) => `<div class="field"><label class="field-label" for="f-${k}">${esc(label)}</label>${type === 'date' ? `<input class="input" id="f-${k}" type="date" data-bind="f.${k}" value="${esc(val)}">` : `<div class="input-wrap"><input class="input" id="f-${k}" inputmode="${type === 'text' ? 'text' : 'decimal'}" autocomplete="off" placeholder="${esc(ph || '')}" data-bind="f.${k}" value="${esc(val)}">${type === 'money' ? `<span class="affix">${esc(sym)}</span>` : ''}</div>`}</div>`;
const err = (e) => (e ? `<p class="ferr" role="alert">${ic('info', 'icon--s')}${esc(e)}</p>` : '');

export function createBudgetApp({ m, eng, D, services = null, openSheetName, refreshAll, say, closeSheet, show, redraw }) {
  const $ = X(m), today = () => m.today(), A = (D.app = D.app || { sec: 'overview', form: null, plan: { strategy: 'avalanche', extra: '' }, tax: { f: {}, country: 'US' }, food: null, fresh: {}, bank: { cfg: null, msg: '', pick: null, consent: null }, rcpt: null, ai: { text: '', q: '' } });
  const book = () => D.book || { personal: {}, shared: {}, prefs: { acct: {} } }, set = () => D.set || {};
  const specOf = (sec) => (sec === 'goal' ? GOAL : sec === 'contrib' ? CONTRIB : SECTIONS[sec]);

  // ---------- the hub ----------
  // the hub: names only (U-10: no hint line under an option), in five groups; a number only where it is the point ("2 waiting")
  // Settings v2: "Budget settings" is the first row; Currency, Alerts, Automations and Connections moved there (Language and region owns the currency)
  const HUB = [['', ['settings']], ['Money', ['overview', 'accounts', 'income', 'bills', 'recurring', 'debt', 'investments', 'networth', 'forecast']], ['Plans', ['categories', 'bplan', 'goals', 'food', 'whatif', 'future', 'tax']], ['Look back', ['charts', 'history', 'changes', 'reviews', 'repeats']], ['Shared', ['shared', 'groups', 'settleup', 'advisor', 'assistant']], ['Bring in', ['review', 'import', 'export', 'receipts', 'bank', 'ai', 'services']]];      // Connections: the one sheet that switches an outside service on once its key exists
  const HUBROW = { settings: ['settings', 'Budget settings'], forecast: ['activity', 'Forecast'], groups: ['users', 'Groups'], alerts: ['bell', 'Alerts'], history: ['search', 'History and search'], reviews: ['calendar-days', 'Reviews'], whatif: ['wand-sparkles', 'What if'], bplan: ['list-checks', 'Plan the budget'], future: ['activity', 'Years ahead'], changes: ['history', 'Recent changes'], networth: ['activity', 'Net worth'], settleup: ['users', 'Settle up'], advisor: ['link', 'Advisor link'], assistant: ['sparkles', 'Assistant connector'], review: ['circle-check', 'New from bank or file'], import: ['inbox', 'Import a file'], export: ['send', 'Export as CSV'], currency: ['globe', 'Currency'], autos: ['zap', 'Automations'], services: ['link', 'Connections'] };
  const currencyCode = () => eng.currency;
  const hub = () => ({ t: 'Budget', sub: '', b: HUB.map(([g, ids]) => `<div class="frow"><span class="lab">${esc(g)}</span><div class="slist">${ids.map((id) => (HUBROW[id] ? row(id, HUBROW[id][0], HUBROW[id][1], '', id === 'review' && m.state.v.reviewCount ? m.state.v.reviewCount + ' waiting' : id === 'currency' ? currencyCode() : '') : row('sec|' + id, TITLES[id][1], TITLES[id][0], ''))).join('')}</div></div>`).join('') });

  // ---------- list sections ----------
  function list(id) {
    const sp = SECTIONS[id], b = book(), v = m.state.v, rows = sp.rows(m, b, today(), v.cl);
    let body = (sp.summary ? sp.summary(m, b, today()) : '') + (rows.length ? `<div class="slist">${rows.map((r) => `<div class="wl">${row(`row|${id}|${r.scope}|${esc(r.id)}`, null, r.t, r.sub, r.v).replace('class="wl rowbtn"', 'class="wl rowbtn flex1"')}${r.include != null ? btn('inc|' + esc(r.id), r.include ? 'Counted' : 'Count it', r.include ? 'btn--plain' : 'btn--secondary', null, (r.include ? 'Stop counting ' : 'Count ') + r.t + ' in money left') : ''}${r.pause ? btn(`pause|${r.scope}|${esc(r.id)}`, r.v ? 'Resume' : 'Pause', 'btn--secondary', null, (r.v ? 'Resume ' : 'Pause ') + r.t) : ''}</div>`).join('')}</div>` : `<p class="t-subhead">${esc(sp.empty)}</p>`);
    if (sp.custom === 'payoff') body += payoff();
    return { t: sp.title, sub: rows.length ? rows.length + (rows.length === 1 ? ' item' : ' items') : '', b: body, f: sp.add ? `<button type="button" class="btn btn--primary" data-act="b.add|${id}">${ic('plus', 'icon--s')}${esc(sp.add)}</button>` : '' };
  }
  function payoff() {
    const b = book(), ds = debtRows(b).rows, P = A.plan, ex = n(P.extra); if (!ds.length) return '';
    const r = payoffPlan(ds, { strategy: P.strategy, extra: ex, today: today() }), base = payoffPlan(ds, { strategy: 'none', extra: 0, today: today() });
    return `<div class="frow"><span class="lab">Payoff plan</span>${seg('Strategy', [['avalanche', 'Highest rate first'], ['snowball', 'Smallest first'], ['none', 'Minimums only']], P.strategy, 'plan', 'seg--block')}${field('plan-extra', 'Extra each month', `<div class="input-wrap"><input class="input" id="plan-extra" inputmode="decimal" data-bind="plan.extra" value="${esc(P.extra)}" placeholder="0"><span class="affix">${esc(m.sym)}</span></div>`)}` +
      `<div class="wl"><span class="t"><b>${r.paid ? `Debt free in ${r.months} months (${esc(monthYear(r.date))})` : 'Not paid off within 50 years at this payment'}</b><small>${$(r.interest, { round: 1 })} interest${base.paid && r.paid && base.interest > r.interest ? ` · ${$(base.interest - r.interest, { round: 1 })} less than minimums only` : ''}</small></span></div>` +
      (r.order.length ? `<p class="wsub">Paid off in this order: ${esc(r.order.map((o) => `${o.name} (month ${o.month})`).join(', '))}.</p>` : '') + '<p class="wsub">An estimate from the balances, rates and payments you entered.</p></div>';
  }

  // ---------- the form ----------
  function form() {
    const F = A.form, sp = specOf(F.sec), b = book(), editing = !!F.id;
    const fields = sp.fields.filter((x) => !x.show || x.show(F.f)).map((x) => {
      const val = F.f[x.k] == null ? '' : F.f[x.k];
      if (x.type === 'select') { const opts = x.optsFn ? x.optsFn(b, F) : x.opts; return `<div class="frow"><span class="lab">${esc(x.label)}</span>${chips(x.label, opts.map(([a, l]) => [a, l]), String(val), 'f|' + x.k)}</div>`; }
      if (x.type === 'check') return `<div class="frow"><button type="button" class="chip" aria-pressed="${!!val}" data-act="b.f|${x.k}|${val ? 0 : 1}">${esc(x.label)}</button>${x.help ? `<p class="field-help">${esc(x.help)}</p>` : ''}</div>`;
      if (x.type === 'color') return `<div class="frow"><span class="lab">${esc(x.label)}</span><div class="chips">${CATEGORY_COLORS.map((c, i) => `<button type="button" class="chip" aria-pressed="${val === c}" aria-label="Colour ${i + 1}" data-act="b.f|${x.k}|${c}"><span style="display:inline-block;width:20px;height:20px;border-radius:50%;background:${c}"></span></button>`).join('')}</div></div>`;
      return inp(x.k, x.label, val, x.type, m.sym, x.ph) + (x.help ? `<p class="field-help">${esc(x.help)}</p>` : '');
    }).join('');
    const scopeSel = !editing && sp.kind && !['recurring'].includes(F.sec) ? `<div class="frow"><span class="lab">Whose</span>${seg('Whose', [['personal', 'Mine'], ['shared', 'Shared']], F.scope, 'fscope', 'seg--block')}</div>` : '';
    const pv = sp.preview ? sp.preview(m, F.f) : '';
    return { t: sp.noun ? (editing ? 'Edit ' : 'New ') + sp.noun : sp.title, sub: '', b: err(F.err) + scopeSel + fields + (pv ? `<p class="wsub">${esc(pv)}</p>` : ''),
      f: `<button type="button" class="btn btn--primary" data-act="b.fsave">${ic('check', 'icon--s')}Save</button>${editing && F.sec !== 'contrib' ? `<button type="button" class="btn btn--danger" data-act="b.fdel">${ic('trash-2', 'icon--s')}Delete</button>` : ''}` };
  }

  // ---------- custom screens ----------
  function overview() {
    const v = m.state.v, f = v.month, b = book(), s = accountStats(b), ov = set().overview || {};
    return { t: 'Overview', sub: 'This month', b: `<div class="wl"><span class="t"><b>${$(v.left, { round: 1 })} left to spend</b><small>${v.useSnap ? 'Money in the accounts you count, plus pay still to come, minus bills and repeats still to pay.' : 'Add an account to see money left to spend. Showing the budget left.'}</small></span></div>` +
      `<p class="wsub">Income ${$(f.income, { round: 1 })} · Spent ${$(f.spent, { round: 1 })} · Saved ${$(f.income - f.spent, { round: 1 })}${f.hasLimit ? ` · Budget left ${$(v.leftBudget, { round: 1 })} of ${$(f.limit)}` : ''}</p>` +
      `<div class="frow"><span class="lab">Accounts counted in money left</span>${scoped(b, 'accounts').length ? `<div class="slist">${scoped(b, 'accounts').map((a) => `<div class="wl"><span class="t">${esc(a.name)}<small>${esc(a.type)} · ${$(n(a.balance))}</small></span>${btn('inc|' + esc(a.id), accountIncluded(a, b.prefs) ? 'Counted' : 'Count it', accountIncluded(a, b.prefs) ? 'btn--plain' : 'btn--secondary', null, (accountIncluded(a, b.prefs) ? 'Stop counting ' : 'Count ') + a.name)}</div>`).join('')}</div>` : '<p class="wsub">No accounts yet.</p>'}</div>` +
      `<div class="frow"><span class="lab">Shown on the overview</span><div class="chips">${OV_SECTIONS.map(([k, l]) => `<button type="button" class="chip" aria-pressed="${ov[k] !== false}" data-act="b.ovtog|${k}">${esc(l)}</button>`).join('')}</div></div>` };
  }
  function goals() {
    const g = set().goals || [];
    return { t: 'Goals', sub: g.length ? g.length + ' saving' : '', b: g.length ? `<div class="slist">${g.map((x) => { const st = goalStatus(x, today()), rd = reachDate(x, today()); return `<div class="wl">${row('goal|' + esc(x.id), null, x.name, `${$(n(x.saved))} of ${$(n(x.target))} · ${st.label || st.why || ''}${x.due ? ' · by ' + niceDate(x.due, today()) : ''}${st.needPerMonth && st.status !== 'done' ? ` · ${$(st.needPerMonth, { round: 1 })} a month needed` : ''}`).replace('class="wl rowbtn"', 'class="wl rowbtn flex1"')}${st.status === 'done' ? '' : btn('gadd|' + esc(x.id), 'Add money', 'btn--secondary', null, 'Add money to ' + x.name)}</div>`; }).join('')}</div>` : '<p class="t-subhead">No goals yet. Pick something to save for and a date.</p>',
      f: `<button type="button" class="btn btn--primary" data-act="b.gnew">${ic('plus', 'icon--s')}Add a goal</button>` };
  }
  function foodState() { const b = book(), cats = L(b, 'personal', 'categories').concat(L(b, 'shared', 'categories')), fd = set().food || {}, ids = fd.cats || defaultFoodCats(cats);
    const spent = ['personal', 'shared'].reduce((s, sc) => s + foodSpent(L(b, sc, 'transactions').filter((t) => monthKey(t.date) === monthKey(today())), ids, sc === 'shared' ? (t) => myShareOf(t, m.me) : undefined), 0);
    return { cats, ids, limit: n(fd.limit), spent, al: n(fd.limit) > 0 ? allowance({ limit: fd.limit, spent, today: today() }) : null }; }
  function food() {
    const S = foodState(), F = A.food = A.food || { limit: S.limit ? String(S.limit) : '', perDay: '', ids: null }, ids = F.ids || S.ids, al = S.al;
    return { t: 'Food limit', sub: 'Diet and Grocery read this', b: `<p class="t-subhead">A monthly limit for food. Diet and Grocery show what is left each day.</p>` + inp('flimit', 'Monthly limit', F.limit, 'money', m.sym).replace('data-bind="f.flimit"', 'data-bind="food.limit"') + inp('fperday', 'Or a day', F.perDay, 'money', m.sym, 'per day').replace('data-bind="f.fperday"', 'data-bind="food.perDay"') +
      `<div class="frow"><span class="lab">Counts these categories</span><div class="chips">${S.cats.filter((c, i, a) => a.findIndex((x) => x.name === c.name) === i).map((c) => `<button type="button" class="chip" aria-pressed="${ids.includes(c.id)}" data-act="b.ftog|${esc(c.id)}">${esc(c.name)}</button>`).join('')}</div></div>` +
      (al ? `<div class="wl"><span class="t"><b>${al.over ? $(-al.left) + ' over' : $(al.left, { round: 1 }) + ' left this month'}</b><small>${$(S.spent, { round: 1 })} spent of ${$(S.limit)} · ${al.over ? 'over the limit' : $(al.perDay, { round: 1 }) + ' a day for ' + al.daysLeft + ' days'}</small></span></div>` : '<p class="wsub">No limit set.</p>'), f: `<button type="button" class="btn btn--primary" data-act="b.fdsave">${ic('check', 'icon--s')}Save</button>${S.limit ? `<button type="button" class="btn btn--plain" data-act="b.fdoff">Remove the limit</button>` : ''}` };
  }
  const repeatsList = () => { const b = book(), all = scoped(b, 'transactions'), dis = set().dismissed || []; return findRepeats(all, { known: scoped(b, 'recurring'), today: today() }).filter((r) => !dis.includes(r.merchant)); };
  function repeats() {
    const r = repeatsList(), I = $;
    return { t: 'Subscriptions', sub: r.length ? r.length + ' found' : '', b: r.length ? `<div class="slist">${r.map((x) => `<div class="wl"><span class="t">${esc(x.note)}<small>${I(x.amount)} · ${x.freq} · ${x.count} times · next about ${dayName(x.nextDate)}</small></span>${btn('rfound|' + esc(x.merchant), 'Make it repeat', 'btn--secondary', null, 'Make ' + x.note + ' repeat')}${btn('rno|' + esc(x.merchant), 'Not a repeat', 'btn--plain', null, x.note + ' is not a repeat')}</div>`).join('')}</div><p class="wsub">Cancel reminders can go in your to-do list three days before each one.</p>` : '<p class="t-subhead">No repeating spending found yet. Budget looks for the same shop and amount every week or month.</p>' };
  }
  const taxF = () => { const f = A.tax.f; return readTaxForm({ ...f, filing: f.filing || 'Single' }, +today().slice(0, 4) - 1); };
  function tax() {
    const T = A.tax, t = tablesFor(T.country, taxF().year || 2025), saved = scoped(book(), 'taxReturns').sort((a, b) => b.year - a.year);
    if (!t.supported) return { t: 'Tax estimate', b: `<p class="t-subhead">${esc(t.message)} Budget never guesses another country's rules.</p>${seg('Country', [['US', 'United States']], T.country, 'taxc', 'seg--block')}` };
    const f = taxF(), r = computeTaxReturn(f), I = $;
    return { t: 'Tax estimate', sub: 'United States ' + f.year, b: `<p class="wsub">A simple federal estimate from the ${f.year} tables. It is not tax advice.</p>` + (saved.length ? `<div class="frow"><span class="lab">Saved years</span>${chips('Saved', saved.map((s) => [String(s.year), String(s.year)]), String(f.year), 'taxload')}</div>` : '') +
      `<div class="frow"><span class="lab">Filing as</span>${chips('Filing', Object.keys(TAX_TABLES).map((k) => [k, k]), f.filing, 'taxf')}</div>` + TAXF.map(([k, l, ty]) => inp('t' + k, l, T.f[k] == null ? '' : T.f[k], ty === 'int' ? 'text' : ty, m.sym).replace(`data-bind="f.t${k}"`, `data-bind="tax.${k}"`)).join('') +
      `<div class="wl"><span class="t"><b>${r.balance >= 0 ? 'About ' + I(r.balance, { round: 1 }) + ' to pay' : 'About ' + I(-r.balance, { round: 1 }) + ' back'}</b><small>Total tax ${I(r.totalTax, { round: 1 })} on income ${I(r.totalIncome, { round: 1 })}</small></span></div><div class="tv"><table><caption class="wsub">How it adds up</caption><tbody>${[['Adjusted income', r.agi], ['Deduction', r.deduction], ['Income tax', r.ordinaryTax], ['Long-term gains tax', r.gainsTax], ['Credits', -r.credits], ['Self-employment tax', r.seTax], ['State tax', r.stateTax], ['Already paid', -f.withheld]].map(([a, v]) => `<tr><th scope="row">${a}</th><td>${I(v, { round: 1 })}</td></tr>`).join('')}</tbody></table></div>`,
      f: `<button type="button" class="btn btn--neutral" data-act="b.taxfile">${ic('download', 'icon--s')}Download</button><button type="button" class="btn btn--primary" data-act="b.taxsave">${ic('check', 'icon--s')}Save ${f.year}</button>${saved.some((s) => s.year === f.year) ? `<button type="button" class="btn btn--danger" data-act="b.taxdel">${ic('trash-2', 'icon--s')}Delete ${f.year}</button>` : ''}` };
  }
  // insight cards (engines/insights) with the numbers behind Why?
  function insightData() {
    const v = m.state.v, b = book(), tr = trend(b, today(), m.me), past = tr.filter((x) => !x.current && x.total > 0), g = (set().goals || [])[0];
    const pay = v.coming.find((c) => c.kind === 'pay'), bills = v.coming.filter((c) => c.kind === 'bill');
    const cc = categoryChart(b, today(), m.me);
    return { month: v.month, bills: { balance: v.snap.bank, payday: pay && pay.date, items: bills.map((x) => ({ name: x.name, date: x.date, amount: x.amount, paid: x.paid })) }, months: { past: past.map((x) => ({ total: x.total })), now: v.month.spent, cats: [] }, goal: g ? { ...g, contributions: g.contributions || [] } : null, cc, tr };
  }
  // the card's own numbers come as plain digits ("312", "1,029"); in a card they are money, so they get the household currency sign
  const cur = (x) => (/^-?[\d,]+(\.\d+)?$/.test(String(x)) ? $(Number(String(x).replace(/,/g, '')), { round: 1 }) : x);
  const ACTIONS = { 'budget.month': 'month', 'budget.bills': 'sec|bills', 'budget.goal': 'sec|goals' };
  function charts() {
    const d = insightData(), cards = createBudgetInsights().run(dataFromBook(book(), today(), { me: m.me, goals: set().goals || [] }), { today: today(), viewer: m.me, owner: m.me }), tr = d.tr;
    const pts = tr.map((x) => x.total), mx = Math.max(1, ...pts), spark = pts.length > 1 ? `<svg class="spark" viewBox="0 0 300 56" preserveAspectRatio="none" role="img" aria-label="Spending by month, last six months: ${tr.map((x) => `${x.key.slice(5)}: ${$(x.total, { round: 1 })}`).join(', ')}"><path class="ln" d="${pts.map((v, i) => (i ? 'L' : 'M') + (4 + i * 58.4).toFixed(0) + ' ' + (52 - 48 * v / mx).toFixed(1)).join(' ')}" vector-effect="non-scaling-stroke"/></svg>` : '';
    const card = (c) => c.needs ? `<article class="insight"><p class="q">${esc(c.question || c.topic)}</p><p class="wsub">Needs: ${esc(c.needs)}.</p></article>` : `<article class="insight" data-card="${esc(c.id)}"><p class="q">${esc(c.question)}</p><h3 class="hl">${esc(c.headline)}</h3><p>${esc(c.support || '')}</p><p class="basis">${ic('info', 'icon--s')}${esc((c.basis && c.basis.text) || '')}</p>` +
      `<button type="button" class="btn btn--s btn--plain" data-act="b.why|${esc(c.id)}" aria-expanded="${!!A.fresh['why' + c.id]}">Why?</button>${A.fresh['why' + c.id] ? `<div class="tv"><p class="wsub">${esc(c.why.summary || '')}</p>${(c.why.numbers || []).map((x) => `<div class="wl"><span class="t">${esc(x.label)}</span><span class="v">${esc(cur(x.value))}</span></div>`).join('')}${(c.why.tables || []).map((t) => `<table><caption class="wsub">${esc(t.title)}</caption><thead><tr>${t.cols.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map((r) => `<tr>${r.map((x, i) => { x = /^\d{4}-\d{2}-\d{2}$/.test(x) ? niceDate(x, today()) : i ? cur(x) : x; return i ? `<td>${esc(x)}</td>` : `<th scope="row">${esc(x)}</th>`; }).join('')}</tr>`).join('')}</tbody></table>`).join('')}</div>` : ''}` +
      (c.action && ACTIONS[c.action.id] ? `<div class="act">${btn(ACTIONS[c.action.id], esc(c.action.label), 'btn--secondary')}</div>` : '') + '</article>';
    const where = d.cc.slice(0, 6);
    return { t: 'Insights', sub: 'Plain advice first', b: `<div style="display:grid;gap:var(--space-3)">${cards.map(card).join('')}</div><article class="insight"><p class="q">Where did it go?</p><h3 class="hl">${where[0] ? esc(where[0].name) + ' is your biggest, ' + $(where[0].amount, { round: 1 }) + ' this month.' : 'No spending this month yet.'}</h3>${spark}<p class="basis">${ic('info', 'icon--s')}Your last six months.</p>${where.length ? `<div class="tv"><table><caption class="wsub">This month by category</caption><tbody>${where.map((x) => `<tr><th scope="row">${esc(x.name)}</th><td>${$(x.amount, { round: 1 })}</td></tr>`).join('')}</tbody></table></div>` : ''}</article>` };
  }
  function shared() {
    const v = m.state.v, b = book(), done = settledList(L(b, 'shared', 'transactions')), ppl = m.people(), cl = v.cl;
    return { t: 'Shared money', sub: ppl.length + ' people', b: `<div class="wl"><span class="t"><b>${esc(v.owe.text)}</b><small>${v.owe.unsettled.length ? v.owe.unsettled.length + ' shared, not settled' : 'Nothing to settle'}</small></span>${v.owe.members.length ? btn('settle', 'Settle all', 'btn--primary', null, 'Settle all') : ''}</div>` + (v.owe.members.length ? `<div class="act">${btn('settleup', 'Pay in a payment app', 'btn--secondary', 'users')}</div>` : '') +
      (v.owe.unsettled.length ? `<div class="frow"><span class="lab">Not settled</span><div class="slist">${v.owe.unsettled.map((r) => `<div class="wl"><span class="t">${esc(r.n)}<small>${esc(r.sub)}</small></span>${btn('settle1|' + esc(r.id), 'Settle', 'btn--secondary', null, 'Settle ' + r.n)}</div>`).join('')}</div></div>` : '') +
      `<div class="frow"><span class="lab">Settled</span>${done.length ? `<div class="slist">${done.slice(0, 20).map((t) => `<div class="wl"><span class="t">${esc(t.note || cl.name('shared', t.categoryId))}<small>${$(n(t.amount))} · ${esc(niceDate(t.date, today()))}</small></span>${btn('unsettle|' + esc(t.id), 'Not settled', 'btn--plain', null, 'Mark not settled')}</div>`).join('')}</div>` : '<p class="wsub">No settled expenses yet.</p>'}</div>` +
      `<div class="frow"><span class="lab">People in this budget</span><p class="wsub">${esc(ppl.map((p) => p.name).join(', '))}. Add or remove people in Settings.</p></div>` };
  }
  // ---------- outside services (all complete; off until the server has a key) ----------
  const svcOff = (x) => `<p class="t-subhead">${esc(x.why)}</p>`;
  function receipts() {
    const t = (D.toggles || []).find((x) => x.id === 'receipts'), R = A.rcpt;
    if (!t || !t.on) return { t: 'Receipt photo', b: (t ? svcOff({ why: t.on === false && !t.disabled ? 'Switched off. Turn it on in Connections.' : t.why }) : svcOff({ why: 'Not set up yet. Type the total instead.' })) + `<div class="act">${btn('more', 'Type the total instead', 'btn--secondary')}</div>` };
    if (R && R.error) return { t: 'Receipt photo', b: err(R.error.message) + (R.error.fallback ? `<p class="wsub">${esc(R.error.fallback)}</p>` : '') + `<div class="act">${btn('rcptagain', 'Try another photo', 'btn--secondary')}${btn('more', 'Type the total', 'btn--plain')}</div>` };
    if (R && R.ok) { const c = R.receipt; return { t: 'Check the receipt', b: `<div class="wl"><span class="t"><b>${esc(c.store || 'Receipt')}</b><small>${esc(niceDate(c.date, today()))}</small></span><span class="v">${$(c.total)}</span></div>${(R.warnings || []).map((w) => `<p class="ferr" role="alert">${ic('info', 'icon--s')}${esc(w)}</p>`).join('')}${c.lines.length ? `<div class="tv"><table><caption class="wsub">Lines</caption><tbody>${c.lines.map((l) => `<tr><th scope="row">${esc(l.name)}</th><td>${$(l.amount)}</td></tr>`).join('')}</tbody></table></div>` : ''}`, f: `<button type="button" class="btn btn--primary" data-act="b.rcptok">${ic('check', 'icon--s')}Add to New from bank or file</button><button type="button" class="btn btn--plain" data-act="b.rcptagain">Cancel</button>` }; }
    return { t: 'Receipt photo', sub: 'Take or choose a photo', b: `<div class="field"><label class="field-label" for="rc-file">Photo of the receipt</label><input class="input" id="rc-file" type="file" accept="image/*" capture="environment" data-bind="rcptfile"></div><p class="wsub">The photo is read, then deleted. You check it before it is saved.${t.capLeft != null ? '' : ''}</p>` };
  }
  function bank() {
    const t = (D.toggles || []).find((x) => x.id === 'bank'), B = A.bank;
    if (!t || !t.on) return { t: 'Bank connection', b: (t ? svcOff({ why: !t.disabled ? 'Switched off. Turn it on in Connections.' : t.why }) : svcOff({ why: 'Not set up yet. Add spending by hand, or import a file.' })) + `<div class="act">${btn('import', 'Import a file instead', 'btn--secondary')}</div>` };
    const cfg = B.cfg || { connections: [], regions: [] };
    if (B.consent) return { t: 'Before you connect', b: `<p class="t-subhead">${esc(CONSENT_TEXT[B.consent.provider])}</p>${B.msg ? err(B.msg) : ''}`, f: `<button type="button" class="btn btn--primary" data-act="b.bgo">${ic('check', 'icon--s')}Agree and connect</button><button type="button" class="btn btn--plain" data-act="b.bno">Not now</button>` };
    if (B.pick) return { t: 'Choose accounts', sub: B.pick.institution || '', b: `<p class="wsub">Pick the accounts Budget may read.</p><div class="chips">${B.pick.accounts.map((a) => `<button type="button" class="chip" aria-pressed="${B.pick.sel.includes(a.id)}" data-act="b.bsel|${esc(a.id)}">${esc(a.name)}${a.mask ? ' ····' + esc(a.mask) : ''}</button>`).join('')}</div>${B.msg ? err(B.msg) : ''}`, f: `<button type="button" class="btn btn--primary" data-act="b.bsave"${B.pick.sel.length ? '' : ' disabled'}>${ic('check', 'icon--s')}Use these accounts</button>` };
    return { t: 'Bank connection', sub: cfg.connections.length ? cfg.connections.length + ' connected' : '', b: (B.msg ? `<p class="t-subhead">${esc(B.msg)}</p>` : '') + (cfg.connections.length ? `<div class="slist">${cfg.connections.map((c) => `<div class="wl"><span class="t">${esc(c.institution || c.provider)}<small>${esc(c.text)}${c.syncedAt ? ' · synced ' + niceDate(dateKey(c.syncedAt, 'UTC'), today()) : ''}</small></span>${c.action === 'reconnect' ? btn('breauth|' + esc(c.id), 'Sign in again', 'btn--primary') : btn('bsync|' + esc(c.id), 'Sync now', 'btn--secondary')}${btn('bdis|' + esc(c.id), 'Disconnect', 'btn--plain', null, 'Disconnect ' + (c.institution || c.provider))}</div>`).join('')}</div>` : '<p class="t-subhead">Nothing connected. New transactions arrive in New from bank or file for you to check.</p>') +
      `<div class="frow"><span class="lab">Connect a bank</span>${chips('Country', (cfg.regions.length ? cfg.regions : ['US']).map((r) => [r, r]), B.region || (cfg.regions[0] || 'US'), 'bregion')}</div>`, f: `<button type="button" class="btn btn--primary" data-act="b.bconn">${ic('plus', 'icon--s')}Connect</button>` };
  }
  function recapFacts() { const v = m.state.v, f = v.month, cc = categoryChart(book(), today(), m.me), bills = v.coming.filter((c) => c.kind === 'bill' && !c.paid && c.date <= addDays(today(), 7));
    return { spent: Math.round(f.spent), plannedToDate: Math.round(f.pace.expected), topCategory: cc[0] ? { name: cc[0].name, amount: Math.round(cc[0].amount) } : null, billsDue: bills.length ? { count: bills.length, amount: Math.round(bills.reduce((s, x) => s + x.amount, 0)) } : null, now: Math.round(v.proj.start), in30: Math.round(v.proj.end), lowest: Math.round(v.proj.min), lowestDate: v.proj.minDate, diff: Math.round(f.pace.expected - f.spent) }; }
  function ai() {
    const t = (D.toggles || []).filter((x) => x.id === 'aiRecap' || x.id === 'aiAsk'), recapOn = t.find((x) => x.id === 'aiRecap'), askOn = t.find((x) => x.id === 'aiAsk'), f = recapFacts(), I = (x) => $(x, { round: 1 });
    return { t: 'Recap', sub: 'In plain words', b: `<div class="frow"><span class="lab">This week</span><p class="t-subhead">${esc(A.ai.text || templateRecap(f, I))}</p>${A.ai.note ? `<p class="wsub">${esc(A.ai.note)}</p>` : ''}${recapOn && recapOn.on ? btn('airecap', 'Write it with AI', 'btn--secondary') : `<p class="wsub">${esc(recapOn ? (recapOn.disabled ? recapOn.why : 'Switched off. Turn it on in Connections.') : 'Not set up yet. The plain recap is shown.')}</p>`}</div>` +
      `<div class="frow"><span class="lab">Can we afford it?</span><p class="t-subhead">In 30 days you will have about ${I(f.in30)}, with ${I(f.lowest)} at the lowest (${dayName(f.lowestDate)}).</p>${askOn && askOn.on ? `<div class="field"><label class="field-label" for="ai-q">Ask about a purchase</label><input class="input" id="ai-q" data-bind="aiq" placeholder="Can we afford a $300 jacket?" value="${esc(A.ai.q)}"></div>${A.ai.ans ? `<p class="t-subhead">${esc(A.ai.ans)}</p>` : ''}${A.ai.askErr ? err(A.ai.askErr) : ''}${btn('aiask', 'Ask', 'btn--primary')}<p class="wsub">An estimate from your numbers, not financial advice.</p>` : `<p class="wsub">${esc(askOn ? (askOn.disabled ? askOn.why : 'Switched off. Turn it on in Connections.') : 'Not set up yet. See the 30-day balance above.')}</p>`}</div>` };
  }
  function currency() {
    const cur = eng.currency, sug = guessCurrency(typeof navigator !== 'undefined' ? navigator.language : '');
    return { t: 'Currency', sub: cur, b: `<p class="t-subhead">The whole household uses one currency. Changing it only changes how amounts are shown; nothing is converted.</p>${chips('Currency', CURRENCIES.map(([c, nm]) => [c, c + ' · ' + nm]), cur, 'setcur')}${sug && sug !== cur ? `<p class="wsub">Your device suggests ${esc(sug)}.</p>` : ''}` };
  }
  const CUSTOM = { currency, overview, goals, food, repeats, tax, charts, shared, receipts, bank, receiptsx: receipts, ai };
  const sec = () => (SECTIONS[A.sec] ? list(A.sec) : CUSTOM[A.sec]());
  return { sheets: { hub, sec, form }, A, specOf, foodState, repeatsList, taxF, recapFacts, GOAL, CONTRIB, TAXF };
}
