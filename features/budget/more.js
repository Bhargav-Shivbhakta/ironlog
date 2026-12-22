// Three screens beside the finish-round ones: Forecast (30 and 90 days, as the original), Groups with anyone, and Alerts that ring with Budget closed.
import { ic, esc, btn, chips, field, money, niceDate } from './html.js';
import { computeForecast } from '../../engines/budget/month.js';
import * as G from '../../engines/budget/groups.js';
import { fmtMoney, CURRENCIES } from '../../engines/budget/core.js';

export function createMore({ m, eng, D, done, show, redraw, call = null }) {
  const $ = (v, o) => money(v, o, m.sym), S = (D.more = D.more || { open: '', draft: null, ex: null, err: '', msg: '' });
  const inp = (bind, label, val, o = {}) => field('m-' + bind.replace(/\W/g, '-'), esc(label), `<div class="input-wrap"><input class="input" id="m-${bind.replace(/\W/g, '-')}" inputmode="${o.num ? 'decimal' : 'text'}" autocomplete="off" data-bind="${bind}" value="${esc(val == null ? '' : val)}" placeholder="${esc(o.ph || '')}"></div>`);
  const err = () => (S.err ? `<p class="ferr" role="alert">${ic('info', 'icon--s')}${esc(S.err)}</p>` : '');
  const row = (t, sub, v, extra = '') => `<div class="wl"><span class="t">${esc(t)}${sub ? `<small>${esc(sub)}</small>` : ''}</span>${v ? `<span class="v">${esc(v)}</span>` : ''}${extra}</div>`;

  // ---------- Forecast ----------
  function forecast() {
    const part = (days) => { const f = computeForecast(D.book, days, m.today()), I = (v) => $(v, { round: 1 });
      return `<div class="frow"><span class="lab">In ${days} days</span><p class="t-title2" data-forecast="${days}">${I(f.projected)}</p><div class="slist">${row('Current balances', '', I(f.totalBalance))}${row('Scheduled and repeat income', '', '+' + I(f.incomeTotal))}${row('Bills and repeat spending due', '', I(-f.billsTotal))}${row('Debt minimum payments', '', I(-f.debtMinTotal))}</div></div>`; };
    return { t: 'Forecast', sub: 'From what you have entered', b: part(30) + part(90) + '<p class="wsub">An estimate. Everyday spending that is not a bill or a repeat is not counted.</p>' };
  }

  // ---------- Groups ----------
  const groups = () => (D.set || {}).groups || [];
  const save = async (next, msg) => { const before = groups(); await eng.settings({ groups: next }); D.set = await eng.settings(); await done({ msg, undo: async () => { await eng.settings({ groups: before }); D.set = await eng.settings(); } }); };
  const cur = (v, c) => fmtMoney(v, { currency: c });
  function groupsSheet() {
    const g = groups().find((x) => x.id === S.open);
    if (S.draft) { const d = S.draft; return { t: 'New group', sub: 'Nobody needs an account', b: err() + inp('g.name', 'Name', d.name, { ph: 'Lake trip' }) + inp('g.people', 'People, with commas (put yourself too)', d.people, { ph: 'Me, Priya, Jo' }) + `<div class="frow"><span class="lab">Currency</span>${chips('Currency', CURRENCIES.map(([c]) => [c]), d.currency, 'trcur').replace('class="chips"', 'class="chips chips--scroll"')}</div>`, f: btn('trsave', 'Make the group', 'btn--primary', 'check') + btn('trback', 'Cancel', 'btn--plain') }; }
    if (g && S.ex) { const e = S.ex; return { t: 'Add to ' + g.name, sub: 'Split equally', b: err() + inp('x.what', 'What for', e.what, { ph: 'Cabin' }) + inp('x.amount', 'Amount', e.amount, { num: true }) + `<div class="frow"><span class="lab">Paid in</span>${chips('Paid in', CURRENCIES.map(([c]) => [c]), e.currency, 'trxcur').replace('class="chips"', 'class="chips chips--scroll"')}</div>` + (e.currency !== g.currency ? inp('x.rate', `1 ${e.currency} in ${g.currency}`, e.rate, { num: true }) : '') +
      `<div class="frow"><span class="lab">Paid by</span>${chips('Paid by', g.people.map((p) => [p.id, p.name]), e.payer, 'trxpayer')}</div><div class="frow"><span class="lab">Shared by</span><div class="chips" role="group" aria-label="Shared by">${g.people.map((p) => `<button type="button" class="chip" aria-pressed="${e.among.includes(p.id)}" data-act="b.trxamong|${p.id}">${esc(p.name)}</button>`).join('')}</div></div>`, f: btn('trxsave', 'Save', 'btn--primary', 'check') + btn('trback', 'Cancel', 'btn--plain') }; }
    if (g) { const nm = (id) => (g.people.find((p) => p.id === id) || {}).name, t = G.transfers(g);
      return { t: g.name, sub: `${g.currency} · ${g.people.length} people`, b: `<div class="frow"><span class="lab">Who pays whom</span>${t.length ? `<div class="slist">${t.map((x) => row(`${nm(x.from)} pays ${nm(x.to)}`, '', cur(x.amount, g.currency), btn(`trpaid|${x.from}|${x.to}|${x.amount}`, 'Paid', 'btn--secondary', null, `${nm(x.from)} paid ${nm(x.to)}`))).join('')}</div><div class="act">${btn('trcopy', 'Copy summary', 'btn--secondary')}</div>` : '<p class="wsub">All even.</p>'}</div>` +
        `<div class="frow"><span class="lab">Spending</span>${g.expenses.length ? `<div class="slist">${g.expenses.slice().reverse().map((e) => row(e.what, `${nm(e.payer)} paid · ${niceDate(e.date, m.today())}`, cur(e.amount, e.currency), btn('trxdel|' + e.id, 'Remove', 'btn--plain', null, 'Remove ' + e.what))).join('')}</div>` : '<p class="wsub">Nothing yet.</p>'}</div>` + (S.msg ? `<p class="wsub" role="status">${esc(S.msg)}</p>` : '') + `<div class="wrow2">${btn('trback', 'All groups', 'btn--plain')}${btn('trdel', 'Delete group', 'btn--plain')}</div>`,
        f: btn('trxnew', 'Add spending', 'btn--primary', 'plus') }; }
    return { t: 'Groups', sub: 'Split with anyone', b: groups().length ? `<div class="slist">${groups().map((x) => { const t = G.transfers(x); return `<button type="button" class="wl rowbtn" data-act="b.tropen|${x.id}"><span class="t"><span>${esc(x.name)}</span><small>${esc(x.people.map((p) => p.name).join(', '))} · ${x.currency}</small></span><span class="v">${t.length ? t.length + ' to pay' : 'All even'}</span>${ic('chevron-right', 'icon--s chev')}</button>`; }).join('')}</div>` : '<p class="t-subhead">No groups yet. Make one for a trip or a shared flat.</p>', f: btn('trnew', 'New group', 'btn--primary', 'plus') };
  }
  const mine = () => groups().find((x) => x.id === S.open);
  const put = (g, msg) => save(groups().map((x) => (x.id === g.id ? g : x)), msg);

  // ---------- Alerts ----------
  const AL = () => ({ bills: true, subs: true, low: 0, pace: false, ...((D.set || {}).alerts || {}) });
  function alerts() {
    const a = AL();
    return { t: 'Alerts', sub: 'Sent even when Budget is closed', b: err() + `<div class="frow"><span class="lab">Tell me when</span><div class="chips" role="group" aria-label="Alerts"><button type="button" class="chip" aria-pressed="${a.bills}" data-act="b.altog|bills">A bill is due</button><button type="button" class="chip" aria-pressed="${a.subs}" data-act="b.altog|subs">Subscriptions</button><button type="button" class="chip" aria-pressed="${a.pace}" data-act="b.altog|pace">Spending is ahead of pace</button></div></div>` +
      inp('al.low', `A balance is under (${m.sym}, empty for never)`, a.low || '', { num: true, ph: '200' }) + (S.msg ? `<p class="wsub" role="status">${esc(S.msg)}</p>` : '') + `<div class="act">${btn('alphone', 'Turn on for this phone', 'btn--secondary', 'bell')}</div>`, f: btn('alsave', 'Save', 'btn--primary', 'check') };
  }
  const setAlerts = async (patch, msg) => { const before = (D.set || {}).alerts || null; await eng.settings({ alerts: { ...AL(), ...patch } }); D.set = await eng.settings(); await done({ msg, undo: async () => { await eng.settings({ alerts: before || { bills: true, low: 0, pace: false } }); D.set = await eng.settings(); } }); };

  const open = (n) => () => { S.err = ''; S.msg = ''; if (n === 'groups') { S.open = ''; S.draft = null; S.ex = null; } return show(n); };
  const again = () => { S.err = ''; return redraw(true); };
  const acts = {
    forecast: open('forecast'), groups: open('groups'), alerts: open('alerts'),
    trnew: () => { S.draft = { name: '', people: '', currency: eng.currency }; return again(); }, trcur: (v) => { S.draft.currency = v; return again(); },
    trback: () => { if (S.ex) S.ex = null; else if (S.draft) S.draft = null; else S.open = ''; S.msg = ''; return again(); },
    trsave: async () => { const r = G.makeGroup({ ...S.draft, id: eng.ids() }); if (r.error) { S.err = r.error; return redraw(true); } S.draft = null; S.open = r.group.id; await save([...groups(), r.group], r.group.name + ' made'); },
    tropen: (id) => { S.open = id; S.msg = ''; return again(); },
    trdel: async () => { const g = mine(); S.open = ''; await save(groups().filter((x) => x.id !== g.id), g.name + ' deleted'); },
    trxnew: () => { const g = mine(); S.ex = { what: '', amount: '', currency: g.currency, rate: '', payer: g.people[0].id, among: g.people.map((p) => p.id) }; return again(); },
    trxcur: (v) => { S.ex.currency = v; S.ex.rate = String(((D.set || {}).rates || {})[v] || ''); return again(); }, trxpayer: (v) => { S.ex.payer = v; return again(); },
    trxamong: (v) => { S.ex.among = S.ex.among.includes(v) ? S.ex.among.filter((x) => x !== v) : [...S.ex.among, v]; return again(); },
    trxsave: async () => { const g = mine(), r = G.makeExpense(g, S.ex, { id: eng.ids(), date: m.today() }); if (r.error) { S.err = r.error; return redraw(true); } S.ex = null; await put({ ...g, expenses: [...g.expenses, r.expense] }, r.expense.what + ' added'); },
    trxdel: async (id) => { const g = mine(); await put({ ...g, expenses: g.expenses.filter((x) => x.id !== id) }, 'Removed'); },
    trpaid: async (a) => { const [from, to, amount] = a.split('|'), g = mine(), pid = eng.ids(); if (!G.transfers(g).some((x) => x.from === from && x.to === to)) return; await put({ ...g, payments: [...g.payments, { id: pid, from, to, amount: +amount, date: m.today() }] }, 'Marked paid'); },
    trcopy: async () => { try { await navigator.clipboard.writeText(G.summary(mine(), cur)); S.msg = 'Copied.'; } catch { S.msg = G.summary(mine(), cur); } return redraw(true); },
    altog: async (k) => { await setAlerts({ [k]: !AL()[k] }, 'Saved'); },
    alsave: async () => { const low = S.low === undefined ? AL().low : parseFloat(String(S.low).replace(/[^0-9.]/g, '')) || 0; S.low = undefined; await setAlerts({ low }, low ? `You will hear when a balance is under ${$(low)}` : 'Saved'); },
    alphone: async () => { const { turnOnPhone } = await import('../notify/device.js'), r = await turnOnPhone(call, 'budget'); S.msg = r.ok ? 'This phone will get alerts.' : r.message; return redraw(true); },
  };
  const bind = (name, el) => {
    const [g, k] = name.split('.'); if (g === 'al') { S.low = el.value; return 'change-free'; }
    const t = g === 'g' ? S.draft : g === 'x' ? S.ex : null; if (!t) return null; t[k] = el.value; return 'change-free';
  };
  return { sheets: { forecast, groups: groupsSheet, alerts }, acts, bind };
}
