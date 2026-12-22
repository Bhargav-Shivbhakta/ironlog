// Grocery family (Grocery 10, p11 and p12): asks (Approve / Not now), "I'll get it", On my way (a live trip others add to), the last trip with who added and
// bought, who shops how often, and the split of a trip. No new record kinds: an ask is a `shopLines` record of week 0 (never on a list, never in spend or the
// price book), claims are a field on the line, the live trip and its notes are fields on the week. "Added by" is the record's createdBy, "bought by" its last writer.
import * as Ln from './lines.js';
import { round } from './units.js';

export const ms = (v) => (typeof v === 'number' ? v : v && typeof v.toMillis === 'function' ? v.toMillis() : v && v.seconds ? v.seconds * 1000 : v ? Date.parse(v) || 0 : 0);
const clip = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
// whole cents shared by weight, the leftover cents to the biggest remainders, so the parts always add up to the total
export function cents(total, weights) {
  const sum = weights.reduce((s, w) => s + w, 0); if (!weights.length || !sum) return weights.map(() => 0);
  const raw = weights.map((w) => (total * w) / sum), out = raw.map(Math.floor); let left = total - out.reduce((s, c) => s + c, 0);
  for (const i of raw.map((r, i) => [r - out[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map((x) => x[1])) { if (left <= 0) break; out[i]++; left--; }
  return out;
}
const paid = (x) => round((x.purchasedQty || 0) * (x.actualPrice ?? x.unitPrice ?? 0), 2);

// deps: {grocery, me: () => personId, people: () => [{id, name}], now}
export function createFamily({ grocery: g, me, people, now = () => g.now(), onAsk = null }) {
  const F = {}, J = g.journal; let seq = 0;
  const nameOf = (id) => (people().find((p) => p.id === id) || {}).name || 'Someone';
  const rows = async (w) => (await g.store.query('shopLines', [['week', '==', w]])).filter((r) => !r.deleted);
  const header = async (w) => { const r = await g.store.get({ kind: 'shopWeeks', id: String(w) }); return r && !r.deleted ? r : null; };
  const week = async () => (await g.settings()).activeWeek || (await g.activeWeek());
  const putWeek = async (label, w, data, msg) => { await g.ensureWeek(w); const t = J.tx(label); await t.put('shopWeeks', String(w), data); return t.done(msg); };
  const putLine = async (label, id, data, msg) => { const t = J.tx(label); await t.put('shopLines', id, data); return t.done(msg); };

  // ---- asks ----
  const askView = (r) => ({ id: r.id, name: r.name, qty: r.plannedQty || 1, by: r.askBy, byName: r.askName || nameOf(r.askBy), at: r.askAt || ms(r.createdAt), state: r.askState || 'open' });
  F.asks = async () => (await rows(0)).filter((r) => r.source === 'ask').map(askView).sort((a, b) => b.at - a.at);
  F.openAsks = async () => (await F.asks()).filter((a) => a.state === 'open');
  F.ask = async ({ name, qty = 1, by = me(), byName = null }) => {
    const n = clip(name, 60); if (!n) return { error: 'Type what you would like' };
    const open = await F.openAsks(); if (open.some((a) => a.name.toLowerCase() === n.toLowerCase())) return { msg: n + ' is already asked for', canUndo: false, noUndo: true };
    if (open.length >= 60) return { error: 'There are already 60 asks waiting' };
    const id = 'ask-' + now().toString(36) + Math.floor(g.rand() * 1e5).toString(36) + (seq++).toString(36), who = byName ? clip(byName, 40) : nameOf(by);
    const r = await putLine('ask', id, { week: 0, source: 'ask', name: n, plannedQty: Math.max(1, Math.min(20, Math.round(+qty || 1))), purchasedQty: 0, store: 'Other', category: 'food', askBy: by, askName: who, askAt: now(), askState: 'open' }, 'Asked for ' + n.toLowerCase());
    if (onAsk && by !== me()) onAsk({ id, name: n, byName: who }); return { ...r, id };
  };
  const openAsk = async (id) => (await F.openAsks()).find((a) => a.id === id) || null;
  F.approve = async (id) => {
    const a = await openAsk(id); if (!a) return { error: 'That ask was already answered' };
    return J.group('approve ask', async () => {
      const r = await g.lineApi.add({ name: a.name, qty: a.qty, week: await week() }); if (r.error) return r;
      if (!r.duplicate && r.id) await putLine('asked by', r.id, { askedBy: a.byName }, '');
      await putLine('approve', id, { askState: 'approved' }, '');
      return { msg: a.name + (r.duplicate ? ' is already on the list' : ' added to the list'), canUndo: true };
    });
  };
  F.notNow = async (id) => { const a = await openAsk(id); return a ? putLine('not now', id, { askState: 'declined' }, 'Not now: ' + a.name.toLowerCase()) : { error: 'That ask was already answered' }; };

  // ---- I'll get it ----
  F.claim = async (lineId, who = me()) => {
    const x = await g.line(lineId); if (!x) return { error: 'That item is gone' };
    const name = Ln.itemName(x, await g.products());
    return putLine('claim', lineId, { claim: who }, who === me() ? 'You’re getting ' + name.toLowerCase() : who ? nameOf(who) + ' is getting ' + name.toLowerCase() : name + ' is free again');
  };
  F.unclaim = (lineId) => F.claim(lineId, null);

  // the week's open lines the way a person shares them out: who added it, who is getting it
  async function lines(w) {
    const products = await g.products();
    return (await rows(w)).sort((a, b) => (a.ord ?? 1e6) - (b.ord ?? 1e6) || a.id.localeCompare(b.id)).map((x) => ({
      id: x.id, name: Ln.itemName(x, products), store: Ln.itemStore(x, products), qty: Ln.openQty(x), done: Ln.isBought(x), claim: x.claim || null,
      custom: x.source === 'custom' || x.source === 'substitute', addedBy: x.askedBy || (x.createdBy ? nameOf(x.createdBy) : null), addedId: x.createdBy || null, addedAt: ms(x.createdAt),
      boughtBy: Ln.isBought(x) ? (x.helper && x.helperTs === x.boughtTs ? x.helper : nameOf(x.updatedBy)) : null, boughtId: Ln.isBought(x) ? x.updatedBy : null, boughtAt: x.boughtTs || ms(x.updatedAt), paid: paid(x),
    }));
  }
  F.lines = lines;
  // shared trips: every store but the biggest one is its own trip; a claimed line or one somebody else typed in is listed too
  F.shared = async () => {
    const all = (await lines(await week())).filter((x) => !x.done), by = {}; for (const x of all) (by[x.store] = by[x.store] || []).push(x);
    const main = Object.keys(by).filter((s) => s !== 'Other').sort((a, b) => by[b].length - by[a].length)[0] || 'Other', out = [];
    if (main !== 'Other' && by.Other) { by[main].push(...by.Other); delete by.Other; }
    for (const [store, list] of Object.entries(by)) { const show = list.filter((x) => store !== main || x.claim || (x.custom && x.addedId !== me())); if (show.length) out.push({ store, main: store === main, lines: show }); }
    return out.sort((a, b) => a.main - b.main || a.store.localeCompare(b.store));
  };

  // ---- On my way ----
  // what was already there when the trip began is remembered by id (no clocks to disagree between two phones): the rest is "New", and only ticks made since count
  F.tripStart = async ({ store = '', budget = 0 } = {}) => { const w = await week(); await g.ensureWeek(w); const all = await lines(w); return putWeek('on my way', w, { trip: { by: me(), store: clip(store, 40), budget: Math.max(0, +budget || 0), at: now(), on: true, had: all.map((x) => x.id), got: all.filter((x) => x.done).map((x) => x.id) }, notes: [] }, 'Others can add while you shop'); };
  F.tripEnd = async () => { const w = await week(), h = await header(w); return h && h.trip ? putWeek('trip end', w, { trip: { ...h.trip, on: false } }, 'Live trip ended') : { error: 'No live trip' }; };
  F.trip = async () => { const h = await header(await week()); return h && h.trip && h.trip.on && !h.completed ? h.trip : null; };
  F.live = async () => {
    const w = await week(), t = await F.trip(); if (!t) return null;
    const h = await header(w), all = (await lines(w)).filter((x) => !t.store || x.store === t.store || x.claim === t.by);
    const had = new Set(t.had || []), got = new Set(t.got || []), mine = all.filter((x) => x.done && x.boughtId === t.by && !got.has(x.id));
    const items = all.map((x) => ({ ...x, fresh: !had.has(x.id), note: x.done ? 'Bought by ' + x.boughtBy : !had.has(x.id) ? 'New · ' + x.addedBy : x.addedBy ? 'Added by ' + x.addedBy : '' })).sort((a, b) => a.done - b.done);
    return { week: w, by: t.by, byName: nameOf(t.by), mine: t.by === me(), store: t.store, budget: t.budget, items, done: items.filter((x) => x.done).length, of: items.length, total: round(mine.reduce((s, x) => s + x.paid, 0), 2), notes: h.notes || [] };
  };
  F.addOnTrip = async (name) => {
    const n = clip(name, 60); if (!n) return { error: 'Type what you need' };
    const t = await F.trip(), r = await g.lineApi.add({ name: n, store: (t && t.store) || undefined, week: await week() });
    return r.error ? r : { ...r, msg: r.duplicate ? n + ' is already on the list' : n + ' added' + (t && t.by !== me() ? ' · ' + nameOf(t.by) + ' sees it now' : '') };
  };

  // ---- what a helper link sent (a kid's ask, a shopper's tick or note) ----
  F.fromLink = async (entry, link) => {
    const label = clip(link.label, 40) || (link.kind === 'kid' ? 'Kid link' : 'Helper');
    if (link.kind === 'kid') return entry.type === 'ask' ? F.ask({ name: entry.text, qty: entry.qty, by: 'link', byName: label }) : { error: 'Not allowed' };
    if (entry.type === 'tick') {
      const x = await g.line(entry.itemId); if (!x || !(link.ids || []).includes(entry.itemId)) return { error: 'That item is gone' };
      if (Ln.isBought(x)) return { msg: 'Already bought', noUndo: true };
      return J.group('helper tick', async () => { const r = await g.tick(entry.itemId); const y = await g.line(entry.itemId); await putLine('helper', entry.itemId, { helper: label, helperTs: y.boughtTs || null }, ''); return { ...r, msg: label + ': ' + r.msg.toLowerCase() }; });
    }
    if (entry.type === 'note') { const w = link.week || (await week()), h = await header(w); return putWeek('helper note', w, { notes: [...((h && h.notes) || []), { by: label, text: clip(entry.text, 120), at: now() }].slice(-20) }, label + ' left a note'); }
    return { error: 'Not allowed' };
  };

  // ---- the last trip, who shops how often, and splitting a trip ----
  const doneWeeks = async () => (await g.store.query('shopWeeks', [])).filter((r) => !r.deleted && r.completed && r.record).sort((a, b) => Number(b.id) - Number(a.id));
  const bought = async (w) => (await lines(w)).filter((x) => x.done || x.paid > 0).map((x) => ({ ...x, boughtBy: x.boughtBy || 'Someone' }));
  F.lastTrip = async () => { const h = (await doneWeeks())[0]; if (!h) return null; const items = await bought(Number(h.id)); return { week: Number(h.id), date: h.completedAt || h.record.date, total: h.record.actual, items, split: !!h.split }; };
  F.fairness = async (n = 8) => {
    const per = {}; for (const p of people()) per[p.id] = { id: p.id, name: p.name, trips: 0, items: 0, spent: 0 };
    const weeks = (await doneWeeks()).slice(0, n);
    for (const h of weeks) { const seen = new Set(); for (const x of await bought(Number(h.id))) { const e = per[x.boughtId]; if (!e) continue; e.items++; e.spent = round(e.spent + x.paid, 2); if (!seen.has(e.id)) { seen.add(e.id); e.trips++; } } }
    return { weeks: weeks.length, people: Object.values(per) };
  };
  // who paid what on one trip, and what evens it out. `adults` = the ids who share the cost (default: everybody who is not marked a child)
  F.splitOf = async (w, adults = people().filter((p) => !p.child).map((p) => p.id)) => {
    const items = await bought(w), pay = Object.fromEntries(adults.map((id) => [id, 0])); let total = 0;
    for (const x of items) { const who = x.boughtId in pay ? x.boughtId : adults.includes(me()) ? me() : adults[0]; if (who == null) continue; pay[who] = round(pay[who] + x.paid, 2); total = round(total + x.paid, 2); }
    // uneven split: the household's saved percentages, in proportion (they need not total 100); equal when any adult has none
    const set = (await g.settings()).shares || {}, pct = adults.map((id) => set[id]), own = pct.every((p) => Number.isFinite(p) && p >= 0) && pct.some((p) => p > 0);
    const owes = cents(Math.round(total * 100), own ? pct : adults.map(() => 1)).map((c) => c / 100), sum = own ? pct.reduce((s, p) => s + p, 0) : 0;
    const share = adults.length && !own ? round(total / adults.length, 2) : null;
    return { week: w, total, share, pctTotal: own ? sum : 100, people: adults.map((id, i) => ({ id, name: nameOf(id), paid: pay[id], pct: own ? pct[i] : null, owes: owes[i], balance: round(pay[id] - owes[i], 2) })) };
  };
  F.shares = async () => (await g.settings()).shares || {};
  F.setShare = async (id, value) => { const next = { ...(await F.shares()) }, v = Math.max(0, Math.min(100, Math.round(+value * 10) / 10));
    for (const p of people().filter((x) => !x.child)) if (next[p.id] == null) next[p.id] = Math.round(1000 / people().filter((x) => !x.child).length) / 10;
    next[id] = Number.isFinite(v) ? v : 0; await g.saveSettings({ shares: next }); return next; };
  F.evenShares = async () => { await g.saveSettings({ shares: {} }); return {}; };
  F.markSplit = (w, on = true) => putWeek('split', w, { split: on }, on ? 'Split in Budget' : 'Split removed');
  F.week = week; F.nameOf = nameOf;
  return F;
}
