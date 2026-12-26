// The sheets. tx / month / needs are the mockup's (design/widgets/budget.html APP.sheets); menu, review, import, autos, services are added
// (every live control keeps a home; these hold what the mockup left to "the Budget app"). Each returns {t, sub, b, f}.
import { ic, esc, btn, seg, chips, bar, money, dayName, niceDate } from './html.js';
import { catMeter, projLine, sharedHead, sharedRow, billRow, fx } from './views.js';
import { CURRENCIES } from '../../engines/budget/core.js';
import { dateKey } from '../../engines/time/civil.js';

// by percent: two people type only their own part, the other covers the rest; more people each get a field and a running total
// the running total under the percent fields (also redrawn on every keystroke by widget.js)
export function pctTotalText(m, d) {
  const ppl = m.people(), two = ppl.length === 2, typed = (u) => parseFloat(String((d.pct || {})[u] || '').replace(/[^0-9.]/g, '')) || 0;
  if (two) { const mine = (d.pct || {})[m.me]; return `${m.others()[0].name} covers the rest${mine !== undefined && mine !== '' ? ': ' + Math.max(0, Math.round((100 - typed(m.me)) * 100) / 100) + '%' : ''}.`; }
  const total = Math.round(ppl.reduce((s, p) => s + typed(p.uid), 0) * 100) / 100; return `${total}% of 100%. The parts must add up to 100%.`;
}
function pctFields(m, d, ppl, others, two, D) {
  const f = (p, lab) => `<div class="field"><label class="field-label" for="tx-pct-${esc(p.uid)}">${esc(lab)}</label><div class="input-wrap"><input class="input" id="tx-pct-${esc(p.uid)}" inputmode="decimal" autocomplete="off" placeholder="0" data-bind="pct.${esc(p.uid)}" value="${esc((d.pct || {})[p.uid] || '')}"><span class="affix">%</span></div></div>`;
  const body = (two ? f(ppl.find((p) => p.me), 'Your share') : ppl.map((p) => f(p, p.me ? 'Your share' : p.name + "'s share")).join('')) + `<p class="field-help" style="color:var(--color-ink-2)" data-pct-total role="status">${esc(pctTotalText(m, d))}</p>`
    + (D.err && D.errField === 'pct' ? `<p class="ferr" role="alert" data-pct-err>${ic('info', 'icon--s')}${esc(D.err)}</p>` : '');
  return body + `<div class="frow"><button type="button" class="chip" aria-pressed="${!!d.usual}" data-act="b.d|usual|${d.usual ? 0 : 1}">Use this split for ${esc(d.cat || 'this category')} from now on</button></div>`;
}
// a receipt on a saved transaction: only when the file store is there and the switch in Connections is on
function receiptRow(m, D, d) {
  const at = (D.toggles || []).find((x) => x.id === 'attach'); if (!at || !at.on) return '';
  const kb = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
  return `<div class="frow"><span class="lab">Receipt</span>` + (d.receipt ? `<div class="wl"><span class="t">Receipt attached<small>${esc(String(d.receipt.mime || '').replace('image/', '').replace('application/', '').toUpperCase())} · ${kb(d.receipt.size || 0)}</small></span>${btn('rview', 'View', 'btn--secondary', 'paperclip', 'View the receipt')}${btn(d.dropAsk ? 'rdrop|go' : 'rdrop', d.dropAsk ? 'Remove for good' : 'Remove', d.dropAsk ? 'btn--danger' : 'btn--plain', null, 'Remove the receipt')}</div>`
    : `<div class="field"><label class="field-label" for="tx-receipt">Photo or PDF of the receipt</label><input class="input" id="tx-receipt" type="file" accept="image/*,application/pdf" data-bind="rattach"></div>`) + '</div>';
}
// "Paid in": the household currency unless the person picks another; then the rate, remembered per currency
function paidIn(m, D, d) {
  const home = m.engine.currency, cur = d.cur || home, common = [...new Set([home, 'USD', 'EUR', 'GBP', cur, ...Object.keys((D.set || {}).rates || {})])];
  return `<div class="frow"><span class="lab">Paid in</span>${d.other ? `<select class="input" id="tx-cur" aria-label="Currency" data-bind="cur">${CURRENCIES.map(([c, nm]) => `<option value="${c}"${c === cur ? ' selected' : ''}>${c} · ${esc(nm)}</option>`).join('')}</select>` : chips('Paid in', [...common.map((c) => [c]), ['more', 'Other']], cur, 'd|cur')}` +
    (cur !== home ? `<div class="field"><label class="field-label" for="tx-rate">1 ${esc(cur)} in ${esc(home)}</label><div class="input-wrap"><input class="input" id="tx-rate" inputmode="decimal" autocomplete="off" data-bind="rate" value="${esc(d.rate)}"></div></div>` : '') + '</div>';
}
// rating gap 2: one amount across categories. Each part is a category and an amount; what is left to place is said live (widget.js partInput)
export const partsLeft = (m, d) => { const amt = parseFloat(String(d.amt || '').replace(/[^0-9.,-]/g, '').replace(',', '.')) || 0, put = (d.parts || []).reduce((s, p) => s + (parseFloat(String(p.amt || '').replace(',', '.')) || 0), 0), left = Math.round((amt - put) * 100) / 100;
  return Math.abs(left) < 0.005 ? 'Every part placed' : left > 0 ? fx(m)(left) + ' left to place' : fx(m)(-left) + ' too much'; };
// rating gap 8: comments on a shared transaction, oldest first; anyone who can change it can add one (Undo in the toast)
function commentsRow(m, d) {
  const list = (d.comments || []).map((c) => `<div class="wl"><span class="t">${esc(c.text)}<small>${esc(c.by === m.me ? 'You' : m.nameOf(c.by) || 'Someone')} · ${esc(niceDate(dateKey(c.at), m.today()))}</small></span></div>`).join('');
  const R = d.reactions || {}, cnt = (k) => Object.values(R).filter((x) => x === k).length, mine = R[m.me];
  const reacts = `<div class="chips" role="group" aria-label="Reactions">${[['ok', 'check', 'Looks right'], ['thanks', 'heart', 'Thanks'], ['ask', 'circle-help', 'Question']].map(([k, i, l]) => `<button type="button" class="chip" data-act="b.react|${k}" aria-pressed="${mine === k}">${ic(i, 'icon--s')}${l}${cnt(k) ? ' · ' + cnt(k) : ''}</button>`).join('')}</div>`;
  return `<div class="frow"><span class="lab">Comments</span>${reacts}${list ? `<div class="slist">${list}</div>` : ''}<div class="wrow2"><input class="input" id="tx-cmt" autocomplete="off" maxlength="280" aria-label="A comment" placeholder="Add a comment" data-bind="cmt" value="${esc(d.cmt || '')}">${btn('cmt', 'Add', 'btn--secondary', 'message-square')}</div></div>`;
}
function splitRows(m, d) {
  const names = m.state.v.catNames, rows = (d.parts || []).map((p, i) => `<div class="b-part"><label class="sr-only" for="tx-pc-${i}">Category ${i + 1}</label><select class="input" id="tx-pc-${i}" data-bind="part.${i}.cat">${['', ...names].map((c) => `<option value="${esc(c)}"${c === p.cat ? ' selected' : ''}>${c ? esc(c) : 'Pick a category'}</option>`).join('')}</select><div class="input-wrap"><input class="input" id="tx-pa-${i}" inputmode="decimal" autocomplete="off" aria-label="Amount for part ${i + 1}" placeholder="0" data-bind="part.${i}.amt" value="${esc(p.amt || '')}"><span class="affix">${esc(m.sym)}</span></div>${(d.parts || []).length > 2 ? `<button type="button" class="icon-btn" data-act="b.part|del~${i}" aria-label="Remove part ${i + 1}">${ic('x')}</button>` : ''}</div>`).join('');
  return `<div class="frow"><span class="lab">Categories</span><div class="b-parts">${rows}</div><p class="b-left" data-parts-left aria-live="polite">${esc(partsLeft(m, d))}</p><div class="wrow2">${btn('part|add', 'Add a part', 'btn--secondary', 'plus')}${btn('part|off', 'One category', 'btn--plain', 'x')}</div></div>`;
}
export function tx(m, D) {
  const d = D.tx, edit = !!d.id, inc = d.inc, v = m.state.v, ppl = m.people(), others = m.others(), two = ppl.length === 2;
  const amt = d.amt ? (String(d.amt).charAt(0) === m.sym ? d.amt : m.sym + d.amt) : '';
  const b = (edit ? '' : seg('Kind', [['0', 'Spending'], ['1', 'Income']], inc ? '1' : '0', 'd|inc', 'seg--block')) +
    `<label class="amt-wrap"><span class="lbl">${inc ? 'Amount received' : 'Amount spent'}</span><span class="amt-big"><input class="input" id="tx-amt" inputmode="decimal" autocomplete="off" aria-label="Amount" placeholder="${esc(m.sym)}0" data-bind="amt" value="${esc(amt)}"${edit ? '' : ' autofocus'}></span></label>` +
    (D.err && D.errField !== 'pct' ? `<p class="ferr" role="alert">${ic('info', 'icon--s')}${esc(D.err)}</p>` : '') +
    paidIn(m, D, d) +
    `<div class="field"><label class="field-label" for="tx-n">${inc ? 'From' : 'What for'} <span class="ink-3">(optional)</span></label><input class="input" id="tx-n" autocomplete="off" placeholder="${inc ? 'Salary' : 'Lunch'}" data-bind="n" value="${esc(d.n)}"></div>` +
    (inc ? '' : (d.splitCats ? splitRows(m, d) : (v.catNames.length ? `<div class="frow"><span class="lab">Category</span>${chips('Category', v.catNames.map((c) => [c]), d.cat, 'd|cat')}${btn('part|on', 'Split across categories', 'btn--plain b-splitcat', 'layers')}</div>`
      : `<div class="frow"><span class="lab">Category</span><p class="wsub">No categories yet.</p>${btn('addcat', 'Add a category', 'btn--neutral', 'plus')}</div>`)) +
      `<div class="frow"><span class="lab">Whose</span>${seg('Whose', [['0', 'Mine'], ['1', 'Shared with ' + (two ? esc(others[0].name) : 'the group')]], d.shared ? '1' : '0', 'd|shared', 'seg--block')}</div>` +
      (d.shared ? `<div class="frow"><span class="lab">Paid by</span>${ppl.length > 3 ? chips('Paid by', ppl.map((p) => [p.uid, p.name]), d.payer, 'd|payer') : seg('Paid by', ppl.map((p) => [p.uid, esc(p.name)]), d.payer, 'd|payer', 'seg--block')}</div><div class="frow"><span class="lab">Split</span>${seg('Split', [['half', two ? '50 / 50' : 'Equal'], ['exact', 'Exact amounts'], ['percent', 'By percent']], d.split, 'd|split', 'seg--block')}` +
        (d.split === 'exact' ? (two ? `<div class="field"><label class="field-label" for="tx-share-${esc(m.me)}">Your share</label><div class="input-wrap"><input class="input" id="tx-share-${esc(m.me)}" inputmode="decimal" autocomplete="off" placeholder="0" data-bind="share.${esc(m.me)}" value="${esc(d.shares[m.me] || '')}"><span class="affix">${esc(m.sym)}</span></div><p class="field-help" style="color:var(--color-ink-2)">${esc(others[0].name)} covers the rest.</p></div>`
          : ppl.map((p) => `<div class="field"><label class="field-label" for="tx-share-${esc(p.uid)}">${esc(p.me ? 'Your share' : p.name + "'s share")}</label><div class="input-wrap"><input class="input" id="tx-share-${esc(p.uid)}" inputmode="decimal" autocomplete="off" placeholder="0" data-bind="share.${esc(p.uid)}" value="${esc(d.shares[p.uid] || '')}"><span class="affix">${esc(m.sym)}</span></div></div>`).join('') + '<p class="field-help" style="color:var(--color-ink-2)">The shares must add up to the amount.</p>') : '') + (d.split === 'percent' ? pctFields(m, d, ppl, others, two, D) : '') + '</div>' : '')) +
    `<div class="frow"><span class="lab">Date</span>${seg('Date', [['Today'], ['Yesterday'], ['Other', 'Pick a date']], /^(Today|Yesterday)$/.test(d.date) ? d.date : 'Other', 'd|date', 'seg--block')}${d.date !== 'Today' && d.date !== 'Yesterday' ? `<input class="input" type="date" aria-label="Date" data-bind="dateOther" value="${esc(d.dateOther || m.today())}">` : ''}</div>` +
    (edit ? '' : `<div class="frow"><span class="lab">Repeat</span>${chips('Repeat', [['Never'], ['Weekly'], ['Every 2 weeks'], ['Monthly'], ['Every year']], d.rep, 'd|rep')}${d.rep !== 'Never' ? `<div class="field"><label class="field-label" for="tx-until">Until <span class="ink-3">(optional)</span></label><input class="input" id="tx-until" type="date" data-bind="until" value="${esc(d.until || '')}"></div>` : ''}</div>`) +
    (edit ? receiptRow(m, D, d) : '') + (edit && d.shared ? commentsRow(m, d) : '') +
    (edit ? `<div class="wrow2">${btn('again|' + d.scope + '|' + esc(d.id), 'Add again today', 'btn--secondary', 'repeat')}<button type="button" class="btn btn--s btn--danger" data-act="b.del|${d.scope}|${esc(d.id)}">${ic('trash-2', 'icon--s')}Delete</button></div>` : '');
  return { t: edit ? 'Edit ' + (d.n || d.cat || 'transaction') : inc ? 'Add income' : 'Add spending', sub: edit ? '' : 'Saved to this month', b, f: `<button type="button" class="btn btn--primary" data-act="b.save">${ic('check', 'icon--s')}${edit ? 'Save changes' : 'Save'}</button>` };
}
// the category rows are the budgeted categories; what is left of "Spent" (your part of shared spending, categories without a budget) is said here, so the rows plus this line add up
const other = (m, f) => { const rest = Math.round((f.spent - f.cats.reduce((s, c) => s + c.spent, 0)) * 100) / 100; return rest > 0.004 ? `<p class="wsub">Other: ${fx(m)(rest, { round: 1 })}. Your part of shared spending and categories without a budget.</p>` : ''; };
export function month(m) {
  const v = m.state.v, f = v.month, $ = fx(m), p = f.pace, lab = new Date(m.today() + 'T00:00:00Z').toLocaleString('en-US', { month: 'long', timeZone: 'UTC' });
  return { t: lab, sub: `Day ${f.day} of ${f.days} · ${f.daysLeft} days to go`, b: (f.hasLimit ? `<div class="meter"><div class="meter-top"><b>${$(f.spent, { round: 1 })} of ${$(f.limit)}</b><span>${p.text} · ${$(p.amount, { round: 1 })} ${p.under ? 'under' : 'over'}</span></div>${bar(f.spent / f.limit, f.spent > f.limit)}</div>` : `<p class="t-subhead">${$(f.spent, { round: 1 })} spent so far. Set a category budget to see your pace.</p>`) +
    `<p class="wsub">Income ${$(f.income, { round: 1 })} · Spent ${$(f.spent, { round: 1 })} · Saved ${$(f.income - f.spent, { round: 1 })}</p>` + (v.useSnap ? `<p class="wsub">Left to spend after bills and repeats: ${$(v.left, { round: 1 })}</p>` : '') + `<div class="frow"><span class="lab">Categories</span>${f.closest.length ? f.closest.map((c) => catMeter(m, c, true)).join('') : '<p class="wsub">No category budgets yet.</p>'}</div>${other(m, f)}<div class="frow"><span class="lab">Projected balance</span><div class="meter">${projLine(m, v)}</div><div class="act">${btn('forecast', '30 and 90 days', 'btn--plain', null, 'Forecast for 30 and 90 days')}</div></div>` +
    `<div class="wrow2">${btn('bplan', 'Plan the budget', 'btn--secondary', 'list-checks')}${btn('menu', 'More', 'btn--secondary', 'ellipsis')}</div>` };
}
export function needs(m) {
  const v = m.state.v, n = v.needs, bills = n.filter((x) => x.kind === 'bill'), $ = fx(m), later = v.coming.filter((c) => c.kind === 'bill' && !c.paid && !bills.some((x) => x.id === c.id));
  const row = (c, cls) => `<div class="wl"><span class="t">${esc(c.name)}<small>${$(c.amount)} · due ${dayName(c.date)}</small></span>${btn(`bill|${c.scope}|${esc(c.id)}`, 'Pay', cls, null, `Pay ${c.name}, ${$(c.amount)}`)}</div>`;
  const rev = v.reviewCount, dm = n.filter((x) => x.kind === 'debt' || x.kind === 'maturity');
  return { t: 'Needs you', sub: n.length ? n.length + ' to do' : 'All clear', b: (n.length ? '' : '<p class="t-subhead">Nothing needs you right now. Bills due this week are paid and shared money is even.</p>') +
    (bills.length ? `<div class="frow"><span class="lab">Due this week</span><div class="slist">${bills.map((x) => row(x, 'btn--primary')).join('')}</div></div>` : '') +
    (v.owe.members.length ? `<div class="frow"><span class="lab">Shared money</span><div class="slist">${sharedHead(m, v)}</div></div>` : '') +
    (dm.length ? `<div class="frow"><span class="lab">Coming up</span><div class="slist">${dm.map((x) => `<div class="wl"><span class="t">${esc(x.name)}<small>${x.kind === 'debt' ? `Payment ${$(x.amount)} due soon` : `Matures ${esc(niceDate(x.date, m.today()))}: renew, move it, or fund a goal`}</small></span>${btn('sec|' + (x.kind === 'debt' ? 'debt' : 'accounts'), 'Open', 'btn--secondary')}</div>`).join('')}</div></div>` : '') +
    (rev ? `<div class="frow"><span class="lab">To review</span><div class="slist"><div class="wl"><span class="t">${rev} new transaction${rev > 1 ? 's' : ''}<small>Check the category and confirm</small></span>${btn('review', 'Review', 'btn--primary')}</div></div></div>` : '') +
    (later.length ? `<div class="frow"><span class="lab">Later this month</span><div class="slist">${later.slice(0, 8).map((c) => row(c, 'btn--secondary')).join('')}</div></div>` : '') };
}
export function menu(m) {      // the hub (app.js) replaces this once the app screens load; names only (U-10)
  const v = m.state.v, rev = v.reviewCount, r = (act, ico, title, val) => `<button type="button" class="wl rowbtn" data-act="b.${act}">${ic(ico, 'icon--s')}<span class="t"><span>${title}</span></span>${val ? `<span class="v">${val}</span>` : ''}${ic('chevron-right', 'icon--s chev')}</button>`;
  return { t: 'Budget', sub: '', b: `<div class="slist">${r('review', 'circle-check', 'New from bank or file', rev ? rev + ' waiting' : '')}${r('import', 'inbox', 'Import a file')}${r('export', 'send', 'Export as CSV')}${r('autos', 'zap', 'Automations')}${r('services', 'link', 'Connections')}</div>` };
}
export function review(m, D) {
  const q = D.review || [], v = m.state.v;
  return { t: 'New from bank or file', sub: q.length ? q.length + ' to check' : 'All clear', b: q.length ? q.map((x) => `<div class="frow"><div class="wl"><span class="t">${esc(x.n)}<small>${esc(x.sub)}</small></span><span class="v">${fx(m)(x.amt)}</span></div>${chips('Category', v.catNames.map((c) => [c]), x.pick, `rpick|${esc(x.id)}`)}${btn('rok|' + esc(x.id), 'Confirm', 'btn--primary')}</div>`).join('') : '<p class="t-subhead">Nothing to review. New transactions from a file, receipt or shortcut wait here.</p>',
    f: q.some((x) => x.sure) ? `<button type="button" class="btn btn--secondary" data-act="b.rall">${ic('check', 'icon--s')}Confirm the ${q.filter((x) => x.sure).length} sure ones</button>` : '' };
}
export function importSheet(m, D) {
  const i = D.imp || { text: '', rows: null };
  return { t: 'Import a file', sub: 'CSV, OFX or QIF', b: `<div class="field"><label class="field-label" for="imp-file">Choose the file</label><input class="input" id="imp-file" type="file" accept=".csv,.ofx,.qfx,.qif,text/csv" data-bind="impfile"></div><div class="field"><label class="field-label" for="imp-text">Or paste it here</label><textarea class="input" id="imp-text" rows="5" data-bind="imptext" placeholder="Date,Description,Amount (or paste OFX or QIF)">${esc(i.text)}</textarea></div>` +
    `<div data-imp-result role="status">${importResult(i)}</div>`,
    f: importFoot(i) };
}
export function importFoot(i) { return `<button type="button" class="btn btn--primary" data-act="b.impgo"${i.rows && i.rows.fresh.length ? '' : ' disabled'}>${ic('check', 'icon--s')}${i.rows && i.rows.fresh.length ? 'Import ' + i.rows.fresh.length : 'Import'}</button>`; }
// what the file holds, shown as soon as it is pasted or chosen (no separate Check step)
export function importResult(i) {
  return (i.err ? `<p class="ferr" role="alert">${ic('info', 'icon--s')}${esc(i.err)}</p>` : '') + (i.note ? `<p class="wsub">${esc(i.note)}</p>` : '') + (i.rows ? `<p class="t-subhead"><b>${i.rows.fresh.length}</b> new, ${i.rows.dup.length} already here${i.rows.skipped ? `, ${i.rows.skipped} skipped` : ''}.${i.rows.fresh.length ? ' They wait in ' + 'New from bank or file' + '.' : ''}</p>` : '');
}
export function services(m, D) {
  const t = (D.toggles || []).filter((x) => x.ready);          // only what works here (fix 4); the rest is one Coming soon line in Budget settings
  return { t: 'Connections', sub: '', b: t.map((x) => `<div class="wl"><span class="t">${esc(x.title)}<small>${x.on ? 'On' : 'Off'}</small></span>${x.on && ({ bank: 'bank', receipts: 'receipts', aiRecap: 'ai', aiAsk: 'ai' }[x.id]) ? btn('sec|' + ({ bank: 'bank', receipts: 'receipts', aiRecap: 'ai', aiAsk: 'ai' }[x.id]), 'Open', 'btn--plain', null, 'Open ' + x.title) : ''}${btn('svc|' + x.id, x.on ? 'Turn off' : 'Turn on', 'btn--secondary', null, (x.on ? 'Turn off ' : 'Turn on ') + x.title)}</div>`).join('') || (D.toggles ? '<p class="wsub">Nothing to connect yet.</p>' : '<p class="wsub">Loading…</p>') };
}
export const SHEETS = { tx, month, needs, menu, review, import: importSheet, services };
