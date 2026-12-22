// Phone screens of Grocery family (design/grocery-10.html p11 and p12), helper links, and the "check what came in" sheet for Siri, Shortcuts and Share.
import { ic, esc, list, sec, note, btn, blockBtn, money2, fmtDate, tk, info } from './html.js';

const who = (name) => `<span class="avatar" aria-hidden="true">${esc(String(name || '?').trim().charAt(0).toUpperCase())}</span>`;
export const ago = (at, now) => { const m = Math.max(0, Math.round((now - at) / 60000)); return m < 2 ? 'just now' : m < 60 ? m + ' minutes ago' : m < 120 ? '1 hour ago' : m < 1440 ? Math.floor(m / 60) + ' hours ago' : m < 2880 ? 'yesterday' : Math.floor(m / 1440) + ' days ago'; };
const row = (lead, title, sub, acts = '', cls = '') => `<div class="row fam-r${cls}">${lead ? `<span class="row-lead" aria-hidden="true">${lead}</span>` : ''}<span class="row-text"><span class="row-title">${title}</span>${sub ? `<span class="row-sub">${sub}</span>` : ''}</span>${acts ? `<span class="fam-acts">${acts}</span>` : ''}</div>`;
const field = (id, label, placeholder, act, button) => `<div class="fam-add"><input class="input" id="${id}" type="text" maxlength="60" placeholder="${esc(placeholder)}" aria-label="${esc(label)}" data-enter="${act}" enterkeyhint="done">${btn(act, button, 'btn--secondary', 'plus')}</div>`;

export function familySheet(m, X) {
  const F = X.fam; if (!F) return { t: 'Family', b: note('Loading…') };
  const asks = F.asks.length ? list(F.asks.map((a) => row(who(a.byName), esc(a.name) + (a.qty > 1 ? ' × ' + a.qty : ''), esc(a.byName) + ' · ' + esc(ago(a.at, F.now)), btn('g.approve|' + a.id, 'Approve', 'btn--secondary') + btn('g.notnow|' + a.id, 'Not now', 'btn--plain'), ' fam-stack'))) : note('No asks waiting.');
  const trips = F.shared.map((t) => sec(esc(t.main ? 'Also wanted' : t.store + ' trip'), list(t.lines.map((x) => row(who(x.claim ? F.name(x.claim) : x.addedBy), esc(x.name), x.claim ? (x.claim === F.me ? 'You’re getting it' : esc(F.name(x.claim)) + ' is getting it') : 'Added by ' + esc(x.addedBy || 'someone'),
    x.claim === F.me ? btn('g.unclaim|' + x.id, 'Not me', 'btn--plain') : x.claim ? '' : btn('g.claim|' + x.id, 'I’ll get it', 'btn--secondary')))), t.lines.length + (t.lines.length === 1 ? ' item' : ' items'))).join('');
  const L = F.last, shown = L && (X.lastAll ? L.items : L.items.slice(0, 4));
  const last = L ? sec('Last trip', list(shown.map((x) => row(who(x.boughtBy), esc(x.name), 'Added by ' + esc(x.addedBy || 'the plan') + ' · bought by ' + esc(x.boughtBy) + ' · ' + money2(x.paid)))) + (L.items.length > 4 ? btn('g.lastall', X.lastAll ? 'Show fewer' : 'Show all ' + L.items.length, 'btn--plain') : ''), esc(fmtDate(L.date))) : '';
  const fair = F.fair.weeks ? sec('Who shops', list(F.fair.people.map((p) => row(who(p.name), esc(p.name), p.trips + (p.trips === 1 ? ' trip' : ' trips') + ' · ' + p.items + (p.items === 1 ? ' item' : ' items') + ' · ' + money2(p.spent)))) +
    (L && F.split && F.split.total > 0 ? `<p class="note">Last trip ${money2(F.split.total)}, ${F.split.share != null ? money2(F.split.share) + ' each' : 'split by your percentages'}. ${F.split.people.filter((p) => p.balance > 0).map((p) => esc(p.name) + ' paid ' + money2(p.balance) + ' more than their share.').join(' ')}</p>` + (L.split ? '<p class="note">Already split in Budget.</p>' : F.canSplit ? btn('g.split|' + L.week, 'Split in Budget’s Shared', 'btn--neutral', 'wallet') : '') : ''), 'last ' + F.fair.weeks + (F.fair.weeks === 1 ? ' trip' : ' trips')) : '';
  const adults = F.people.filter((p) => !p.child), own = Object.keys(F.shares || {}).length > 0;
  const pct = (p) => (own && F.shares[p.id] != null ? F.shares[p.id] : Math.round(1000 / adults.length) / 10);
  const total = Math.round(adults.reduce((s, p) => s + pct(p), 0) * 10) / 10;
  const part = adults.length > 1 ? sec('Who pays what', list(adults.map((p) => `<label class="row"><span class="row-lead">${who(p.name)}</span><span class="row-text"><span class="row-title">${esc(p.name)}</span></span><span class="fam-pct"><input class="input" type="text" inputmode="decimal" maxlength="5" data-chg="g.pct|${esc(p.id)}" value="${esc(String(pct(p)))}" aria-label="${esc(p.name)} pays this percent">%</span></label>`)) +
    (own && Math.abs(total - 100) > 0.5 ? `<p class="note warn" role="status">Adds up to ${total}%. A trip is split in proportion.</p>` : '') + (own ? btn('g.fameven', 'Split evenly', 'btn--plain') : ''), own ? 'your percentages' : 'split evenly') : '';
  const kids = F.people.length > 1 ? sec('Who is a child', list(F.people.map((p) => `<label class="row"><span class="row-lead">${who(p.name)}</span><span class="row-text"><span class="row-title">${esc(p.name)}</span><span class="row-sub">${p.child ? 'Does not share the cost of a trip' : 'Shares the cost of a trip'}</span></span><input type="checkbox" class="toggle" role="switch" data-chg="g.famchild|${esc(p.id)}"${p.child ? ' checked' : ''} aria-label="${esc(p.name)} is a child"></label>`))) : '';
  const parts = { asks: sec('Asks', asks + field('fam-ask', 'Ask for something', 'Ask for something', 'g.ask', 'Ask')), trips, last, who: fair + part + kids,
    links: list([`<button type="button" class="row" data-act="g.sheet|links"><span class="row-lead" aria-hidden="true">${ic('link')}</span><span class="row-text"><span class="row-title">Helper links</span><span class="row-sub">For a child, or someone doing the shop</span></span>${ic('chevron-right', 'icon--s chev')}</button>`]) };
  return { t: 'Family', sub: F.asks.length ? F.asks.length + (F.asks.length === 1 ? ' ask waiting' : ' asks waiting') : '',
    b: parts.asks + trips + last + parts.who + parts.links, parts,
    f: blockBtn('g.sheet|onway', F.live ? esc(F.live.mine ? 'My live trip' : F.live.byName + ' is shopping') : 'On my way', 'btn--primary', 'shopping-basket') };
}

export function onwaySheet(m, X) {
  const F = X.fam; if (!F) return { t: 'On my way', b: note('Loading…') };
  const t = F.live;
  if (!t) return { t: 'On my way', sub: 'Others can add while you shop',
    b: sec('Where are you going?', `<div class="fam-chips" role="group" aria-label="Store">${[['', 'Any store'], ...F.stores.map((s) => [s, s])].map(([v, l]) => `<button type="button" class="chip" aria-pressed="${(X.ow || '') === v}" data-act="g.owstore|${esc(v)}">${esc(l)}</button>`).join('')}</div>`) + `<label class="field"><span class="field-label">Money for this trip (optional)</span><input class="input" id="fam-budget" inputmode="decimal" placeholder="${esc(String(m.D.s.weeklyBudget))}" aria-label="Money for this trip"></label>`,
    f: blockBtn('g.tripstart', 'I’m on my way', 'btn--primary', 'shopping-basket') };
  const items = list(t.items.map((x) => `<div class="row fam-r${x.done ? ' done' : ''}">${tk('g.ftick|' + x.id, x.done, (x.done ? 'Not bought: ' : 'Bought: ') + x.name)}<span class="row-text"><span class="row-title">${esc(x.name)}</span><span class="row-sub">${esc([x.qty > 1 ? '× ' + x.qty : '', x.note].filter(Boolean).join(' · '))}${x.paid ? ' · ' + money2(x.paid) : ''}</span></span></div>`));
  return { t: 'On my way', sub: (t.mine ? 'You are' : t.byName + ' is') + (t.store ? ' at ' + t.store : ' shopping'),
    b: `<p class="fam-live"><span class="fam-dot" aria-hidden="true"></span>${t.done} of ${t.of} · live</p>` + items + field('fam-add', 'Add something to this trip', t.mine ? 'Add something' : 'Add something for ' + t.byName, 'g.tripadd', 'Add') +
      (t.notes.length ? sec('Notes', list(t.notes.map((n) => row('', esc(n.text), esc(n.by))))) : ''),
    f: `<p class="fam-total" role="status">${esc(t.mine ? 'Your' : t.byName + '’s')} total: <b>${money2(t.total)}</b>${t.budget ? ' of ' + money2(t.budget) : ''}</p>` + (t.mine ? blockBtn('g.tripend', 'End live trip', 'btn--neutral', 'check') : '') };
}

export function linksSheet(m, X) {
  const F = X.fam, r = X.link; if (!F) return { t: 'Helper links', b: note('Loading…') };
  if (!F.hasLinks) return { t: 'Helper links', b: note('Helper links need you to be signed in to a household.') };
  const live = F.links.filter((l) => !l.revoked && l.expiresAt > F.now);
  const fresh = r && r.url ? `<div class="newcard"><p class="t-callout semibold">Link ready</p><p class="note fam-url">${esc(r.url)}</p><div class="inline-actions">${btn('g.famcopy', 'Copy link', 'btn--secondary', 'copy-plus')}${btn('g.famshare', 'Share', 'btn--neutral', 'share')}</div></div>` : r && r.error ? `<p class="note warn" role="alert">${esc(r.error)}</p>` : '';
  return { t: 'Helper links', sub: 'No account needed', b: fresh + sec('For a child', info('What they see', 'Nothing. They only ask. Works 30 days.') + btn('g.famlink|kid', 'Make a kid link', 'btn--secondary', 'link')) +
    sec('For someone doing the shop', info('What they see', 'This week’s names and amounts only. Ends after the trip or in 24 hours.') + btn('g.famlink|shopper', 'Make a shopper link', 'btn--secondary', 'link')) +
    (live.length ? sec('Live links', list(live.map((l) => row(ic('link'), esc(l.label), (l.kind === 'kid' ? 'Can ask' : 'Can tick ' + l.items.length + ' items') + ' · ends ' + esc(fmtDate(new Date(l.expiresAt).toLocaleDateString('en-CA'))), btn('g.famstop|' + l.id, 'Stop', 'btn--plain', 'x'))))) : '') };
}

export function quickaddSheet(m, X) {
  const q = X.quick || { rows: [] }, on = q.rows.filter((r) => r.on).length;
  return { t: 'Check what we heard', sub: 'Nothing is added until you say so', b: q.rows.length ? list(q.rows.map((r, i) => `<div class="row fam-r">${tk('g.qpick|' + i, r.on, 'Add ' + r.name)}<span class="row-text"><span class="row-title">${esc(r.name)}</span><span class="row-sub">${r.warn ? `<span class="warn">${ic('triangle-alert', 'icon--s')} ${esc(r.warn)}</span>` : (r.qty > 1 ? '× ' + r.qty : '1')}${r.listed ? ' · already on the list' : ''}</span></span></div>`)) : note('Nothing to add.'),
    f: q.rows.length ? blockBtn('g.qadd', 'Add ' + on, 'btn--primary', 'plus') : blockBtn('sheet.close', 'Close', 'btn--neutral') };
}
