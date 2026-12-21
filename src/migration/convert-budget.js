'use strict';
// Budget: budget-profiles/{P}/data/{key} (personal, per profile) and budget-shared/{key} (both), { json: "[...]" } each (DATA-MODEL 1.2)
// -> the new Budget kinds (engines/budget/engine.js KINDS), U for personal, H (owner null) for shared. The record keeps the old item's
// fields, as the new engine stores them (engine.js toRec): `id` becomes the document id, `createdAt` (the old item's time) becomes
// `madeAt`, `who` (a profile NAME in the old app) becomes the person's uid. Categories and income categories share `budgetCategories`
// (`kind: 'expense' | 'income'`); `income` -> `incomeSources`; personal `prefs` -> U settings/budget. Nothing is dropped or merged.
const { payload, derivedId } = require('./util');

const LISTS = { transactions: 'transactions', categories: 'budgetCategories', incomeCats: 'budgetCategories', bills: 'bills', recurring: 'recurring',
  debts: 'debts', accounts: 'accounts', investments: 'investments', income: 'incomeSources', taxReturns: 'taxReturns' };
const MONEY = { transactions: 'amount', bills: 'amount', recurring: 'amount', debts: 'balance', accounts: 'balance', investments: 'value', income: 'amount' };

// every old budget document of this export, as [{ scope, profile, key, path, list }]
function budgetDocs(docs) {
  const out = [];
  for (const p of Object.keys(docs)) {
    let m = /^budget-profiles\/([^/]+)\/data\/([A-Za-z]+)$/.exec(p), scope = 'personal', profile = null, key;
    if (m) { profile = m[1]; key = m[2]; } else if ((m = /^budget-shared\/([A-Za-z]+)$/.exec(p))) { scope = 'shared'; key = m[1]; } else continue;
    if (!LISTS[key] && key !== 'prefs') continue;
    out.push({ scope, profile, key, path: p, list: payload(docs[p]) });
  }
  return out;
}

function convertBudget(docs, ctx, s) {
  const H = 'households/' + ctx.hid, taken = {};
  for (const d of budgetDocs(docs)) {
    const uid = d.scope === 'personal' ? ctx.uidOf(d.profile) : null;
    if (d.scope === 'personal' && !uid) { s.report('unknownProfile'); continue; }
    const base = d.scope === 'personal' ? 'users/' + uid : H, owner = d.scope === 'personal' ? uid : null, by = uid || ctx.pivot;
    if (d.key === 'prefs') {
      if (d.scope === 'personal' && d.list && typeof d.list === 'object' && !Array.isArray(d.list)) s.put(base + '/settings/budget', owner, by, { acct: d.list.acct || {}, hide: d.list.hide || {} }, d.path);
      continue;
    }
    if (!Array.isArray(d.list)) { if (d.list != null) s.report('budgetDocNotAList'); continue; }
    const kind = LISTS[d.key];
    d.list.forEach((item, i) => {
      if (!item || typeof item !== 'object') { s.report('budgetItemNotAnObject'); return; }
      let id = typeof item.id === 'string' && /^[^/]{1,200}$/.test(item.id) ? item.id : derivedId(d.path, i);
      const col = base + '/' + kind; taken[col] = taken[col] || new Set();
      if (taken[col].has(id)) { s.report('budgetIdTwice'); id = derivedId(d.path, i); }        // e.g. an income category with an expense category's id
      taken[col].add(id);
      const body = Object.assign({}, item); delete body.id;
      if ('createdAt' in body) { body.madeAt = body.createdAt; delete body.createdAt; }
      if (d.key === 'categories') body.kind = 'expense';
      if (d.key === 'incomeCats') body.kind = 'income';
      if (body.who != null && body.who !== '') {
        const w = ctx.uidOf(body.who) || ctx.personOf(body.who);
        if (w) body.who = w; else { s.report('budgetUnknownWho'); body.who = null; }
      }
      s.put(col + '/' + id, owner, by, body, d.path + '#' + (item.id || i), typeof item.date === 'string' ? item.date + 'T00:00:00.000Z' : undefined);
    });
  }
}

// Old-side numbers for the verify step, from the old documents (not from the converter): counts per list and scope, and money totals
// (Σ amount per scope and person per month for transactions; Σ of the money field for the other lists). Compared, never printed.
function budgetOld(docs, ctx) {
  const counts = {}, money = {};
  for (const d of budgetDocs(docs)) {
    if (d.key === 'prefs' || !Array.isArray(d.list)) continue;
    const who = d.scope === 'personal' ? ctx.uidOf(d.profile) : 'household'; if (!who) continue;
    const kind = LISTS[d.key] + (d.key === 'incomeCats' ? ':income' : d.key === 'categories' ? ':expense' : '');
    counts[kind + '|' + who] = (counts[kind + '|' + who] || 0) + d.list.filter((x) => x && typeof x === 'object').length;
    const f = MONEY[d.key]; if (!f) continue;
    for (const x of d.list) { if (!x || typeof x !== 'object') continue; const k = LISTS[d.key] + '|' + who + (d.key === 'transactions' ? '|' + String(x.date || '').slice(0, 7) + '|' + (x.type || '') : ''); money[k] = (money[k] || 0) + Math.round((Number(x[f]) || 0) * 100); }
  }
  return { counts, money };
}
// The same numbers from the new records ({ path: data }).
function budgetNew(out) {
  const counts = {}, money = {}, field = { transactions: 'amount', bills: 'amount', recurring: 'amount', debts: 'balance', accounts: 'balance', investments: 'value', incomeSources: 'amount' };
  for (const p of Object.keys(out)) {
    const m = /^(users|households)\/([^/]+)\/([^/]+)\/[^/]+$/.exec(p); if (!m || !Object.values(LISTS).includes(m[3])) continue;
    const who = m[1] === 'households' ? 'household' : m[2], x = out[p], kind = m[3] + (m[3] === 'budgetCategories' ? ':' + (x.kind === 'income' ? 'income' : 'expense') : '');
    counts[kind + '|' + who] = (counts[kind + '|' + who] || 0) + 1;
    const f = field[m[3]]; if (!f) continue;
    const k = m[3] + '|' + who + (m[3] === 'transactions' ? '|' + String(x.date || '').slice(0, 7) + '|' + (x.type || '') : ''); money[k] = (money[k] || 0) + Math.round((Number(x[f]) || 0) * 100);
  }
  return { counts, money };
}
module.exports = { convertBudget, budgetOld, budgetNew, budgetDocs, LISTS };
