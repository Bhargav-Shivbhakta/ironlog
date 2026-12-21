// The actions of the Budget app screens (data-act="b.<name>|<arg>"). Every change returns {msg, undo} to the widget, which shows the toast with Undo.
import { limitFromPerDay } from '../../engines/budget/food.js';
import { pauseSeries, newSeries } from '../../engines/budget/recurring.js';
import { scoped } from '../../engines/budget/month.js';
import { providerFor } from '../../engines/budget/services/bank.js';
import { readTaxForm } from '../../engines/budget/tax.js';
import { buildBill } from '../../engines/budget/bills.js';
import { fmtMoney } from '../../engines/budget/core.js';

const n = (v) => Number(v) || 0, bad = (e) => (e && e.message ? e.message + (e.fallback ? ' ' + e.fallback : '') : 'Something went wrong. Nothing was changed.');
const toB64 = (file) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = no; r.readAsDataURL(file); });

export function appActs({ m, eng, D, app, services, show, redraw, reload, done, say, closeSheet = () => {} }) {
  const A = app.A, today = () => m.today(), sets = () => eng.settings(), keyOf = (sec) => app.specOf(sec).kind;
  const find = (b, scope, kind, id) => ((b[scope] && b[scope][kind]) || []).concat(kind === 'categories' ? (b[scope].incomeCats || []) : []).find((x) => x.id === id);
  const patchSet = async (patch, msg) => { const prev = await sets(), old = {}; Object.keys(patch).forEach((k) => { old[k] = prev[k] === undefined ? null : prev[k]; }); await eng.settings(patch); return { msg, undo: async () => { await eng.settings(old); } }; };
  // after a save: back to the list (from the hub); a form opened from the widget or the month sheet closes, or returns to the month sheet
  const back = async (sec, r) => {
    const from = A.from; A.form = null; A.from = null;
    if (from === 'widget') { closeSheet(); await reload(); return done(r); }
    if (from === 'month') { await reload(); await show('month'); return done(r); }
    A.sec = sec; await reload(); await show('sec'); await done(r);
  };
  const fmt = (v) => fmtMoney(v);
  const goalsOf = async () => ((await sets()).goals || []).map((g) => ({ ...g }));
  const A_ = {
    currency: () => A_.sec('currency'),
    setcur: async (c) => { const r = await eng.setCurrency(c); if (r.ok === false) return done({ msg: r.error, noUndo: true, error: true }); await reload(); return done({ msg: r.msg, undo: r.undo, noUndo: !r.undo }); },
    sec: async (id) => { A.sec = id; A.form = null; A.from = null; if (id === 'bank') await bankCfg(); if (id === 'tax' && !Object.keys(A.tax.f).length) A.tax.f = { year: String(+today().slice(0, 4) - 1), filing: 'Single' }; await show('sec'); },
    add: async (id) => { const sp = app.specOf(id), f = {}; (sp.fields || []).forEach((x) => { f[x.k] = x.type === 'check' ? false : ''; }); if (id === 'bills') f.freq = 'monthly'; if (id === 'accounts') { f.type = 'Checking'; f.compound = '12'; } if (id === 'income') f.frequency = 'Monthly'; if (id === 'categories') { f.color = '#AD7B20'; f.rollover = false; }
      A.form = { sec: id, id: '', scope: 'personal', f, err: '' }; if (id === 'bills') f.categoryId = (D.book.personal.categories[0] || {}).id || ''; await show('form'); },
    row: async (a) => { const [sec, scope, id] = a.split('|'), rec = find(D.book, scope, keyOf(sec), id); if (!rec) return; A.form = { sec, id, scope, f: app.specOf(sec).toForm(rec), err: '' }; await show('form'); },
    f: (a) => { const i = a.indexOf('|'), k = a.slice(0, i), v = a.slice(i + 1), x = app.specOf(A.form.sec).fields.find((q) => q.k === k); A.form.f[k] = x && x.type === 'check' ? v === '1' : v; A.form.err = ''; return redraw(true); },
    fscope: (v) => { A.form.scope = v; if (A.form.sec === 'bills') A.form.f.categoryId = (D.book[v].categories[0] || {}).id || ''; return redraw(true); },
    fsave: async () => {
      const F = A.form, sp = app.specOf(F.sec), f = F.f; let r;
      if (F.sec === 'goal' || F.sec === 'contrib') {
        const gs = await goalsOf(), prev = JSON.parse(JSON.stringify(gs));
        if (F.sec === 'goal') { if (!String(f.name || '').trim()) { F.err = 'Name this goal'; return redraw(true); } if (!(n(f.target) > 0)) { F.err = 'Set a target amount'; return redraw(true); } if (!f.due) { F.err = 'Pick a date'; return redraw(true); }
          const g = gs.find((x) => x.id === F.id) || { id: eng.ids(), contributions: [], startDate: today() }; if (!gs.includes(g)) gs.push(g); Object.assign(g, { name: f.name.trim(), target: n(f.target), due: f.due, saved: n(f.saved) }); }
        else { if (!(n(f.amount) > 0)) { F.err = 'Enter an amount'; return redraw(true); } const g = gs.find((x) => x.id === F.id); g.saved = n(g.saved) + n(f.amount); (g.contributions = g.contributions || []).push({ date: f.date || today(), amount: n(f.amount) }); }
        await eng.settings({ goals: gs }); return back('goals', { msg: F.sec === 'goal' ? `Saved ${f.name}` : `${fmt(n(f.amount))} added`, undo: async () => { await eng.settings({ goals: prev }); } });
      }
      if (F.sec === 'bills') { const b = { ...f }; if (!b.categoryId) b.categoryId = (D.book[F.scope].categories[0] || {}).id; r = await eng.saveBill(F.scope, b, F.id || null); if (r.ok === false) { F.err = r.error; return redraw(true); } return back('bills', { msg: `Saved ${f.name}`, undo: r.undo }); }
      const b = sp.build(f, { b: D.book, scope: F.scope, id: F.id, today: today() }); if (b.error) { F.err = b.error; return redraw(true); }
      const kind = F.sec === 'debt' ? 'debts' : sp.kind; r = await eng.put(kind, F.scope, b.rec, F.id || null); if (r.ok === false) { F.err = r.error || 'Could not save'; return redraw(true); }
      return back(F.sec, { msg: `Saved ${b.label || b.rec.name}`, undo: r.undo });
    },
    fdel: async () => {
      const F = A.form; if (F.sec === 'goal') { const gs = await goalsOf(), prev = JSON.parse(JSON.stringify(gs)); await eng.settings({ goals: gs.filter((x) => x.id !== F.id) }); return back('goals', { msg: 'Goal deleted', undo: async () => { await eng.settings({ goals: prev }); } }); }
      const kind = F.sec === 'debt' ? 'debts' : app.specOf(F.sec).kind, r = await eng.remove(kind, F.scope, F.id); return back(F.sec, { msg: F.sec === 'recurring' ? 'Repeat deleted · what it already logged stays' : 'Deleted', undo: r.undo });
    },
    inc: async (id) => { const s = await sets(), b = D.book, a = scoped(b, 'accounts').find((x) => x.id === id); if (!a) return; const cur = (b.prefs.acct || {})[id], on = cur === undefined ? ['Checking', 'Savings', 'HYSA'].includes(a.type) : !!cur; return done(await patchSet({ acct: { ...(s.acct || {}), [id]: !on } }, on ? `${a.name} not counted` : `${a.name} counted`)); },
    pause: async (a) => { const [scope, id] = a.split('|'), rec = find(D.book, scope, 'recurring', id), r = await eng.put('recurring', scope, pauseSeries(rec), id); return done({ msg: rec.paused ? 'Repeat resumed' : 'Repeat paused', undo: r.undo }); },
    plan: (v) => { A.plan.strategy = v; return redraw(true); },
    ovtog: async (k) => { const s = await sets(), o = s.overview || {}; return done(await patchSet({ overview: { ...o, [k]: o[k] === false } }, 'Saved')); },
    gnew: async () => { A.form = { sec: 'goal', id: '', scope: 'personal', f: { name: '', target: '', due: '', saved: '' }, err: '' }; await show('form'); },
    goal: async (id) => { const g = (await goalsOf()).find((x) => x.id === id); A.form = { sec: 'goal', id, scope: 'personal', f: { name: g.name, target: String(g.target), due: g.due || '', saved: String(g.saved || '') }, err: '' }; await show('form'); },
    gadd: async (id) => { A.form = { sec: 'contrib', id, scope: 'personal', f: { amount: '', date: today() }, err: '' }; await show('form'); },
    ftog: (id) => { const S = app.foodState(), F = A.food = A.food || { limit: '', perDay: '', ids: null }, ids = (F.ids || S.ids).slice(); F.ids = ids.includes(id) ? ids.filter((x) => x !== id) : ids.concat(id); return redraw(true); },
    fdsave: async () => { const S = app.foodState(), F = A.food || {}, limit = n(F.perDay) > 0 ? limitFromPerDay(n(F.perDay), today()) : n(F.limit); if (!(limit > 0)) return done({ msg: 'Type a monthly limit or an amount per day', noUndo: true, error: true });
      const r = await patchSet({ food: { limit, cats: F.ids || S.ids } }, `Food limit ${fmt(limit)} a month`); eng.emit('budget.foodLimitChanged', { limit }); A.food = null; return done(r); },
    fdoff: async () => { const S = app.foodState(), r = await patchSet({ food: { limit: 0, cats: S.ids } }, 'Food limit removed'); A.food = null; return done(r); },
    rfound: async (merchant) => { const x = app.repeatsList().find((q) => q.merchant === merchant); if (!x) return; const t = scoped(D.book, 'transactions').find((q) => q.note === x.note), scope = t ? t._scope : 'personal';
      const s = newSeries({ amount: x.amount, type: 'expense', categoryId: t ? t.categoryId : '', who: t ? t.who : null, note: x.note }, { id: eng.ids(), freq: x.freq, startDate: x.nextDate, nextIndex: 0, now: eng.now() }); const r = await eng.put('recurring', scope, s, null); return done({ msg: `${x.note} now repeats`, undo: r.undo }); },
    rno: async (merchant) => { const s = await sets(); return done(await patchSet({ dismissed: [...(s.dismissed || []), merchant] }, 'Okay, not a repeat')); },
    taxc: (v) => { A.tax.country = v; return redraw(true); }, taxf: (v) => { A.tax.f.filing = v; return redraw(true); },
    taxload: (y) => { const r = scoped(D.book, 'taxReturns').find((x) => String(x.year) === y); if (r) { A.tax.f = Object.fromEntries(Object.entries(r).filter(([k]) => ['year', 'filing', 'wages', 'freelance', 'interest', 'dividends', 'gains', 'itemized', 'dependents', 'otherCredits', 'stateRate', 'withheld'].includes(k)).map(([k, v]) => [k, String(v)])); } return redraw(true); },
    taxsave: async () => { const f = readTaxForm({ ...A.tax.f, filing: A.tax.f.filing || 'Single' }, +today().slice(0, 4) - 1), r = await eng.put('taxReturns', 'personal', f, String(f.year)); return done({ msg: `Saved ${f.year}`, undo: r.undo }); },
    taxdel: async () => { const y = String(readTaxForm(A.tax.f, 0).year), r = await eng.remove('taxReturns', 'personal', y); return done({ msg: `Deleted ${y}`, undo: r.undo }); },
    why: (id) => { A.fresh['why' + id] = !A.fresh['why' + id]; return redraw(true); },
    unsettle: async (id) => { const r = await eng.unsettleTxn([id]); return done({ msg: r.msg, undo: r.undo }); },
    // receipt
    rcptagain: () => { A.rcpt = null; return redraw(true); },
    rcptok: async () => { const R = A.rcpt; if (!R || !R.txn) return; const t = { ...R.txn }, id = t.id; delete t.id; await eng.mk('personal', 'transactions', t, id); A.rcpt = null; await show('menu'); return done({ msg: 'Receipt added · waiting in New from bank or file', undo: async () => { await eng.del('personal', 'transactions', id); } }); },
    // bank
    bregion: (v) => { A.bank.region = v; return redraw(true); },
    bconn: async () => { const r = A.bank.region || ((A.bank.cfg && A.bank.cfg.regions[0]) || 'US'), p = providerFor(r); A.bank.msg = ''; if (!p) { A.bank.msg = 'That bank or country is not supported yet. Import a file from the bank instead.'; return redraw(true); } A.bank.consent = { provider: p, region: r }; return redraw(true); },
    bno: () => { A.bank.consent = null; return redraw(true); },
    bgo: async () => { const c = A.bank.consent; A.bank.msg = ''; const r = await services.bank.connect({ region: c.region, provider: c.provider }); A.bank.consent = null;
      if (!r.ok) { A.bank.msg = bad(r.error); return redraw(true); } A.bank.pick = { connectionId: r.connectionId, accounts: r.accounts, institution: r.institution, sel: r.accounts.map((a) => a.id) }; return redraw(true); },
    bsel: (id) => { const p = A.bank.pick; p.sel = p.sel.includes(id) ? p.sel.filter((x) => x !== id) : p.sel.concat(id); return redraw(true); },
    bsave: async () => { const p = A.bank.pick, r = await services.bank.pickAccounts(p.connectionId, p.sel, {}); if (!r.ok) { A.bank.msg = bad(r.error); return redraw(true); } A.bank.pick = null; A.bank.msg = 'Connected. Syncing will add new transactions to New from bank or file.'; await bankCfg(); return redraw(true); },
    bsync: async (id) => { const conn = (A.bank.cfg.connections || []).find((c) => c.id === id), all = scoped(D.book, 'transactions'); const r = await services.bank.sync(conn, { existing: all, accountMap: {} });
      if (!r.ok) { A.bank.msg = bad(r.error); return redraw(true); }
      const added = [], undo = []; for (const rec of r.add) { const nid = eng.ids(); await eng.mk('personal', 'transactions', { ...rec, createdAt: eng.now() }, nid); added.push(nid); }
      for (const u of r.update) { const sc = (all.find((t) => t.id === u.id) || {})._scope || 'personal'; await eng.store.update(eng.ref(sc, 'transactions', u.id), u.patch); }
      for (const id2 of r.remove) { const sc = (all.find((t) => t.id === id2) || {})._scope || 'personal'; undo.push(await eng.del(sc, 'transactions', id2)); }
      A.bank.msg = `${added.length} new waiting in New from bank or file.`; await bankCfg(); await reload(); await redraw(true); return done({ msg: `${added.length} new from your bank · waiting in New from bank or file`, undo: async () => { for (const i of added) await eng.del('personal', 'transactions', i); for (const u of undo) await u(); } }); },
    breauth: async (id) => { const conn = A.bank.cfg.connections.find((c) => c.id === id), r = await services.bank.reauth(conn); A.bank.msg = r.ok ? 'Signed in again.' : bad(r.error); await bankCfg(); return redraw(true); },
    bdis: async (id) => { const conn = A.bank.cfg.connections.find((c) => c.id === id), r = await services.bank.disconnect(conn, { deleteData: false }); A.bank.msg = r.ok ? 'Disconnected. Your transactions stay.' : bad(r.error); await bankCfg(); return redraw(true); },
    // recap and ask
    airecap: async () => { const r = await services.ai.recap(app.recapFacts(), fmt); A.ai.text = r.text; A.ai.note = r.note || (r.ai ? 'Written by AI from your numbers.' : ''); return redraw(true); },
    aiask: async () => { const r = await services.ai.ask(A.ai.q || '', app.recapFacts()); A.ai.askErr = ''; A.ai.ans = ''; if (r.ok) A.ai.ans = r.text + ' ' + r.note; else A.ai.askErr = bad(r.error); return redraw(true); },
  };
  async function bankCfg() { if (services) A.bank.cfg = await services.bank.config(); }
  // typed fields of these screens (data-bind): returns true when it handled one
  A_.bind = (b, t) => {
    if (b === 'plan.extra') { A.plan.extra = t.value; return 'change'; }
    if (b.startsWith('f.')) { if (A.form) A.form.f[b.slice(2)] = t.value; return true; }
    if (b === 'food.limit') { (A.food = A.food || {}).limit = t.value; return true; } if (b === 'food.perDay') { (A.food = A.food || {}).perDay = t.value; return true; }
    if (b.startsWith('tax.')) { A.tax.f[b.slice(4)] = t.value; return 'change'; }
    if (b === 'aiq') { A.ai.q = t.value; return true; }
    if (b === 'rcptfile' && t.files && t.files[0]) { const file = t.files[0]; A.rcpt = null; toB64(file).then((base64) => services.receipts.read({ type: file.type, size: file.size, base64 }, { currency: eng.currency })).then((r) => { A.rcpt = r; return show('sec'); }); return true; }
    return false;
  };
  A_.bankCfg = bankCfg;
  return A_;
}
