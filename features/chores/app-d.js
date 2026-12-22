// App screens, part D: today's plan (worked out by itself for each person) and the allowance record (no money moves).
import { sec, list, li, t2, note, err, empty, field, input, chip, av, btn, esc, ic } from './app-html.js';
import { dailyPlan, BUDGETS } from '../../engines/chores/daily.js';
import { money, toMinor } from '../../engines/chores/allowance.js';

const BUDGET_KEY = 'chores.dailyMinutes';
export const views = {
  daily: (m, D) => ({ t: 'Today’s plan', sub: 'Worked out for each person', b:
    `<div class="chips" role="group" aria-label="Minutes each">${BUDGETS.map((n) => chip('day.min|' + n, n + ' min each', D.budget === n)).join('')}</div>` +
    D.plan.map((l) => { const name = m.real(l.who);
      return sec('user', l.who === m.me() ? 'You' : name, l.minutes + ' min', l.tasks.length ? list(l.tasks.map((r) => li(`${av(name, m.idx(l.who), l.who === m.me())}<button type="button" class="rowbtn" data-act="c.open|${esc(r.id)}">${t2(r.name, r.minutes + ' min' + (r.status === 'overdue' ? ' · overdue' : ''))}</button>`))) + (l.later.length ? note(l.later.length + (l.later.length === 1 ? ' more is' : ' more are') + ' due and did not fit.') : '') : empty('Nothing due.')); }).join('') }),
  allowance: (m, D) => ({ t: 'Allowance', sub: 'A record only: no money moves', b:
    D.rows.map((p) => { const who = p.id === m.me() ? 'You' : p.name;
      return sec('user', who, money(p.s.owed) + ' owed', `<p class="note">${ic('info', 'icon--s')}${esc(p.s.rate ? `${money(p.s.rate)} a chore. ${p.s.done} done since ${p.s.since}. Earned ${money(p.s.earned)}, handed over ${money(p.s.paid)}.` : 'No amount set yet.')}</p>` +
        field('al-r-' + p.id, 'Amount for each chore done', input('al-r-' + p.id, 'al.rate.' + p.id, D.rate[p.id] != null ? D.rate[p.id] : p.s.rate ? money(p.s.rate) : '', '0.50', ' inputmode="decimal"')) +
        field('al-p-' + p.id, 'Handed over', input('al-p-' + p.id, 'al.pay.' + p.id, D.pay[p.id] || '', '5.00', ' inputmode="decimal"')) +
        `<div class="btnrow">${btn('al.rate|' + p.id, 'Save amount', 'btn--secondary', 'check')}${btn('al.pay|' + p.id, 'Record it', 'btn--secondary', 'plus')}</div>` +
        (p.s.records.length ? list(p.s.records.slice(-5).reverse().map((x) => li(t2(money(x.amount), x.date) + `<button type="button" class="lnk lnk--quiet" data-act="c.al.undo|${esc(x.id)}" aria-label="Remove the record of ${money(x.amount)}">Remove</button>`))) : '')); }).join('') + err(D.err) }),
};
export function prepare({ m, eng }) {
  return {
    daily: async () => { await m.load(); const budget = (await m.kv.get(BUDGET_KEY)) || 30; return { budget, plan: dailyPlan(m.b.all.filter((r) => !m.doneEntry(r.id) && !r.moved), m.people(), budget) }; },
    allowance: async () => { await m.load(); const rows = []; for (const id of m.people()) rows.push({ id, name: m.real(id), s: await eng.allowance.summary(id) }); return { rows, rate: {}, pay: {}, err: '' }; },
  };
}
export function actsD(ctx) {
  const { m, eng, say } = ctx, again = () => ctx.reprep('allowance'), fail = (text) => { ctx.D.err = text; ctx.redraw(); };
  return {
    'day.min': async (v) => { await m.kv.set(BUDGET_KEY, +v); await ctx.reprep('daily'); },
    'al.rate': async (id) => { const v = toMinor(ctx.D.rate[id]); if (v == null) return fail('Enter an amount like 0.50'); const r = await eng.allowance.setRate(id, v); await again(); say({ msg: 'Amount saved', undo: async () => { await eng.allowance.restore(r.before); await again(); } }); },
    'al.pay': async (id) => { const v = toMinor(ctx.D.pay[id]); if (!v) return fail('Enter the amount handed over'); const r = await eng.allowance.pay(id, v); await again(); say({ msg: 'Recorded ' + money(v), undo: async () => { await eng.allowance.undoPay(r.record.id); await again(); } }); },
    'al.undo': async (id) => { await eng.allowance.undoPay(id); await again(); say({ msg: 'Record removed', noUndo: true }); },
  };
}
export const inputsD = (ctx) => Object.fromEntries(ctx.m.people().flatMap((id) => ['rate', 'pay'].map((k) => [`al.${k}.${id}`, (v) => { ctx.D[k][id] = v; }])));
