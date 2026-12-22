// Subscriptions: what was found, what you confirmed, totals, alerts, "did the cancel work?", cancel steps and letters, and asking for a lower bill.
// One set of views with two skins: the phone sheet (kit classes) and the laptop page (pages-a classes). Records: settings('budget').subs.
import { ic, esc, money, niceDate } from './html.js';
import * as S from '../../engines/budget/subscriptions.js';
import { cancelLetter, lowerBill, mailto, BILLS } from '../../engines/budget/subscriptions-text.js';
import { catLookup, scoped } from '../../engines/budget/month.js';
import { merchantOf } from '../../engines/budget/rules.js';

export async function fetchGuides() {
  const built = globalThis.__assets && globalThis.__assets['reference/cancel-guides.json'];
  const r = await fetch(built ? new URL(built, new URL('../../', import.meta.url)) : new URL('../../reference/cancel-guides.json', import.meta.url));
  return (await r.json()).entries.map((e) => ({ id: e.id, ...e.value }));
}
const copy = (x) => JSON.parse(JSON.stringify(x));

export function createSubs({ m, eng, D, done, redraw, show, app, call = null, loadGuides = fetchGuides }) {
  const U = (D.subs = D.subs || { view: 'list', id: '', by: 'cost', guides: null, kind: 'internet', bill: {}, form: {}, err: '', msg: '' });
  const $ = (v, o) => money(v, o, m.sym), today = () => m.today(), day = (d) => niceDate(d, today());
  const guides = () => U.guides || [];
  const rec = () => (D.set || {}).subs || {};
  const txns = () => scoped(D.book, 'transactions');
  const items = () => S.current(rec().items || [], { txns: txns(), guides: guides(), today: today() });
  const catName = () => { const cl = catLookup(D.book); return (s, id) => cl.name(s, id); };
  function found() {
    const dis = (D.set || {}).dismissed || [], have = (rec().items || []).flatMap((i) => [`${i.scope}:${i.key}`, `${i.scope}:${i.match}`]);
    return S.detect({ txns: txns(), recurring: scoped(D.book, 'recurring'), guides: guides(), today: today(), skip: have, catName: catName() })
      .filter((c) => !dis.includes(c.key) && !dis.includes(merchantOf(c.name)) && !dis.includes(`${c.scope}:${c.key}`));
  }
  // repeats the older finder sees and the list above does not: they keep their "make it repeat"
  const others = (f, l) => (app.repeatsList ? app.repeatsList() : []).filter((r) => !f.some((c) => c.match === r.merchant || merchantOf(c.name) === r.merchant) && !l.some((i) => i.match === r.merchant || merchantOf(i.name) === r.merchant));

  // ---------- saving: one write at a time, so two taps never lose each other ----------
  let queue = Promise.resolve();
  const store = async (list, dismissed) => {
    const cur = S.current(list, { txns: txns(), guides: guides(), today: today() });
    await eng.settings({ subs: { items: copy(list), notices: S.notices(cur, today()), saved: { year: today().slice(0, 4), ...S.savings(cur, today()) }, copied: true }, ...(dismissed ? { dismissed } : {}) });
    D.set = await eng.settings();
  };
  const write = (change, msg, dismiss = null, quiet = false) => (queue = queue.then(async () => {
    D.set = await eng.settings();
    const before = copy(rec().items || []), dis = ((D.set || {}).dismissed || []).slice(), next = change(copy(before));
    if (!next) return;
    await store(next, dismiss ? [...dis, dismiss] : null);
    await done({ msg, undo: async () => { await store(before, dismiss ? dis : null); } });
  }).catch((e) => { if (quiet) return null; console.error(e); return done({ msg: 'That did not save. Try again.', error: true, noUndo: true }); }));
  const set = (id, patch, msg) => write((l) => (l.some((i) => i.id === id) ? l.map((i) => (i.id === id ? { ...i, ...patch } : i)) : null), msg);

  // open: the steps list, and once, the old repeats that are subscriptions, copied (the repeats stay as they are)
  async function load() {
    if (!U.guides) { try { U.guides = await loadGuides(); } catch { U.guides = []; U.err = 'The cancel steps could not be loaded. They will be here when you are online.'; } }
    if (!D.book) D.book = await eng.book(); D.set = await eng.settings();
    if (rec().copied) return;
    const add = S.fromRepeats({ recurring: scoped(D.book, 'recurring'), guides: guides(), saved: rec().items || [], today: today(), catName: catName() });
    if (!add.length) return;
    const people = (m.people() || []).length || 2; await write((l) => [...l, ...add.map((i) => ({ ...i, people }))], `${add.length} copied from your repeats`, null, true);        // quiet: a view-only look writes nothing
  }
  // Budget opened: keep the dated notices for the phone current, quietly
  async function sync() {
    const s = await eng.settings(); if (!((s.subs || {}).items || []).length) return;
    if (!U.guides) U.guides = await loadGuides(); D.set = s; D.book = D.book || await eng.book();
    const n = S.notices(items(), today());
    if (JSON.stringify(n) !== JSON.stringify(rec().notices || [])) await store(rec().items, null);
  }

  // ---------- views ----------
  function view(K) {
    const list = items(), one = list.find((i) => i.id === U.id);
    if (U.view === 'add') return addView(K);
    if (U.view === 'lower') return lowerView(K);
    if (U.view === 'guide' && one) return guideView(K, one);
    if (U.view === 'one' && one) return oneView(K, one, list);
    return listView(K, list);
  }
  const every = (i) => S.CADENCE[i.cadence].label.toLowerCase();
  const people = (i) => { if (i.scope !== 'shared') return ''; const ps = m.people() || [], others = ps.filter((p) => !p.me), rest = others.length ? i.amount * (1 - i.share) / others.length : 0;
    return [`You ${$(i.amount * i.share)}`, ...others.map((p) => `${p.name} ${$(rest)}`)].join(', '); };
  const alertText = (a) => a.type === 'after' ? [`${a.item.name} charged after you cancelled`, `${$(a.amount)} on ${day(a.date)}`]
    : a.type === 'price' ? [`${a.item.name} price went up`, `${$(a.from)} to ${$(a.to)} from ${day(a.date)}`]
    : a.type === 'trial' ? [`${a.item.name} free trial ends ${day(a.date)}`, 'Cancel before then if you do not want to pay']
    : a.type === 'twice' ? [`You pay for ${a.list.length} ${a.label} services`, a.list.map((i) => i.name).join(', ')]
    : [`${a.item.name} renews ${day(a.date)}`, $(a.item.amount)];

  function listView(K, list) {
    const t = S.totals(list), f = found(), o = others(f, list), sv = S.savings(list, today()), al = S.alerts(list, today()).filter((a) => a.type !== 'renew');          // a renewal is already on its row (no fact twice)
    const head = t.count ? `You spend ${$(t.yearly, { round: 1 })} a year on ${t.count} subscription${t.count === 1 ? '' : 's'}` : 'No subscriptions confirmed yet';
    const share = t.count ? `${$(t.monthly)} a month${Math.abs(t.yearly - t.mineYearly) > 0.5 ? `, your share ${$(t.mineMonthly)}` : ''}` : '';
    let b = `<div data-subs="total">${K.total(head, share)}</div>`;
    const ask = list.filter((i) => S.cancelState(i, today()) === 'ask');
    if (ask.length) b += K.section('Did the cancel work?', ask.map((i) => K.row(i.name, `No charge seen since ${day(i.cancelledOn)}`, '', K.btn(`suworked|${i.id}`, 'It worked', 'pri', `${i.name} is cancelled`) + K.btn(`sustill|${i.id}`, 'Still charged', '', `${i.name} still charged`))).join(''));
    if (al.length) b += K.section('Look at these', al.map((a) => { const [h, s] = alertText(a); return K.row(h, s, '', '', a.item ? `suopen|${a.item.id}` : `suopen|${a.list[0].id}`); }).join(''));
    if (f.length) b += K.section(`Found (${f.length})`, f.map((c) => K.row(c.name, `${S.CADENCE[c.cadence].label}, next ${day(c.next)}${c.scope === 'shared' ? ', shared' : ''}. ${S.sureness(c.confidence)}${c.price ? `. Price went up from ${$(c.price.from)}` : ''}`, $(c.amount),
      K.btn(`suyes|${c.scope}:${c.key}`, 'Yes', 'pri', `${c.name} is a subscription`) + K.btn(`suno|${c.scope}:${c.key}`, 'No', '', `${c.name} is not a subscription`))).join(''));
    const rows = S.sortItems(list.filter((i) => i.status !== 'cancelled'), U.by);
    if (rows.length) b += K.section('Yours', K.pick('Sort', [['cost', 'By cost'], ['next', 'By next charge']], U.by, 'susort') + rows.map((i) => {
      const idle = S.unused(i, today()), sub = `${S.CADENCE[i.cadence].label}, ${i.status === 'cancelling' ? 'cancelling' : 'next ' + day(i.next)}${i.scope === 'shared' ? `, ${people(i)}` : ''}${idle ? '. Not used lately' : ''}`;
      return K.row(i.name, sub, $(i.amount), idle ? K.btn(`suguide|${i.id}`, 'Cancel it?', '', `Cancel ${i.name}?`) : '', `suopen|${i.id}`); }).join(''));
    const gone = list.filter((i) => i.status === 'cancelled');
    if (gone.length) b += K.section('Cancelled', (sv.count ? K.note(`Cancelled ${sv.count} this year, saving ${$(sv.yearly, { round: 1 })} a year`) : '') + gone.map((i) => K.row(i.name, `Cancelled ${day(i.cancelledOn)}`, '', '', `suopen|${i.id}`)).join(''));
    if (o.length) b += K.section('Other repeats', o.map((r) => K.row(r.note, `${r.freq}, ${r.count} times`, $(r.amount), K.btn(`rfound|${r.merchant}`, 'Make it repeat', '', `Make ${r.note} repeat`) + K.btn(`rno|${r.merchant}`, 'Not a repeat', '', `${r.note} is not a repeat`))).join(''));
    if (!list.length && !f.length) b += K.note('Add your spending, import a file or connect your bank and Budget finds them. You can also add one yourself.');
    if (U.err) b += K.note(U.err);
    return { t: 'Subscriptions', b, f: K.btn('suadd', 'Add one', 'pri') + K.btn('sulow', 'Lower a bill', '') + (call ? K.btn('suphone', 'Alerts on this phone', '') : '') + (U.msg ? K.note(U.msg) : '') };
  }
  function oneView(K, i, list) {
    const st = S.cancelState(i, today()), dup = S.duplicates(list).find((d) => d.list.some((x) => x.id === i.id)), price = i.price;
    const reps = scoped(D.book, 'recurring').filter((r) => !r.paused && S.keyOf(r.note, guides()) === i.match && r._scope === i.scope);
    const made = app.repeatsList ? app.repeatsList().find((r) => r.merchant === i.match) : null;
    let b = K.total(`${$(i.amount)} ${every(i)}`, `${i.status === 'cancelled' ? `Cancelled ${day(i.cancelledOn)}` : `Next ${day(i.next)}`}. ${$(i.yearly)} a year`);
    if (st === 'charged') b += K.note(`It charged again on ${day(i.after.date)} after you cancelled.`);
    if (st === 'wait') b += K.note(`On ${day(i.checkOn)} Budget asks whether the cancel worked.`);
    if (price) b += K.note(`Price went up from ${$(price.from)} to ${$(price.to)} on ${day(price.date)}.`);
    if (dup) b += K.note(`You pay for ${dup.list.length} ${dup.label} services: ${dup.list.map((x) => x.name).join(', ')}.`);
    if (i.scope === 'shared') b += K.row('Each share', people(i), '');
    b += K.row('Charges seen', i.last ? `Last on ${day(i.last)}` : 'None yet', String(i.count));
    b += K.field('trial', 'Free trial ends', U.form.trial != null ? U.form.trial : i.trialEnds || '', 'date');
    if (i.scope === 'shared') b += K.field('pct', 'Your share, in %', U.form.pct != null ? U.form.pct : String(Math.round(i.share * 100)), 'decimal');
    b += `<div class="${K.acts}">${K.btn(`susave|${i.id}`, 'Save', '')}${i.status === 'active' ? K.btn(`suused|${i.id}`, i.used === today() ? 'Marked as used' : 'I use it', '') : ''}${i.status === 'cancelled' ? K.btn(`sustart|${i.id}`, 'I pay for it again', '') : ''}${made ? K.btn(`rfound|${made.merchant}`, 'Make it repeat', '', `Make ${i.name} repeat`) : ''}${i.status !== 'active' ? reps.map((r) => K.btn(`pause|${r._scope}|${r.id}`, 'Stop logging the repeat', '')).join('') : ''}${K.btn(`sudel|${i.id}`, 'Not a subscription', '')}</div>`;
    return { t: i.name, b, f: (i.status !== 'cancelled' ? K.btn(`suguide|${i.id}`, 'Cancel it', 'pri') : '') + K.btn('suback', 'All subscriptions', '') };
  }
  function guideView(K, i) {
    const g = S.matchGuide(i.name, guides()), letter = cancelLetter({ name: i.name, today: today(), amount: $(i.amount) });
    const steps = g ? g.steps : ['Look in the app or website for Account, then Subscription or Billing.', 'If it was bought through Apple or Google, cancel it in that store.', 'If there is no button, send the letter below.', 'Keep the confirmation.'];
    let b = `<ol class="${K.ol}">${steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>`;
    if (g) b += `<div class="${K.acts}">${K.link(g.url, `Open ${g.name}`)}</div>` + K.note('We wrote these steps and have not checked them against the site. Menus change.');
    b += K.section('Or write to them', `<p class="${K.pre}">${esc(letter.body)}</p><div class="${K.acts}">${K.link(mailto(letter), 'Email')}${K.btn(`sucopy|letter`, 'Copy letter', '')}</div>`);
    if (U.msg) b += K.note(U.msg);
    return { t: `Cancel ${i.name}`, b, f: K.btn(`sucancelled|${i.id}`, 'I cancelled it', 'pri') + K.btn(`suopen|${i.id}`, 'Back', '') };
  }
  const bill = () => lowerBill(U.kind, U.bill);
  function scriptPart(K) {
    const x = bill();
    return K.section('What to say', `<ol class="${K.ol}">${x.script.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>`) + `<div class="${K.acts}">${K.btn('sucopy|script', 'Copy script', '')}${K.btn('sucopy|email', 'Copy email', '')}${K.link(mailto(x.email), 'Email')}</div>`;
  }
  function lowerView(K) {
    let b = K.pick('Kind of bill', Object.entries(BILLS).map(([k, v]) => [k, v.label]), U.kind, 'sukind') + K.field('provider', 'Company', U.bill.provider || '') + K.field('price', 'What you pay', U.bill.price || '') + K.field('other', 'A price you found elsewhere', U.bill.other || '');
    b += `<div data-subs="script">${scriptPart(K)}</div>` + K.note('A company can say no. Budget does not contact anyone for you.') + (U.msg ? K.note(U.msg) : '');
    return { t: 'Lower a bill', b, f: K.btn('suback', 'All subscriptions', '') };
  }
  function addView(K) {
    const d = U.form;
    let b = (U.err ? `<p class="${K.err}" role="alert">${esc(U.err)}</p>` : '') + K.field('name', 'Name', d.name || '') + K.field('amount', 'Price', d.amount || '', 'decimal') + K.pick('How often', Object.entries(S.CADENCE).map(([k, v]) => [k, v.label]), d.cadence || 'monthly', 'sucad') + K.field('next', 'Next charge', d.next || '', 'date') + K.field('trial', 'Free trial ends', d.trial || '', 'date');
    b += K.pick('Whose', [['personal', 'Mine'], ['shared', 'Shared']], d.scope || 'personal', 'suwho');
    return { t: 'Add a subscription', b, f: K.btn('sunew', 'Save', 'pri') + K.btn('suback', 'Cancel', '') };
  }

  // ---------- actions ----------
  const go = (v, id = U.id) => { U.view = v; U.id = id; U.err = ''; U.msg = ''; U.form = v === 'add' ? { cadence: 'monthly', scope: 'personal' } : {}; return redraw(); };
  const item = (id) => items().find((i) => i.id === id);
  const num = (v) => parseFloat(String(v == null ? '' : v).replace(/[^0-9.]/g, ''));
  const acts = {
    subs: () => { U.view = 'list'; U.msg = ''; return show('subs'); },
    suopen: (id) => go('one', id), suguide: (id) => go('guide', id), sulow: () => go('lower'), suadd: () => go('add'), suback: () => go('list', ''),
    susort: (by) => { U.by = by; return redraw(); }, sukind: (k) => { U.kind = k; U.msg = ''; return redraw(); }, sucad: (k) => { U.form.cadence = k; return redraw(); }, suwho: (k) => { U.form.scope = k; return redraw(); },
    suyes: (key) => { const c = found().find((x) => `${x.scope}:${x.key}` === key); if (!c) return null; const id = eng.ids();
      return write((l) => (l.some((i) => i.scope === c.scope && i.key === c.key) ? null : [...l, { ...S.toItem(c, today(), id), people: (m.people() || []).length || 2 }]), `${c.name} added`); },
    suno: (key) => { const c = found().find((x) => `${x.scope}:${x.key}` === key); return c ? write((l) => l, `${c.name} left out`, key) : null; },
    suused: (id) => (item(id) && item(id).used !== today() ? set(id, { used: today() }, 'Marked as used') : null),
    sucancelled: (id) => { const i = item(id); if (!i) return null; U.view = 'one'; const next = i.next && i.next > today() ? i.next : S.nextFrom(i.next || today(), i.cadence, S.step(today(), 'weekly'));
      return set(id, { status: 'cancelling', cancelledOn: today(), checkOn: next, next }, `${i.name}: we will ask on ${day(next)}`); },
    suworked: (id) => set(id, { status: 'cancelled' }, 'Cancelled'),
    sustill: async (id) => { const i = item(id); if (!i) return; const next = S.step(i.checkOn || today(), i.cadence); await set(id, { cancelledOn: today(), checkOn: next, next }, 'Try the steps again'); U.view = 'guide'; U.id = id; if (show) await show('subs'); return redraw(); },
    sustart: (id) => set(id, { status: 'active', cancelledOn: null, checkOn: null }, 'Back on the list'),
    sudel: (id) => { const i = item(id); if (!i) return null; U.view = 'list'; U.id = ''; return write((l) => l.filter((x) => x.id !== id), `${i.name} removed`, `${i.scope}:${i.key}`); },
    susave: (id) => { const i = item(id); if (!i) return null; const patch = {}; if (U.form.trial != null) patch.trialEnds = U.form.trial || null; const p = num(U.form.pct); if (U.form.pct != null && p >= 0 && p <= 100) patch.share = p / 100;
      U.form = {}; return Object.keys(patch).length ? set(id, patch, 'Saved') : null; },
    sunew: () => { const d = U.form, name = String(d.name || '').trim(), amount = num(d.amount), cadence = d.cadence || 'monthly';
      if (!name || !(amount > 0)) { U.err = 'Give it a name and a price.'; return redraw(); }
      const key = S.keyOf(name, guides()) || name.toLowerCase(), g = S.matchGuide(name, guides()), next = d.next || S.step(today(), cadence), id = eng.ids();
      U.view = 'list'; U.form = {};
      return write((l) => (l.some((i) => i.key === key && i.scope === (d.scope || 'personal') && i.amount === amount) ? null : [...l, { id, key, match: key, scope: d.scope || 'personal', name, group: g ? g.group : '', amount, cadence, next, asOf: today(), status: 'active', confirmedOn: today(), trialEnds: d.trial || null, people: (m.people() || []).length || 2 }]), `${name} added`); },
    sucopy: async (what) => { const i = item(U.id), x = what === 'letter' && i ? cancelLetter({ name: i.name, today: today(), amount: $(i.amount) }).body : what === 'script' ? bill().script.join('\n') : bill().email.body;
      try { await navigator.clipboard.writeText(x); U.msg = 'Copied.'; } catch { U.msg = 'Copying is blocked here. Select the text instead.'; } return redraw(); },
    suphone: async () => { const { turnOnPhone } = await import('../notify/device.js'), r = await turnOnPhone(call, 'budget'); U.msg = r.ok ? 'This phone will get alerts.' : r.message; return redraw(); },
  };
  // typing: kept in the draft; only the bill script redraws as you type
  const bind = (name, el) => { if (!name.startsWith('sub.')) return null; const k = name.slice(4); if (U.view !== 'lower') { U.form[k] = el.value; return 'change-free'; }
    U.bill[k] = el.value; const box = el.closest && el.closest('[role=dialog]'), part = box && box.querySelector('[data-subs="script"]'); if (part) part.innerHTML = scriptPart(sheetKit);     // the sheet keeps the field; only the words change
    return 'change-free'; };

  // ---------- the phone sheet ----------
  const sheetKit = {
    acts: 'wrow2', ol: 'slist', pre: 't-subhead', err: 'ferr',
    total: (h, s) => `<div class="frow"><p class="t-title2">${esc(h)}</p>${s ? `<p class="wsub">${esc(s)}</p>` : ''}</div>`,
    section: (h, b) => `<div class="frow"><span class="lab">${esc(h)}</span><div class="slist">${b}</div></div>`,
    note: (s) => `<p class="wsub" role="status">${esc(s)}</p>`,
    row: (t, sub, v, extra = '', open = '') => { const inner = `<span class="t"><span>${esc(t)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${v ? `<span class="v">${esc(v)}</span>` : ''}`; return `<div class="wl">${open ? `<button type="button" class="rowbtn flex1 wl" data-act="b.${esc(open)}">${inner}</button>` : inner}${extra}</div>`; },
    btn: (act, label, kind, aria) => `<button type="button" class="btn btn--s ${kind === 'pri' ? 'btn--primary' : 'btn--secondary'}" data-act="b.${esc(act)}"${aria ? ` aria-label="${esc(aria)}"` : ''}>${esc(label)}</button>`,
    link: (url, label) => `<a class="btn btn--s btn--secondary" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`,
    pick: (label, opts, cur, act) => `<div class="chips chips--scroll" role="group" aria-label="${esc(label)}">${opts.map(([k, l]) => `<button type="button" class="chip" aria-pressed="${k === cur}" data-act="b.${act}|${k}">${esc(l)}</button>`).join('')}</div>`,
    field: (k, label, val, type = 'text') => `<div class="field"><label class="field-label" for="sub-${k}">${esc(label)}</label><div class="input-wrap"><input class="input" id="sub-${k}" data-bind="sub.${k}" ${type === 'date' ? 'type="date"' : `inputmode="${type}" autocomplete="off"`} value="${esc(val)}"></div></div>`,
  };
  return { sheets: { subs: () => view(sheetKit) }, acts, bind, load, sync, view, U, items };
}
// the laptop page's skin of the same views
export const pageKit = {
  acts: 'acts', ol: 'steps', pre: 'sub', err: 'sub',
  total: (h, s) => `<div class="hero"><h2 class="hh">${esc(h)}</h2>${s ? `<span class="sub">${esc(s)}</span>` : ''}</div>`,
  section: (h, b) => `<div class="blk"><h2 class="hh">${esc(h)}</h2>${b}</div>`,
  note: (s) => `<p class="sub" role="status">${esc(s)}</p>`,
  row: (t, sub, v, extra = '', open = '') => { const inner = `<span class="tx"><b>${esc(t)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</span>`; return `<div class="rw">${open ? `<button type="button" class="open" data-act="b.${esc(open)}">${inner}</button>` : inner}${v ? `<span class="amt">${esc(v)}</span>` : ''}${extra}</div>`; },
  btn: (act, label, kind, aria) => `<button type="button" class="btn btn--s ${kind === 'pri' ? 'btn--primary' : 'btn--neutral'}" data-act="b.${esc(act)}"${aria ? ` aria-label="${esc(aria)}"` : ''}>${esc(label)}</button>`,
  link: (url, label) => `<a class="btn btn--s btn--neutral" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`,
  pick: (label, opts, cur, act) => `<div class="seg" role="radiogroup" aria-label="${esc(label)}">${opts.map(([k, l]) => `<button type="button" role="radio" aria-checked="${k === cur}" data-act="b.${act}|${k}">${esc(l)}</button>`).join('')}</div>`,
  field: (k, label, val, type = 'text') => `<label class="acts"><span class="sub">${esc(label)}</span><input class="input" data-bind="lp.sub.${k}" ${type === 'date' ? 'type="date"' : `inputmode="${type}"`} value="${esc(val)}"></label>`,
};
