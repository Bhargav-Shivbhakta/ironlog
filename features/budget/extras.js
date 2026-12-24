// The finish round's sheets, loaded with the Budget app screens (not with the widget): History and search, Reviews, Net worth, What if, Settle up,
// Advisor link, Assistant connector. Plain advice first, numbers behind "Why?" (U-10); every change returns {msg, undo}.
import { ic, esc, btn, chips, seg, field, money } from './html.js';
import { txRow } from './views.js';
import { search, groupByMonth, emptyFilter, activeCount } from '../../engines/budget/find.js';
import { monthReview, yearReview, aggregate } from '../../engines/budget/reviews.js';
import * as NW from '../../engines/budget/networth.js';
import * as WI from '../../engines/budget/whatif.js';
import * as PL from '../../engines/budget/plan.js';
import * as LR from '../../engines/budget/longrange.js';
import * as SU from '../../engines/budget/settleup.js';
import * as AD from '../../engines/budget/advisor.js';
import * as AS from '../../engines/budget/assistant.js';
import { memberBalances } from '../../engines/budget/shared.js';
import { catLookup, L, scoped } from '../../engines/budget/month.js';
import { investmentStats } from '../../engines/budget/wealth.js';
import { addDays, ymAdd, pad2 } from '../../engines/budget/dates.js';

const n = (v) => Number(v) || 0, num = (v) => { v = parseFloat(String(v || '').replace(/[^0-9.]/g, '')); return isFinite(v) && v > 0 ? Math.round(v * 100) / 100 : 0; };
export const EXTRA_SHEETS = ['history', 'reviews', 'networth', 'whatif', 'bplan', 'future', 'changes', 'settleup', 'advisor', 'assistant'];
const inp = (id, label, bind, val, o = {}) => field(id, esc(label) + (o.opt ? ' <span class="ink-3">(optional)</span>' : ''), `<div class="input-wrap"><input class="input" id="${id}" ${o.type ? `type="${o.type}"` : 'inputmode="decimal" autocomplete="off"'} data-bind="${bind}" value="${esc(val == null ? '' : val)}" placeholder="${esc(o.ph || '')}">${o.sym ? `<span class="affix">${esc(o.sym)}</span>` : ''}</div>`);
const errP = (e) => (e ? `<p class="ferr" role="alert">${ic('info', 'icon--s')}${esc(e)}</p>` : '');
const cmpt = (head, rows, fm, cap) => `<table class="cmpt"><caption class="sr-only">${esc(cap)}</caption><thead><tr>${head.map((h, i) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr><th scope="row">${esc(r.name)}</th>${r.cells.map((c) => `<td>${c == null ? '–' : fm(c)}</td>`).join('')}${r.diff === undefined ? '' : `<td>${r.diff == null ? '–' : fm(r.diff, true)}</td>`}</tr>`).join('')}</tbody></table>`;
const line = (series, w = 300, h = 80) => { // [{k, v|null}] → svg path pieces, gaps at null
  const vs = series.map((s) => s.v).filter((v) => v != null); if (!vs.length) return ''; const lo = Math.min(...vs), hi = Math.max(...vs), sp = hi - lo || 1, X = (i) => 6 + i * (w - 12) / Math.max(1, series.length - 1), Y = (v) => h - 8 - (v - lo) / sp * (h - 16);
  let d = '', pen = false; series.forEach((s, i) => { if (s.v == null) { pen = false; return; } d += (pen ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(s.v).toFixed(1); pen = true; });
  return { d, dots: series.map((s, i) => (s.v == null ? '' : `<circle class="dot" cx="${X(i).toFixed(1)}" cy="${Y(s.v).toFixed(1)}" r="3"/>`)).join('') };
};
export function createExtras({ m, eng, D, services = null, done, show, redraw, reload }) {
  const $ = (v, o) => money(v, o, m.sym), today = () => m.today(), now = () => eng.now(), sets = () => eng.settings(), book = () => D.book;
  const E = (D.x = D.x || { h: { f: emptyFilter(), limit: 40, open: false }, rv: { mode: 'month', key: '', why: {}, tbl: false }, nw: { tbl: false }, wi: { changes: null, draft: null, err: '', why: false }, su: { sel: '' }, ad: { f: null, err: '', url: '', busy: false }, as: { f: null, err: '', out: null, busy: false } });
  const patch = async (p, msg) => { const prev = await sets(), old = {}; Object.keys(p).forEach((k) => { old[k] = prev[k] === undefined ? null : prev[k]; }); await eng.settings(p); D.set = await sets(); return { msg, undo: async () => { await eng.settings(old); D.set = await sets(); } }; };
  const tog = (arr, v) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const svc = (id) => (D.toggles || []).find((x) => x.id === id);
  const offBox = (t, name) => `<p class="t-subhead">${esc(t ? (t.disabled ? t.why : 'Switched off. Turn it on in Connections.') : 'Not set up yet.')}</p>` + btn('services', 'Open Connections', 'btn--secondary');
  const fm = (v, diff) => (diff && v > 0 ? '+' : '') + $(v, { round: 1 });

  // ---------- History and search ----------
  const catGroups = () => { const g = new Map(); ['personal', 'shared'].forEach((sc) => L(book(), sc, 'categories').concat(L(book(), sc, 'incomeCats')).forEach((c) => g.set(c.name, [...(g.get(c.name) || []), c.id]))); return [...g.entries()]; };
  function resultsHtml() {
    const H = E.h, r = search(book(), H.f, { limit: H.limit }), cl = catLookup(book()), groups = groupByMonth(r.rows, 'en-US', m.me);
    const head = `<p class="wsub" role="status">${r.total ? `${r.total} found · ${r.net < 0 ? 'net ' : 'net +'}${$(r.net, { round: 1 })}` : 'Nothing found'}</p>`;
    return head + groups.map((g) => `<h4 class="mh">${esc(g.label)}<small>${g.spent ? 'Spent ' + $(g.spent, { round: 1 }) : ''}${g.spent && g.income ? ' · ' : ''}${g.income ? 'In ' + $(g.income, { round: 1 }) : ''}</small></h4><div class="slist">${g.rows.map((t) => txRow(m, m.rowOf(t, cl)).replace('data-act="b.edit|', 'data-act="b.hedit|')).join('')}</div>`).join('') + (r.more ? `<div class="act">${btn('hmore', 'Show more', 'btn--secondary')}</div>` : '');
  }
  function history() {
    const H = E.h, f = H.f, cnt = activeCount(f), ppl = m.people(), two = ppl.length < 3, groups = catGroups();
    const preset = (() => { const t = today(), k = t.slice(0, 7); if (!f.from && !f.to) return 'any'; if (f.from === k + '-01' && !f.to) return 'month'; const [py, pm] = ymAdd(+t.slice(0, 4), +t.slice(5, 7) - 1, -1), pk = py + '-' + pad2(pm + 1); if (f.from === pk + '-01' && f.to === pk + '-31') return 'last'; if (f.from === t.slice(0, 4) + '-01-01' && !f.to) return 'year'; return 'custom'; })();
    const panel = H.open ? `<div class="frow"><span class="lab">Type</span>${chips('Type', [['', 'All'], ['expense', 'Spending'], ['income', 'Income']], f.type, 'hset|type')}</div>` +
      `<div class="frow"><span class="lab">From and to</span><div class="two">${inp('h-from', 'From', 'h.from', f.from, { type: 'date' })}${inp('h-to', 'To', 'h.to', f.to, { type: 'date' })}</div></div>` +
      `<div class="frow"><span class="lab">Amount</span><div class="two">${inp('h-min', 'At least', 'h.min', f.min, { sym: m.sym, ph: '0' })}${inp('h-max', 'At most', 'h.max', f.max, { sym: m.sym, ph: 'Any' })}</div></div>` +
      (f.scope !== 'personal' ? `<div class="frow"><span class="lab">Paid by</span>${chips('Paid by', [['', 'Anyone'], ...ppl.map((p) => [p.uid, p.name])], f.who, 'hset|who')}</div><div class="frow"><span class="lab">Settled</span>${chips('Settled', [['', 'Any'], ['no', 'Not yet'], ['yes', 'Settled']], f.settled, 'hset|settled')}</div>` : '') : '';
    return { t: 'History', sub: 'Every transaction', b: `<div class="field"><label class="field-label" for="h-q">Search</label><div class="input-wrap"><input class="input" id="h-q" type="search" enterkeyhint="search" autocomplete="off" data-bind="h.q" placeholder="Words, category, amount" value="${esc(f.q)}"></div></div>` +
      `<div class="frow"><span class="lab">Show</span>${chips('Show', [['all', 'All'], ['personal', 'Mine'], ['shared', 'Shared']], f.scope, 'hset|scope')}</div><div class="frow"><span class="lab">Category</span><div class="chips chips--scroll" role="group" aria-label="Category">${groups.map(([nm, ids]) => `<button type="button" class="chip" aria-pressed="${ids.every((i) => f.cats.includes(i))}" data-act="b.hcat|${esc(nm)}">${esc(nm)}</button>`).join('')}</div></div><div class="frow"><span class="lab">When</span>${chips('When', [['any', 'Any time'], ['month', 'This month'], ['last', 'Last month'], ['year', 'This year']], preset, 'hwhen').replace('class="chips"', 'class="chips chips--scroll"')}</div><div class="wrow2">${btn('hopen', (H.open ? 'Hide filters' : 'Filters') + (cnt ? ' (' + cnt + ')' : ''), 'btn--secondary', 'list-filter')}${cnt ? btn('hclear', 'Clear', 'btn--plain') : ''}</div>` + panel + `<div id="h-res">${resultsHtml()}</div>` };
  }
  const liveRes = (el) => { const r = document.getElementById('h-res'); if (r) r.innerHTML = resultsHtml(); };

  // ---------- Reviews ----------
  function reviews() {
    const R = E.rv, t = today(), keys = (() => { const A = aggregate(book(), m.me); return Object.keys(A).sort(); })(), cur = t.slice(0, 7), yrs = [...new Set(keys.map((k) => +k.slice(0, 4)))];
    const before = (k) => { const [y, mo] = ymAdd(+k.slice(0, 4), +k.slice(5, 7) - 1, -1); return y + '-' + pad2(mo + 1); };
    const key = R.key || before(cur), yr = +R.key || (+t.slice(0, 4) - (t.slice(5, 7) === '01' ? 1 : 0));
    const r = R.mode === 'month' ? monthReview(book(), t, m.me, R.key && R.key.length === 7 ? R.key : key) : yearReview(book(), t, m.me, R.key && R.key.length === 4 ? +R.key : yr);
    const k = R.mode === 'month' ? r.key : String(r.year), idx = (R.mode === 'month' ? keys : yrs.map(String)).indexOf(k);
    const nav = `<div class="wrow2">${btn('rnav|-1', 'Earlier', 'btn--secondary', 'chevron-left')}${btn('rnav|1', 'Later', 'btn--secondary', 'chevron-right')}</div>`;
    const body = !r.hasData ? '<p class="t-subhead">Nothing recorded for this one yet.</p>' : r.advice.map((a) => `<article class="insight"><p class="hl">${esc(a.text)}</p><div class="act"><button type="button" class="btn btn--s btn--plain" aria-expanded="${!!R.why[a.id]}" data-act="b.rwhy|${a.id}">Why?</button></div>${R.why[a.id] ? `<div class="whypanel"><div class="slist">${a.why.map(([l, v]) => `<div class="wl"><span class="t">${esc(l)}</span><span class="v">${$(v, { round: 1 })}</span></div>`).join('')}</div></div>` : ''}</article>`).join('') +
      `<div class="frow"><span class="lab">${R.mode === 'month' ? 'This month and the one before' : 'This year and the one before'}</span>${cmpt(r.cmpt.head, r.cmpt.rows, fm, 'Comparison')}</div>`;
    return { t: 'Reviews', sub: r.label, b: seg('Period', [['month', 'Month'], ['year', 'Year']], R.mode, 'rmode', 'seg--block') + nav + body };
  }

  // ---------- Net worth ----------
  function networth() {
    const all = NW.series((D.set || {}).netWorth || {}, today(), 12), first = Math.max(0, all.findIndex((p) => p.net != null)), pts = all.slice(Math.min(first, all.length - 2)), c = NW.change(pts), g = line(pts.map((p) => ({ k: p.key, v: p.net })));
    const label = (k) => new Date(Date.UTC(+k.slice(0, 4), +k.slice(5, 7) - 1, 1)).toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
    const head = c ? (c.since === 0 ? 'Same as in ' + label(c.sinceKey) : `${c.since > 0 ? 'Up' : 'Down'} ${$(Math.abs(c.since), { round: 1 })} since ${label(c.sinceKey)}`) : 'Come back next month to see your line.';
    const have = pts.filter((p) => p.net != null), last = have[have.length - 1];
    return { t: 'Net worth', sub: last ? 'Now ' + $(last.net, { round: 1 }) : 'Not saved yet', b: `<article class="insight"><p class="hl">${esc(head)}</p>${g ? `<svg class="spark nw" viewBox="0 0 300 80" preserveAspectRatio="none" role="img" aria-label="Net worth by month: ${esc(have.map((p) => label(p.key) + ' ' + $(p.net, { round: 1 })).join(', '))}"><path class="ln" d="${g.d}"/>${g.dots}</svg>` : '<p class="wsub">Accounts, investments and debts make this number. Add them first.</p>'}<div class="act">${have.length ? `<button type="button" class="btn btn--s btn--plain" aria-expanded="${E.nw.tbl}" data-act="b.nwtbl">Table</button>` : ''}</div>${E.nw.tbl && have.length ? cmpt(['Month', 'Net worth', 'Change'], NW.table(pts).map((r) => ({ name: label(r.key) + ' ' + r.key.slice(0, 4), cells: [r.net], diff: r.diff })), fm, 'Net worth by month') : ''}</article>` +
      (last ? `<div class="frow"><span class="lab">What it is made of</span><div class="slist"><div class="wl"><span class="t">Accounts</span><span class="v">${$(last.accounts, { round: 1 })}</span></div><div class="wl"><span class="t">Investments</span><span class="v">${$(last.invest, { round: 1 })}</span></div><div class="wl"><span class="t">Debts</span><span class="v">${$(-last.debt, { round: 1 })}</span></div></div></div>` : '') + holdings(), f: `<button type="button" class="btn btn--primary" data-act="b.nwsave">${ic('check', 'icon--s')}Save today's number</button>` };
  }

  // every holding with what it cost, what it is worth now, how it moved and its share of all holdings
  function holdings() {
    const s = investmentStats(book()); if (!s.rows.length) return '';
    const pct = (v) => (v >= 0 ? 'up ' : 'down ') + Math.abs(Math.round(v)) + '%';
    return `<div class="frow"><span class="lab">Investments</span><div class="slist">${s.rows.map((h) => `<div class="wl"><span class="t">${esc(h.name)}<small>Cost ${$(n(h.basis), { round: 1 })}${h.basis > 0 ? ' · ' + pct(h.pct) : ''} · ${s.value > 0 ? Math.round(n(h.value) / s.value * 100) : 0}% of holdings</small></span><span class="v">${$(n(h.value), { round: 1 })}</span></div>`).join('')}<div class="wl"><span class="t"><b>All holdings</b><small>Cost ${$(s.basis, { round: 1 })}${s.basis > 0 ? ' · ' + pct(s.pct) : ''}</small></span><span class="v">${$(s.value, { round: 1 })}</span></div></div><div class="act">${btn('sec|investments', 'Update values', 'btn--secondary')}</div></div>`;
  }

  // ---------- Plan the budget (rating gap 3): suggested from the last 3 months, fixed or flexible, flexible left, set aside for bills that are not monthly ----------
  const KIND = { fixed: 'Fixed', flexible: 'Flexible', new: 'New' };
  function plan() {
    const b = book(), t = today(), s = PL.suggestBudgets(b, t), fl = PL.flexLeft(b, t, s), f = PL.sinkingFunds(b, t), ch = s.filter((x) => x.change !== 0 && x.suggested > 0), tot = PL.sinkingTotal(f);
    const row = (x) => `<div class="wl"><span class="t">${esc(x.name)}${x.scope === 'shared' ? ' <span class="ink-3">(shared)</span>' : ''}<small>${KIND[x.kind]} · ${x.months.map((v) => $(v, { round: 1 })).join(' · ')}</small></span><span class="v">${x.budget && x.change ? `<s class="ink-3">${$(x.budget, { round: 1 })}</s> ` : ''}${$(x.suggested, { round: 1 })}</span>${x.change && x.suggested > 0 ? btn('pluse|' + x.scope + '|' + esc(x.id), 'Use', 'btn--secondary', null, `Use ${$(x.suggested, { round: 1 })} for ${x.name}`) : ''}</div>`;
    const head = ch.length ? `${ch.length} ${ch.length === 1 ? 'budget' : 'budgets'} could match what you really spend` : s.length ? 'Your budgets match what you spend' : 'Nothing spent yet in the last 3 months';
    return { t: 'Plan the budget', sub: 'From your last 3 months',
      b: `<p class="t-subhead">${esc(head)}</p>` + (fl.budget > 0 || tot > 0 ? `<div class="slist">${fl.budget > 0 ? `<div class="wl"><span class="t">Flexible left this month</span><span class="v"><b>${$(fl.left, { round: 1 })}</b> of ${$(fl.budget, { round: 1 })}</span></div>` : ''}${tot > 0 ? `<div class="wl"><span class="t">Set aside each month<small>Bills that are not monthly</small></span><span class="v"><b>${$(tot, { round: 1 })}</b></span></div>` : ''}</div>` : '') +
        (s.length ? `<div class="frow"><span class="lab">Budgets</span><div class="slist">${s.map(row).join('')}</div></div>` : '') +
        (f.length ? `<div class="frow"><span class="lab">Set aside for bills that are not monthly</span><div class="slist">${f.map((x) => `<div class="wl"><span class="t">${esc(x.name)}<small>${$(x.amount, { round: 1 })} every ${x.cycle} months${x.nextDue ? ' · next ' + esc(niceDay(x.nextDue)) : ''}</small></span><span class="v">${$(x.perMonth, { round: 1 })} a month</span></div>`).join('')}<div class="wl"><span class="t"><b>Each month</b></span><span class="v"><b>${$(tot, { round: 1 })}</b></span></div></div></div>` : ''),
      f: ch.length > 1 ? `<button type="button" class="btn btn--primary" data-act="b.plall">${ic('check', 'icon--s')}Use all ${ch.length}</button>` : '' };
  }
  // ---------- Years ahead (rating gap 9): what you own if you keep saving what you save now; the growth rate and the amount are yours to change ----------
  // ---------- Recent changes (rating gap 8): every add, change and delete of a transaction; undo back to any point in one step ----------
  const when = (t) => { const d = new Date(t), k = d.toLocaleDateString('en-CA'); return (k === today() ? 'Today' : niceDay(k)) + ', ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); };
  function changes() {
    const l = E.ch || [];
    return { t: 'Recent changes', sub: l.length ? 'The last ' + l.length : 'Nothing changed yet',
      b: l.length ? `<div class="slist">${l.map((e, i) => `<div class="wl"><span class="t">${esc(e.label)}<small>${esc(when(e.at))}</small></span>${btn('chundo|' + esc(e.id), i === 0 ? 'Undo' : 'Undo back to here', 'btn--secondary', 'undo-2', i === 0 ? `Undo: ${e.label}` : `Undo ${i + 1} changes, back to: ${e.label}`)}</div>`).join('')}</div>` : '<p class="t-subhead">Transactions you add, change or delete show here.</p>' };
  }
  function future() {
    const F = E.fu || (E.fu = { growth: 4, monthly: '' }), p = LR.project(book(), today(), m.me, { years: 40, growth: F.growth, monthly: F.monthly === '' ? null : num(F.monthly) }), ms = LR.milestones(p);
    const head = p.monthly > 0 ? `Saving ${$(p.monthly, { round: 1 })} a month, you could have ${$(ms[ms.length - 1] ? ms[ms.length - 1].value : p.start, { round: 1 })} in ${ms.length ? ms[ms.length - 1].year : 0} years.` : 'Nothing is left over each month yet, so this only shows growth on what you have.';
    return { t: 'Years ahead', sub: 'If you keep going as now',
      b: `<p class="t-subhead" data-fu-head>${esc(head)}</p>` + `<div class="frow"><span class="lab">Growth a year, after prices rise</span>${chips('Growth a year', [['0', '0%'], ['2', '2%'], ['4', '4%'], ['6', '6%']], String(F.growth), 'fgrow')}</div>` +
        inp('fu-m', 'Saved each month', 'fu.monthly', F.monthly, { sym: m.sym, ph: String(p.monthly), opt: true }) +
        `<div class="frow"><span class="lab">What you could have</span><div class="slist">${[{ year: 0, value: p.start, saved: 0, growth: 0 }, ...ms].map((r) => `<div class="wl"><span class="t">${r.year ? 'In ' + r.year + ' years' : 'Now'}${r.year ? `<small>${$(r.saved, { round: 1 })} saved · ${$(r.growth, { round: 1 })} growth</small>` : ''}</span><span class="v">${$(r.value, { round: 1 })}</span></div>`).join('')}</div></div>` +
        (p.target > 0 ? `<p class="wsub">25 years of your spending is ${$(p.target, { round: 1 })}. ${p.reach == null ? 'Not reached in 40 years at this pace.' : p.reach === 0 ? 'You have that already.' : 'At this pace you reach it in ' + p.reach + ' years.'}</p>` : '') +
        `<p class="wsub">Plain arithmetic, not advice. Returns are never sure.</p>` };
  }
  const niceDay = (k) => new Date(k + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: k.slice(0, 4) === today().slice(0, 4) ? undefined : 'numeric', timeZone: 'UTC' });
  const setBudget = async (sc, id, v) => { const c = L(book(), sc, 'categories').find((x) => x.id === id); if (!c) return null; const { _scope, ...rest } = c; return eng.put('categories', sc, { ...rest, budget: v }, id); };

  // ---------- What if ----------
  const WLEN = [['0', 'For good'], ['3', '3 months'], ['6', '6 months'], ['12', '12 months']], WSTART = [['0', 'Now'], ['1', 'Next month'], ['3', 'In 3 months']];
  const WKIND = [['less', 'Spend less'], ['more', 'Spend more'], ['earn', 'Earn more'], ['once', 'One-off cost']];
  const newDraft = () => ({ kind: 'less', label: '', amount: '', len: '0', from: '0' });
  function whatif() {
    const W = E.wi; if (!W.changes) W.changes = ((D.set || {}).whatif || []).slice(); const d = W.draft || (W.draft = newDraft());
    const lastSpent = (() => { const A = aggregate(book(), m.me), k = addDays(today().slice(0, 7) + '-01', -1).slice(0, 7); return A[k] ? A[k].spent : 0; })();
    const p = WI.plan(book(), today(), m.me, W.changes, { lastMonthSpent: lastSpent }), pick = [2, 5, 11].filter((i) => p.rows[i]).map((i) => ({ name: `In ${i + 1} months`, cells: [p.rows[i].as, p.rows[i].with], diff: p.rows[i].diff }));
    const g1 = line(p.rows.map((r) => ({ v: r.as })), 300, 70), g2 = line(p.rows.map((r) => ({ v: r.with })), 300, 70);
    const list = W.changes.length ? `<div class="slist">${W.changes.map((c) => `<div class="wl"><span class="t">${esc(c.label)}<small>${c.amount > 0 ? '+' : ''}${$(c.amount, { round: 1 })}${c.once ? ' once' : ' a month'}${!c.once && c.months ? ' for ' + c.months + ' months' : ''}${c.from ? ' · from month ' + (c.from + 1) : ''}</small></span>${btn('wirm|' + esc(c.id), 'Remove', 'btn--plain', null, 'Remove ' + c.label)}</div>`).join('')}</div>` : '';
    const why = `<div class="slist"><div class="wl"><span class="t">Pay a month</span><span class="v">${$(p.base.income, { round: 1 })}</span></div><div class="wl"><span class="t">Spending a month (${esc(p.base.basis)})</span><span class="v">${$(p.base.spending, { round: 1 })}</span></div><div class="wl"><span class="t">Debt payments</span><span class="v">${$(p.base.debts, { round: 1 })}</span></div><div class="wl"><span class="t">Money you count now</span><span class="v">${$(p.base.start, { round: 1 })}</span></div>${p.debt ? `<div class="wl"><span class="t">Debts paid off sooner by</span><span class="v">${p.debt.monthsSooner} months</span></div>` : ''}${p.goals.map((g) => `<div class="wl"><span class="t">${esc(g.name)} reached sooner by</span><span class="v">${g.monthsSooner} months</span></div>`).join('')}</div><p class="wsub">An estimate from your own numbers, not advice. Nothing here is saved to your budget.</p>`;
    return { t: 'What if', sub: 'Try a change', b: `<article class="insight"><p class="hl">${esc(WI.advice(p))}</p>${g1 ? `<svg class="spark" viewBox="0 0 300 70" preserveAspectRatio="none" role="img" aria-label="Money month by month, as it is and with your changes"><path class="ln faint" d="${g1.d}"/><path class="ln" d="${g2.d}"/></svg>` : ''}${W.changes.length ? cmpt(['', 'As it is', 'With changes', 'Difference'], pick, fm, 'Money left in 3, 6 and 12 months') : ''}<div class="act"><button type="button" class="btn btn--s btn--plain" aria-expanded="${W.why}" data-act="b.wiwhy">Why?</button></div>${W.why ? `<div class="whypanel">${why}</div>` : ''}</article>` + list +
      `<div class="frow"><span class="lab">Add a change</span>${chips('Kind', WKIND, d.kind, 'wid|kind')}${errP(W.err)}${inp('wi-l', 'What for', 'wi.label', d.label, { type: 'text', ph: d.kind === 'earn' ? 'Raise' : 'Eating out', opt: true })}${inp('wi-a', 'Amount', 'wi.amount', d.amount, { sym: m.sym, ph: '0' })}${d.kind === 'once' ? '' : `<span class="lab">For how long</span>${chips('For how long', WLEN, d.len, 'wid|len')}`}<span class="lab">Starting</span>${chips('Starting', WSTART, d.from, 'wid|from')}</div>`, f: `<button type="button" class="btn btn--primary" data-act="b.wiadd">${ic('plus', 'icon--s')}Add this</button>` };
  }

  // ---------- Settle up ----------
  function settleup() {
    const v = m.state.v, mb = v.owe.members, hs = (D.set || {}).payHandles || {}, ppl = m.people(), tr = SU.transfers(mb, m.me), note = 'Budget settle-up';
    const rows = tr.map((t) => { const other = t.from === m.me ? t.to : t.from, name = m.nameOf(other), mine = t.from === m.me, opts = mine ? SU.options(hs[other] || {}, t.amount, note, eng.currency || 'USD') : [], h = hs[other] || {};
      return `<article class="insight"><p class="hl">${mine ? `You pay ${esc(name)} ${$(t.amount)}` : `${esc(name)} pays you ${$(t.amount)}`}</p>` +
        (mine ? `<div class="act">${opts.map((o) => `<a class="btn btn--s btn--secondary" href="${esc(o.url)}" target="_blank" rel="noopener noreferrer">${esc(o.name)}</a>`).join('')}${btn('sucopy|' + esc(other) + '|' + t.amount, 'Copy', 'btn--secondary', null, 'Copy the amount to pay ' + name)}</div>` : '') +
        `<div class="act">${btn('supaid|' + esc(other), mine ? 'I paid' : 'They paid', 'btn--primary', 'check')}${btn('suhandle|' + esc(other), Object.values(h).some(Boolean) ? 'Edit pay names' : 'Add pay names', 'btn--plain')}</div></article>`; }).join('');
    const sel = E.su.sel, selName = sel ? m.nameOf(sel) : '', h = (hs[sel] || {});
    const editor = sel ? `<div class="frow"><span class="lab">How to pay ${esc(selName)}</span>${errP(E.su.err)}${SU.PROVIDERS.filter((p) => p.id !== 'copy').map((p) => inp('su-' + p.id, p.name + ' ' + p.hint, 'su.' + p.id, h[p.id] || '', { type: 'text', opt: true })).join('')}<div class="act">${btn('suhsave', 'Save', 'btn--primary')}</div></div>` : '';
    return { t: 'Settle up', sub: mb.length ? v.owe.text : 'All settled', b: (rows || '<p class="t-subhead">Nothing to settle.</p>') + editor + '<p class="wsub">Opening an app never marks anything paid. When it is done, tap "I paid" or "They paid".</p>' };
  }

  // ---------- Advisor link ----------
  function advisor() {
    const t = svc('advisor'), links = (D.set || {}).advisorLinks || [], A = E.ad;
    if (!t || !t.on) return { t: 'Advisor link', b: offBox(t) };
    const cats = catGroups(), f = A.f;
    const list = links.length ? `<div class="slist">${links.map((l) => { const st = AD.state(l, now()); return `<div class="wl"><span class="t">${esc(l.label)}<small>${st === 'live' ? 'Live · ' + Math.max(0, Math.ceil((l.expiresAt - now()) / 86400000)) + ' days left' : st === 'expired' ? 'Expired' : 'Stopped'}</small></span>${st === 'live' ? btn('adrev|' + esc(l.id), 'Stop', 'btn--secondary', null, 'Stop ' + l.label) : ''}</div>`; }).join('')}</div>` : '';
    const form = f ? errP(A.err) + inp('ad-l', 'Name', 'ad.label', f.label, { type: 'text', ph: 'Tax advisor' }) + `<div class="frow"><span class="lab">They can see</span><div class="chips" role="group" aria-label="Categories">${cats.map(([nm, ids]) => `<button type="button" class="chip" aria-pressed="${ids.some((i) => f.cats.includes(i))}" data-act="b.adcat|${esc(nm)}">${esc(nm)}</button>`).join('')}<button type="button" class="chip" aria-pressed="${f.tax}" data-act="b.adtax">Tax estimate</button></div></div><div class="frow"><span class="lab">How far back</span>${chips('Months', [['6', '6 months'], ['12', '12 months'], ['24', '24 months']], String(f.months), 'adf|months')}</div><div class="frow"><span class="lab">Link works for</span>${chips('Days', [['1', '1 day'], ['7', '7 days'], ['30', '30 days']], String(f.days), 'adf|days')}</div>`
      : A.url ? `<article class="insight"><p class="hl">Link ready</p><p class="wsub" style="overflow-wrap:anywhere">${esc(A.url)}</p><div class="act">${btn('adcopy', 'Copy', 'btn--secondary')}${typeof navigator !== 'undefined' && navigator.share ? btn('adshare', 'Share', 'btn--secondary', 'send') : ''}</div><p class="wsub">Shown once. Anyone with the link can read it until it ends.</p></article>` : '';
    return { t: 'Advisor link', sub: 'Read only, ends by itself', b: (list || form ? list + form : '<p class="t-subhead">No links yet. Make one to share a read-only summary.</p>') + (A.busy ? '<p class="wsub" role="status">Making the link…</p>' : ''), f: f ? `<button type="button" class="btn btn--primary" data-act="b.adgo"${A.busy ? ' disabled' : ''}>${ic('link', 'icon--s')}Make the link</button>` : `<button type="button" class="btn btn--primary" data-act="b.adnew">${ic('plus', 'icon--s')}New link</button>` };
  }

  // ---------- Assistant connector ----------
  function assistant() {
    const t = svc('assistant'), grants = (D.set || {}).assistantGrants || [], S = E.as;
    if (!t || !t.on) return { t: 'Assistant connector', b: offBox(t) };
    const f = S.f, list = grants.length ? `<div class="slist">${grants.map((g) => { const ok = AS.live(g, now()); return `<div class="wl"><span class="t">${esc(g.label)}<small>${ok ? 'Reads: ' + esc(g.scopes.map((s) => AS.SCOPES.find((x) => x.id === s).name.toLowerCase()).join(', ')) : g.revoked ? 'Stopped' : 'Ended'}</small></span>${ok ? btn('assync|' + esc(g.id), 'Refresh', 'btn--secondary', null, 'Send fresh numbers to ' + g.label) + btn('asrev|' + esc(g.id), 'Stop', 'btn--plain', null, 'Stop ' + g.label) : ''}</div>`; }).join('')}</div>` : '';
    const form = f ? errP(S.err) + inp('as-l', 'Name', 'as.label', f.label, { type: 'text', ph: 'My assistant' }) + `<div class="frow"><span class="lab">It can read</span><div class="chips" role="group" aria-label="What it can read">${AS.SCOPES.map((s) => `<button type="button" class="chip" aria-pressed="${f.scopes.includes(s.id)}" data-act="b.asscope|${s.id}">${esc(s.name)}</button>`).join('')}</div></div><div class="frow"><span class="lab">Works for</span>${chips('Days', [['7', '7 days'], ['30', '30 days'], ['90', '90 days']], String(f.days), 'asf|days')}</div><p class="wsub">It can only read. It can never add, change or pay.</p>`
      : S.out ? `<article class="insight"><p class="hl">Connected</p><div class="slist"><div class="wl"><span class="t">Address<small style="overflow-wrap:anywhere">${esc(S.out.endpoint)}</small></span></div><div class="wl"><span class="t">Key<small style="overflow-wrap:anywhere">${esc(S.out.token)}</small></span></div></div><div class="act">${btn('ascopy', 'Copy the key', 'btn--secondary')}</div><p class="wsub">The key is shown once.</p></article>` : '';
    return { t: 'Assistant connector', sub: 'Read only, ends by itself', b: (list || form ? list + form : '<p class="t-subhead">Nothing connected. An assistant can read what you allow.</p>') + (S.busy ? '<p class="wsub" role="status">Connecting…</p>' : ''), f: f ? `<button type="button" class="btn btn--primary" data-act="b.asgo"${S.busy ? ' disabled' : ''}>${ic('link', 'icon--s')}Connect</button>` : `<button type="button" class="btn btn--primary" data-act="b.asnew">${ic('plus', 'icon--s')}New connection</button>` };
  }

  // ---------- actions ----------
  const bad = (e) => (e && e.message ? e.message + (e.fallback ? ' ' + e.fallback : '') : 'Something went wrong. Nothing was changed.');
  const rnd = (k) => { const a = new Uint8Array(k); crypto.getRandomValues(a); return a; };
  const copy = async (text, msg) => { try { await navigator.clipboard.writeText(text); return { msg, noUndo: true }; } catch { return { msg: 'Copy did not work. Select the text and copy it.', noUndo: true, error: true }; } };
  const acts = {
    history: () => { E.h.limit = 40; return show('history'); }, reviews: () => show('reviews'), networth: async () => { await show('networth'); const r = await eng.recordNetWorth(); if (r.changed) { D.set = await sets(); return redraw(true); } }, whatif: () => show('whatif'), settleup: () => show('settleup'), advisor: () => show('advisor'), assistant: () => show('assistant'),
    hset: (a) => { const i = a.indexOf('|'), k = a.slice(0, i), v = a.slice(i + 1); E.h.f[k] = v; E.h.limit = 40; return redraw(true); },
    hopen: () => { E.h.open = !E.h.open; return redraw(true); }, hclear: () => { E.h.f = emptyFilter(); E.h.limit = 40; return redraw(true); }, hmore: () => { E.h.limit += 40; return redraw(true); },
    hcat: (nm) => { const ids = (catGroups().find(([x]) => x === nm) || [0, []])[1], f = E.h.f, all = ids.every((i) => f.cats.includes(i)); f.cats = all ? f.cats.filter((i) => !ids.includes(i)) : [...new Set([...f.cats, ...ids])]; E.h.limit = 40; return redraw(true); },
    hwhen: (k) => { const t = today(), f = E.h.f, y = t.slice(0, 4); if (k === 'any') { f.from = ''; f.to = ''; } else if (k === 'month') { f.from = t.slice(0, 7) + '-01'; f.to = ''; } else if (k === 'year') { f.from = y + '-01-01'; f.to = ''; } else { const [py, pm] = ymAdd(+y, +t.slice(5, 7) - 1, -1), pk = py + '-' + pad2(pm + 1); f.from = pk + '-01'; f.to = pk + '-31'; } E.h.limit = 40; return redraw(true); },
    hedit: async (a) => { const [sc, id] = a.split('|'), t = L(D.book, sc, 'transactions').find((x) => x.id === id); if (!t) return; D.tx = m.draftFor(m.rowOf({ ...t, _scope: sc }, catLookup(D.book))); return show('tx'); },
    rmode: (v) => { E.rv.mode = v; E.rv.key = ''; E.rv.why = {}; return redraw(true); }, rwhy: (id) => { E.rv.why[id] = !E.rv.why[id]; return redraw(true); },
    rnav: (d) => { const R = E.rv, t = today(); if (R.mode === 'month') { const k = R.key && R.key.length === 7 ? R.key : ymKey(t, -1), [y, mo] = ymAdd(+k.slice(0, 4), +k.slice(5, 7) - 1, +d); R.key = y + '-' + pad2(mo + 1); } else R.key = String((R.key && R.key.length === 4 ? +R.key : +t.slice(0, 4) - (t.slice(5, 7) === '01' ? 1 : 0)) + +d); R.why = {}; return redraw(true); },
    nwtbl: () => { E.nw.tbl = !E.nw.tbl; return redraw(true); },
    nwsave: async () => { const b = await eng.bookWin(), cur = (D.set || {}).netWorth || {}, next = NW.record(cur, b, today()); if (next === cur) return done({ msg: 'Add an account first', noUndo: true }); const r = await patch({ netWorth: next }, 'Net worth saved'); return done(r); },
    wid: (a) => { const i = a.indexOf('|'); E.wi.draft[a.slice(0, i)] = a.slice(i + 1); E.wi.err = ''; return redraw(true); }, wiwhy: () => { E.wi.why = !E.wi.why; return redraw(true); },
    wiadd: async () => { const W = E.wi, d = W.draft, v = num(d.amount); if (!v) { W.err = 'Enter an amount'; return redraw(true); } const sign = d.kind === 'less' || d.kind === 'earn' ? 1 : -1, c = { id: eng.ids(), label: (d.label || '').trim() || WKIND.find((k) => k[0] === d.kind)[1], amount: sign * v, from: +d.from }; if (d.kind === 'once') c.once = true; else if (+d.len) c.months = +d.len; const prev = W.changes.slice(); W.changes = [...prev, c]; W.draft = newDraft(); W.err = ''; const r = await patch({ whatif: W.changes }, 'Change added'); const u = r.undo; r.undo = async () => { W.changes = prev; await u(); }; return done(r); },
    wirm: async (id) => { const W = E.wi, prev = W.changes.slice(); W.changes = prev.filter((c) => c.id !== id); const r = await patch({ whatif: W.changes }, 'Change removed'), u = r.undo; r.undo = async () => { W.changes = prev; await u(); }; return done(r); },
    suhandle: (u) => { E.su.sel = u; E.su.err = ''; return redraw(true); },
    suhsave: async () => { const u = E.su.sel, cur = (D.set || {}).payHandles || {}, e = E.su.edit || {}, h = {}; for (const k of ['venmo', 'paypal', 'cashapp']) { const raw = e[k] !== undefined ? e[k] : (cur[u] || {})[k] || ''; const c = SU.cleanHandle(k, raw); if (raw && !c) { E.su.err = 'Use letters, numbers, dots or dashes only'; return redraw(true); } if (c) h[k] = c; } E.su.sel = ''; E.su.edit = null; return done(await patch({ payHandles: { ...cur, [u]: h } }, 'Saved')); },
    sucopy: async (a) => { const [u, amt] = a.split('|'); return done(await copy(SU.copyText(m.nameOf(u), +amt, (v) => $(v)), 'Copied')); },
    supaid: async (u) => { const b = D.book, p = SU.pairIds(L(b, 'shared', 'transactions'), m.me, u); const r = p.whole && p.ids.length ? await eng.settleUp(p.ids) : await eng.settleUp(); if (!r.ok) return done({ msg: 'Nothing to settle', noUndo: true }); await reload(); return done({ msg: p.whole ? `Settled with ${m.nameOf(u)}` : 'Settled up', undo: r.undo }); },
    adnew: () => { E.ad.f = { label: '', cats: [], tax: false, months: 12, days: 7 }; E.ad.url = ''; E.ad.err = ''; return redraw(true); },
    adf: (a) => { const i = a.indexOf('|'); E.ad.f[a.slice(0, i)] = +a.slice(i + 1); return redraw(true); }, adtax: () => { E.ad.f.tax = !E.ad.f.tax; return redraw(true); },
    adcat: (nm) => { const ids = (catGroups().find(([x]) => x === nm) || [0, []])[1], keys = ['personal', 'shared'].flatMap((sc) => ids.filter((i) => L(D.book, sc, 'categories').concat(L(D.book, sc, 'incomeCats')).some((c) => c.id === i)).map((i) => sc + ':' + i)), f = E.ad.f, on = keys.every((k) => f.cats.includes(k)); f.cats = on ? f.cats.filter((k) => !keys.includes(k)) : [...new Set([...f.cats, ...keys])]; return redraw(true); },
    adgo: async () => { try { return await acts.adgo2(); } catch (e) { E.ad.busy = false; E.ad.err = 'Something went wrong. Nothing was shared.'; return redraw(true); } },
    adgo2: async () => { const A = E.ad, f = A.f; if (!f.cats.length && !f.tax) { A.err = 'Pick what they can see'; return redraw(true); } A.busy = true; A.err = ''; await redraw(true);
      const token = AD.newToken(rnd), link = await AD.makeLink({ token, now: now(), days: f.days, cats: f.cats, months: f.months, tax: f.tax, label: f.label || 'Advisor', id: eng.ids() }), snap = AD.snapshot(D.book, today(), m.me, { cats: f.cats, months: f.months, tax: f.tax, label: link.label });
      const r = await services.links.publishAdvisor({ link, snapshot: snap, token }); A.busy = false; if (!r.ok) { A.err = bad(r.error); return redraw(true); }
      A.f = null; A.url = r.url; return done(await patch({ advisorLinks: [...((D.set || {}).advisorLinks || []), link] }, 'Link made')); },
    adrev: async (id) => { const all = (D.set || {}).advisorLinks || [], l = all.find((x) => x.id === id); if (!l) return; const r = await services.links.revokeAdvisor(l); if (!r.ok) return done({ msg: bad(r.error), noUndo: true, error: true }); E.ad.url = ''; return done(await patch({ advisorLinks: all.map((x) => (x.id === id ? { ...x, revoked: true } : x)) }, 'Link stopped')); },
    adcopy: async () => done(await copy(E.ad.url, 'Copied')), adshare: async () => { try { await navigator.share({ title: 'Budget summary', url: E.ad.url }); } catch { /* closed */ } },
    asnew: () => { E.as.f = { label: '', scopes: ['summary', 'categories', 'bills', 'goals'], days: 30 }; E.as.out = null; E.as.err = ''; return redraw(true); },
    asf: (a) => { const i = a.indexOf('|'); E.as.f[a.slice(0, i)] = +a.slice(i + 1); return redraw(true); }, asscope: (id) => { E.as.f.scopes = tog(E.as.f.scopes, id); return redraw(true); },
    asgo: async () => { try { return await acts.asgo2(); } catch (e) { E.as.busy = false; E.as.err = 'Something went wrong. Nothing was shared.'; return redraw(true); } },
    asgo2: async () => { const S = E.as, f = S.f; if (!f.scopes.length) { S.err = 'Pick what it can read'; return redraw(true); } S.busy = true; S.err = ''; await redraw(true);
      const token = AS.newToken(rnd), g = await AS.makeGrant({ token, now: now(), days: f.days, scopes: f.scopes, label: f.label || 'Assistant', id: eng.ids() }), r = await services.links.publishAssistant({ grant: g });
      if (!r.ok) { S.busy = false; S.err = bad(r.error); return redraw(true); } const sy = await services.links.syncAssistant(g, AS.syncPayload(g, { book: D.book, today: today(), me: m.me }, now())); S.busy = false; if (!sy.ok) { S.err = bad(sy.error); return redraw(true); }
      S.f = null; S.out = { endpoint: r.endpoint, token }; return done(await patch({ assistantGrants: [...((D.set || {}).assistantGrants || []), g] }, 'Connected')); },
    assync: async (id) => { const g = ((D.set || {}).assistantGrants || []).find((x) => x.id === id); if (!g) return; const r = await services.links.syncAssistant(g, AS.syncPayload(g, { book: D.book, today: today(), me: m.me }, now())); return done({ msg: r.ok ? 'Fresh numbers sent' : bad(r.error), noUndo: true, error: !r.ok }); },
    asrev: async (id) => { const all = (D.set || {}).assistantGrants || [], g = all.find((x) => x.id === id); if (!g) return; const r = await services.links.revokeAssistant(g); if (!r.ok) return done({ msg: bad(r.error), noUndo: true, error: true }); E.as.out = null; return done(await patch({ assistantGrants: all.map((x) => (x.id === id ? { ...x, revoked: true } : x)) }, 'Connection stopped')); },
    ascopy: async () => done(await copy(E.as.out.token, 'Copied')),
  };
  const ymKey = (t, k) => { const [y, mo] = ymAdd(+t.slice(0, 4), +t.slice(5, 7) - 1, k); return y + '-' + pad2(mo + 1); };
  // typing never rebuilds the sheet (the box keeps its focus); the History list updates in place
  function bind(name, el) {
    const [g, k] = name.split('.'); if (!['h', 'wi', 'su', 'ad', 'as', 'fu'].includes(g)) return null; const v = el.value;
    if (g === 'fu') { (E.fu = E.fu || { growth: 4, monthly: '' })[k] = v; return 'change'; }
    if (g === 'h') { E.h.f[k] = v; E.h.limit = 40; liveRes(el); return 'change-free'; }
    if (g === 'wi') { E.wi.draft[k] = v; E.wi.err = ''; } else if (g === 'su') { (E.su.edit = E.su.edit || {})[k] = v; E.su.err = ''; } else if (g === 'ad') E.ad.f[k] = v; else E.as.f[k] = v;
    return 'change-free';
  }
  Object.assign(acts, {
    bplan: () => show('bplan'),
    changes: async () => { E.ch = await eng.history(); return show('changes'); },
    chundo: async (id) => { const r = await eng.undoTo(id); if (r.ok === false) return done({ msg: r.error, noUndo: true }); E.ch = await eng.history(); await reload(); await redraw(true); return done({ msg: r.msg, undo: async () => { await r.undo(); E.ch = await eng.history(); await reload(); await redraw(true); } }); },
    future: () => show('future'), fgrow: (v) => { E.fu.growth = +v; return redraw(true); },       // not 'plan': b.plan|<strategy> is the debt payoff plan
    pluse: async (a) => { const [sc, id] = a.split('|'), x = PL.suggestBudgets(book(), today()).find((y) => y.scope === sc && y.id === id); if (!x) return; const r = await setBudget(sc, id, x.suggested); if (!r) return; await reload(); return done({ msg: `${x.name}: ${$(x.suggested, { round: 1 })} a month`, undo: async () => { await r.undo(); await reload(); } }); },
    plall: async () => { const ch = PL.suggestBudgets(book(), today()).filter((x) => x.change !== 0 && x.suggested > 0), undos = []; for (const x of ch) { const r = await setBudget(x.scope, x.id, x.suggested); if (r) undos.push(r.undo); } await reload(); return done({ msg: `${undos.length} budgets set from your spending`, undo: async () => { for (const u of undos.reverse()) await u(); await reload(); } }); },
  });
  return { sheets: { history, reviews, networth, whatif, bplan: plan, future, changes, settleup, advisor, assistant }, acts, bind, E };
}
