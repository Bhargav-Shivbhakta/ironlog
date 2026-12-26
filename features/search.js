// Search (HUB-010): finds what is inside the person's apps, through each app's own port (adapters) or engine search, not only app and widget
// names. The index lives in memory only, is read again after 15 seconds, and never holds locked notes (the Notes engine keeps them out).
import { getHub } from './hub-ref.js';
import { icon as ic } from '../core/ui/icon.js';
import { escapeHTML as esc } from '../core/widgets/frame.js';

const FRESH = 15000, MAX = 8;
const dayWords = (key) => { const d = new Date(key + 'T12:00:00'); return isNaN(d) ? key : d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', ''); };
// extra: what Search's filters and inline actions use (id, date as YYYY-MM-DD, done, onList / product, who)
const row = (app, icon, title, sub, text = '', extra = null) => ({ app, icon, title: String(title || '').trim(), sub, hay: `${title} ${text}`.toLowerCase(), ...extra });
async function budget(h) {
  const [e, { catLookup, L }, { fmtMoney }] = await Promise.all([h.engine('budget'), import('../engines/budget/month.js'), import('../engines/budget/core.js')]);
  await e.loadCurrency(); const book = await e.book(), cl = catLookup(book), x = { money: (n) => fmtMoney(Number(n) || 0), cat: (sc, id) => cl.name(sc, id) };
  return { each: (kind, fn, order) => { const all = ['personal', 'shared'].flatMap((sc) => L(book, sc, kind).map((r) => ({ r, sc }))); if (order) all.sort((a, b) => order(a.r, b.r)); return all.map(({ r, sc }) => fn(r, x, sc)); } };
}
// one source per app; a source that fails or is not owned adds nothing, the others still answer
export const SOURCES = {
  todo: async (h) => (await (await h.adapter('todo')).list()).map((t) => row('todo', 'circle-check-big', t.title, t.done ? 'Task · done' : t.due ? 'Task · due ' + t.due : 'Task', [t.notes, ...(t.tags || []), ...(t.subtasks || []).map((s) => s.title)].join(' '), { id: t.id, date: t.due || '', done: !!t.done, who: (t.assignees || []).join(' ') })),
  grocery: async (h) => {
    const a = await h.adapter('grocery'), listed = await a.listed(), seen = new Set(listed.map((n) => n.toLowerCase()));
    return [...listed.map((n) => row('grocery', 'shopping-basket', n, 'On the shopping list', '', { onList: true })), ...(await a.products()).filter((p) => !seen.has(String(p.name).toLowerCase())).map((p) => row('grocery', 'package', p.name, p.store ? 'Product · ' + p.store : 'Product', '', { product: true }))];
  },
  diet: async (h) => { const s = await (await h.adapter('diet')).state(); return [...s.recipes.map((r) => row('diet', 'cooking-pot', r.name, 'Recipe')), ...s.foods.map((f) => row('diet', 'apple', f.name, 'Ingredient'))]; },
  chores: async (h) => (await (await h.adapter('chores')).list()).map((c) => row('chores', 'spray-can', c.name || c.task || c.title, c.room ? 'Chore · ' + c.room : 'Chore', c.notes || '')),
  pledge: async (h) => (await (await h.adapter('pledge')).list()).map((p) => row('pledge', 'flag', p.title, 'Pledge')),
  // Budget: three sources, so a long list of expenses never pushes a bill or an account off the results
  'budget:bills': async (h) => (await budget(h)).each('bills', (b, x) => row('budget', 'calendar-days', b.name, `Bill${b.amount ? ' · ' + x.money(b.amount) : ''}${b.nextDue ? ' · due ' + b.nextDue : ''}`, `${b.notes || b.note || ''} bill`, { date: b.nextDue || '' })),
  'budget:accounts': async (h) => { const g = await budget(h); return [...g.each('accounts', (a, x) => row('budget', 'wallet', a.name, `Account · ${x.money(a.balance || 0)}`, `${a.type || ''} ${a.bank || ''} ${a.note || ''} account`)),
    ...g.each('debts', (d, x) => row('budget', 'wallet', d.name, `Debt · ${x.money(d.balance || 0)}`, `${d.type || ''} debt loan`)), ...g.each('investments', (i) => row('budget', 'wallet', i.name, 'Investment', `${i.type || ''} ${i.symbol || ''} investment`))]; },
  'budget:txns': async (h) => (await budget(h)).each('transactions', (t, x, sc) => { const cat = x.cat(sc, t.categoryId), kind = t.type === 'income' ? 'Income' : 'Expense';
    return row('budget', 'receipt', t.note || cat, `${kind} · ${x.money(t.amount)} · ${t.date || ''}`, `${cat} ${t.amount} ${t.date || ''} ${kind}`, { date: t.date || '', who: t.paidBy || t.by || '' }); }, (a, b) => String(b.date || '').localeCompare(String(a.date || ''))),
};
// sources that search for themselves (their own index, or a date range)
export const LIVE = {
  notes: async (h, q) => (await h.engine('notes')).search(q, { limit: MAX }).filter((r) => r.kind !== 'task').map((r) => row('todo', 'notebook-pen', r.title || r.hit, (r.kind === 'list' ? 'List' : 'Note') + (r.hit ? ' · ' + r.hit : ''))).map((r) => ({ ...r, app: 'notes' })),
  calendar: async (h, q) => (await (await h.engine('calendar')).view.search(q)).items.filter((i) => !['routine', 'chore', 'task'].includes(i.src) && i.app !== 'budget').map((i) => row('calendar', 'calendar-days', i.title, `Event · ${i.date}${i.place ? ' · ' + i.place : ''}`, i.place || '', { date: i.date || '' })),
  // the time in the person's Time setting (core/ui/time-text.js), never the engine's 24-hour text (launch A7); an event's date as "Mon 28 Dec"
  schedule: async (h, q) => { const [list, { timeText }] = await Promise.all([(await h.engine('schedule')).search(q), import('../core/ui/time-text.js')]);
    return list.map((r) => row('schedule', 'calendar-clock', r.title, r.lead != null ? [r.kind === 'event' && /^\d{4}-\d\d-\d\d$/.test(r.date || '') ? r.lead.replace(r.date, dayWords(r.date)) : r.lead, r.time ? timeText(r.time) || r.time : ''].filter(Boolean).join(' ') : r.sub)); },
};

export async function findContent(h, q, { owned = h.owns || (() => true), cache = new Map(), now = Date.now } = {}) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean); if (!words.length) return [];
  const can = (a) => a === 'notes' || owned(a.split(':')[0]);
  const indexed = await Promise.all(Object.keys(SOURCES).filter(can).map(async (k) => {
    let c = cache.get(k); if (!c || now() - c.at > FRESH) cache.set(k, (c = { at: now(), rows: SOURCES[k](h).catch(() => []) }));
    return (await c.rows).filter((r) => words.every((w) => r.hay.includes(w)));
  }));
  const live = await Promise.all(Object.keys(LIVE).filter(can).map((k) => LIVE[k](h, q).catch(() => [])));
  const seen = new Set(), out = [];
  // a few from each source first, so one long list cannot push the others off
  const lists = [...indexed, ...live];
  for (let n = 0; n < MAX && out.length < 30; n++) for (const l of lists) { const r = l[n]; if (!r || !r.title) continue; const k = r.app + '|' + r.title.toLowerCase() + '|' + r.sub; if (!seen.has(k)) { seen.add(k); out.push(r); } }
  return out;
}

export const resultRow = (r) => `<li><button type="button" class="row" data-app="${r.app}" data-act="open|${r.app}"><span class="row-lead">${ic(r.icon, 'icon--s')}</span><span class="row-text"><span class="row-title">${esc(r.title)}</span><span class="row-sub">${esc(r.sub)}</span></span></button></li>`;

const cache = new Map(); let last = { q: '', rows: null, at: 0 }, run = 0;
export const forget = () => { cache.clear(); last = { q: '', rows: null, at: 0 }; };          // after a change made from Search
export const known = (q) => (last.q === q && Date.now() - last.at < FRESH ? last.rows : null);
export function searchContent(q, done) {
  const mine = ++run;
  getHub().then((h) => findContent(h, q, { cache })).then((rows) => { if (mine !== run) return; last = { q, rows, at: Date.now() }; done(rows); }).catch(() => { if (mine === run) done([]); });
}
