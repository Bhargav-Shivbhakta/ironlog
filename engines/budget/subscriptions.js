// Subscriptions (pure): find them in the person's transactions and repeats, keep the confirmed ones current, and work out totals, alerts and savings.
// A saved item holds only what the person said (confirmed, used, cancelled, trial end, their share); amounts and dates are read from the charges each time.
import { merchantOf } from './rules.js';
import { daysBetween, addDays, ymAdd, pad2 } from './dates.js';

export const CADENCE = { weekly: { label: 'Weekly', days: 7, tol: 1, months: 0, perYear: 52 }, biweekly: { label: 'Every 2 weeks', days: 14, tol: 2, months: 0, perYear: 26 },
  monthly: { label: 'Monthly', days: 30.4, tol: 4, months: 1, perYear: 12 }, quarterly: { label: 'Every 3 months', days: 91, tol: 7, months: 3, perYear: 4 },
  halfyear: { label: 'Every 6 months', days: 182, tol: 10, months: 6, perYear: 2 }, yearly: { label: 'Yearly', days: 365, tol: 10, months: 12, perYear: 1 } };
export const UNUSED_DAYS = 60, RENEW_DAYS = 3, HORIZON = 90;
// two of the same kind is worth a question; other kinds (software, shopping…) are not the same service twice
export const OVERLAP = { music: 'music', video: 'video', cloud: 'cloud storage', news: 'news', fitness: 'fitness', vpn: 'VPN', passwords: 'password', meditation: 'meditation', 'meal-kit': 'meal kit' };
const n = (v) => Number(v) || 0, round = (v) => Math.round(v * 100) / 100;
const plain = (s) => ` ${String(s || '').toLowerCase().replace(/[^a-z0-9\u00c0-\u024f+]+/g, ' ').trim()} `;

// the guide whose alias appears in the text as whole words; the longest alias wins ("apple music" before "apple")
export function matchGuide(text, guides = []) {
  const t = plain(text); let best = null, len = 0;
  for (const g of guides) for (const a of g.aliases) { const p = plain(a); if (p.length > len && t.includes(p)) { best = g; len = p.length; } }
  return best;
}
export const keyOf = (note, guides) => { const g = matchGuide(note, guides); return g ? g.id : merchantOf(note); };

// date + one cadence; monthly steps keep the day of the month (31 January -> 28 February -> 31 March)
export function step(date, cadence, anchorDay = +date.slice(8)) {
  const c = CADENCE[cadence]; if (!c.months) return addDays(date, c.days);
  const [y, m] = ymAdd(+date.slice(0, 4), +date.slice(5, 7) - 1, c.months), last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return `${y}-${pad2(m + 1)}-${pad2(Math.min(anchorDay, last))}`;
}
export function nextFrom(last, cadence, today, anchorDay) { let d = step(last, cadence, anchorDay || +last.slice(8)); for (let i = 0; i < 600 && d < today; i++) d = step(d, cadence, anchorDay || +last.slice(8)); return d; }

const sameAmount = (a, b) => Math.abs(a - b) <= Math.max(0.01, a * 0.005);
// the latest price step, when the earlier price was charged at least twice (or the plan is a long one): utility bills that always differ never count
export function priceChange(list, cadence) {
  const paid = list.filter((t) => n(t.amount) > 1); if (paid.length < 2) return null;
  const last = n(paid[paid.length - 1].amount); let i = paid.length - 1;
  while (i > 0 && sameAmount(n(paid[i - 1].amount), last)) i--;
  if (!i) return null;
  const from = n(paid[i - 1].amount), long = CADENCE[cadence].months >= 3, settled = long || (i >= 2 && sameAmount(n(paid[i - 2].amount), from));
  return settled && last > from + 0.009 && last < from * 2 ? { from, to: last, date: paid[i].date } : null;
}
// does this run of charges have one rhythm and a steady price? returns the cadence or null
function fit(list, known) {
  if (list.length < 2) return null;
  const gaps = list.slice(1).map((t, i) => daysBetween(list[i].date, t.date)), amts = list.filter((t) => n(t.amount) > 1).map((t) => n(t.amount));
  if (!amts.length) return null;
  const mid = amts.slice().sort((a, b) => a - b)[amts.length >> 1], close = amts.every((a) => Math.abs(a - mid) <= mid * 0.1);
  const equal = amts.length > 1 ? amts.slice(1).filter((a, i) => sameAmount(amts[i], a)).length / (amts.length - 1) : 1;
  for (const [name, c] of Object.entries(CADENCE)) {
    const exact = gaps.filter((g) => Math.abs(g - c.days) <= c.tol).length, missed = gaps.filter((g) => Math.abs(g - 2 * c.days) <= 2 * c.tol).length;
    if (exact + missed !== gaps.length || exact * 2 < gaps.length || !exact) continue;
    const short = !c.months, long = c.months >= 3;
    if (short && equal < 0.6) continue;                                   // a weekly shop with a different total each time is not a subscription
    if (!long && !close && equal < 0.6) continue;
    if (long && !close && !(known && amts.every((a) => Math.abs(a - mid) <= mid * 0.35))) continue;
    if (list.length < (long || (known && !short) ? 2 : 3)) continue;
    return name;
  }
  return null;
}
const conf = (count, known, steady) => Math.min(0.97, round(0.35 + 0.12 * (count - 1) + (known ? 0.2 : 0) + (steady ? 0.1 : 0)));
export const sureness = (c) => (c >= 0.8 ? 'Sure' : c >= 0.6 ? 'Likely' : 'Not sure');

// txns: all transactions (with _scope); recurring: repeats (with _scope); skip: keys already saved or dismissed
export function detect({ txns = [], recurring = [], guides = [], today, skip = [], catName = () => '' }) {
  const out = [], seen = new Set(skip), by = {};
  const add = (x) => { const id = `${x.scope}:${x.key}`; if (seen.has(id) || seen.has(x.key)) return; seen.add(id); out.push(x); };
  for (const r of recurring) {
    if (r.type !== 'expense' || r.paused || (r.endDate && r.endDate < today)) continue;
    const g = matchGuide(r.note, guides); if (!g && !/subscri/i.test(catName(r._scope, r.categoryId))) continue;
    const cadence = CADENCE[r.freq] ? r.freq : 'monthly';
    add({ key: g ? g.id : merchantOf(r.note) || r.id, scope: r._scope || 'personal', name: g ? g.name : r.note || 'Subscription', group: g ? g.group : '', amount: n(r.amount), cadence, next: nextFrom(r.startDate, cadence, today), count: 0, confidence: 0.9, source: 'repeat', price: null });
  }
  for (const t of txns) { if (t.type !== 'expense' || t.billId || !t.note) continue; const k = keyOf(t.note, guides); if (k) (by[`${t._scope || 'personal'}\n${k}`] = by[`${t._scope || 'personal'}\n${k}`] || []).push(t); }
  for (const [id, all] of Object.entries(by)) {
    const [scope, key] = id.split('\n'), g = guides.find((x) => x.id === key);
    all.sort((a, b) => a.date.localeCompare(b.date));
    let runs = [all], cad = fit(all, !!g);
    if (!cad) { // one shop, two plans (two amounts on two days): try each price on its own
      const clusters = []; for (const t of all) { const c = clusters.find((q) => Math.abs(n(q[0].amount) - n(t.amount)) <= n(q[0].amount) * 0.1); if (c) c.push(t); else clusters.push([t]); }
      runs = clusters.filter((c) => c.length >= 3 && fit(c, !!g)); }
    let found = 0;
    for (const [i, list] of runs.entries()) {
      const cadence = fit(list, !!g); if (!cadence) continue;
      const c = CADENCE[cadence], last = list[list.length - 1]; if (daysBetween(last.date, today) > c.days * 1.5 + c.tol) continue;
      const price = priceChange(list, cadence), steady = !!price || list.every((t) => sameAmount(n(t.amount), n(last.amount)));
      add({ key: i ? `${key}#${i + 1}` : key, match: key, scope, name: g ? g.name : last.note, group: g ? g.group : '', amount: n(last.amount), cadence, next: nextFrom(last.date, cadence, today), last: last.date, count: list.length, confidence: conf(list.length, !!g, steady), source: 'charges', price });
      found++;
    }
    // one charge from a known subscription shop: worth asking, said as not sure
    if (!found && g && g.ask !== false) { const last = all[all.length - 1], cadence = g.cadence || 'monthly';
      if (all.length === 1 && n(last.amount) > 0 && daysBetween(last.date, today) <= CADENCE[cadence].days + 5)
        add({ key, scope, name: g.name, group: g.group, amount: n(last.amount), cadence, next: nextFrom(last.date, cadence, today), last: last.date, count: 1, confidence: 0.4, source: 'once', price: null, trial: n(last.amount) <= 1.5 }); }
  }
  return out.sort((a, b) => b.confidence - a.confidence || b.amount - a.amount);
}

// ---------- saved items + their charges ----------
// saved: {id, key, match?, scope, name, group, amount, cadence, next, share?, status, confirmedOn, used?, trialEnds?, cancelledOn?, checkOn?, people?}
export function current(saved, { txns = [], guides = [], today }) {
  return saved.map((s) => {
    const k = s.match || s.key, mine = txns.filter((t) => t.type === 'expense' && (t._scope || 'personal') === s.scope && keyOf(t.note, guides) === k).sort((a, b) => a.date.localeCompare(b.date));
    const list = mine.filter((t) => Math.abs(n(t.amount) - s.amount) <= s.amount * 0.4), last = list[list.length - 1];
    const fresh = last && last.date >= (s.asOf || ''), amount = fresh ? n(last.amount) : s.amount;
    const next = s.status === 'cancelled' ? '' : last && last.date >= (s.asOf || '') ? nextFrom(last.date, s.cadence, today) : s.next >= today ? s.next : nextFrom(s.next || today, s.cadence, today);
    const price = priceChange(list, s.cadence);
    const after = s.cancelledOn ? list.filter((t) => !t.recurId && t.date > s.cancelledOn && (!s.accessUntil || t.date > s.accessUntil)).pop() || null : null;
    const share = s.share != null ? s.share : s.scope === 'shared' ? (s.people > 1 ? 1 / s.people : 0.5) : 1;
    return { ...s, amount, next, price, after, share, count: list.length, yearly: round(amount * CADENCE[s.cadence].perYear), last: last ? last.date : s.last || '' };
  });
}
const live = (i) => i.status === 'active';
export function totals(items) {
  const a = items.filter(live), yearly = a.reduce((s, i) => s + i.yearly, 0), mine = a.reduce((s, i) => s + i.yearly * i.share, 0);
  return { count: a.length, yearly: round(yearly), monthly: round(yearly / 12), mineYearly: round(mine), mineMonthly: round(mine / 12) };
}
export const sortItems = (items, by = 'cost') => items.slice().sort((a, b) => (by === 'next' ? (a.next || '9999').localeCompare(b.next || '9999') : b.yearly - a.yearly) || a.name.localeCompare(b.name));
export const unused = (i, today) => live(i) && daysBetween(i.used || i.confirmedOn || today, today) >= UNUSED_DAYS;
export function duplicates(items) {
  const g = {}; for (const i of items.filter(live)) if (OVERLAP[i.group]) (g[i.group] = g[i.group] || []).push(i);
  return Object.entries(g).filter(([, l]) => l.length > 1).map(([group, list]) => ({ group, label: OVERLAP[group], list }));
}
// cancelling -> 'charged' (money left again), 'ask' (the date has passed with no charge seen: the person says), 'wait'
export function cancelState(i, today) {
  if (i.status !== 'cancelling') return null;
  if (i.after) return 'charged';
  return today > addDays(i.checkOn, 1) ? 'ask' : 'wait';
}
// what to say in the app, newest trouble first
export function alerts(items, today) {
  const out = [];
  for (const i of items) {
    if (i.after && i.status !== 'active') out.push({ type: 'after', id: `after_${i.id}_${i.after.date}`, item: i, date: i.after.date, amount: n(i.after.amount) });
    if (!live(i)) continue;
    if (i.price && daysBetween(i.price.date, today) <= 45) out.push({ type: 'price', id: `price_${i.id}_${i.price.date}`, item: i, ...i.price });
    if (i.trialEnds && i.trialEnds >= today && daysBetween(today, i.trialEnds) <= 7) out.push({ type: 'trial', id: `trial_${i.id}_${i.trialEnds}`, item: i, date: i.trialEnds });
    if (i.next && daysBetween(today, i.next) <= RENEW_DAYS) out.push({ type: 'renew', id: `renew_${i.id}_${i.next}`, item: i, date: i.next });
  }
  for (const d of duplicates(items)) out.push({ type: 'twice', id: `twice_${d.group}_${d.list.map((i) => i.id).sort().join('_')}`, label: d.label, list: d.list });
  const order = { after: 0, trial: 1, price: 2, twice: 3, renew: 4 };
  return out.sort((a, b) => order[a.type] - order[b.type]);
}
// dated notices for the server to push while Budget is closed: renewals and trial ends ahead of time, the rest the morning after they are seen
export function notices(items, today, days = HORIZON) {
  const out = [], end = addDays(today, days), soon = addDays(today, 1), at = (d) => (d < today ? today : d);
  for (const i of items.filter(live)) {
    for (let d = i.next, k = 0; d && d <= end && k < 20; d = step(d, i.cadence), k++) if (addDays(d, -RENEW_DAYS) >= today) out.push({ id: `renew_${i.id}_${d}`, on: addDays(d, -RENEW_DAYS), type: 'renew' });
    if (i.trialEnds && i.trialEnds >= today) out.push({ id: `trial_${i.id}_${i.trialEnds}`, on: at(addDays(i.trialEnds, -RENEW_DAYS)), type: 'trial' });
  }
  for (const a of alerts(items, today)) if (a.type === 'price' || a.type === 'after' || a.type === 'twice') out.push({ id: a.id, on: soon, type: a.type });
  return out.sort((a, b) => a.on.localeCompare(b.on) || a.id.localeCompare(b.id)).slice(0, 200);
}
export function savings(items, today) {
  const y = today.slice(0, 4), list = items.filter((i) => i.status === 'cancelled' && String(i.cancelledOn).slice(0, 4) === y);
  return { count: list.length, yearly: round(list.reduce((s, i) => s + i.yearly, 0)), mineYearly: round(list.reduce((s, i) => s + i.yearly * i.share, 0)) };
}
// Old Budget data, copied: its repeats that are subscriptions become confirmed items. The repeats themselves are never changed; running twice adds nothing.
export function fromRepeats({ recurring = [], guides = [], saved = [], today, catName = () => '' }) {
  const have = new Set(saved.map((s) => s.id));
  return detect({ recurring, guides, today, catName }).map((c) => toItem(c, today, `old-${c.scope}-${c.key.replace(/\W+/g, '-')}`)).filter((i) => !have.has(i.id) && !saved.some((s) => s.key === i.key && s.scope === i.scope));
}
export const toItem = (c, today, id) => ({ id, key: c.key, match: c.match || c.key, scope: c.scope, name: c.name, group: c.group || '', amount: c.amount, cadence: c.cadence, next: c.next, last: c.last || '', asOf: c.last || '', status: 'active', confirmedOn: today });
